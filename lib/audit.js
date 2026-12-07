import { AsyncLocalStorage } from 'node:async_hooks';
import { decrypt } from '@/lib/auth';

// Records who changed what in the database.
// lib/db.js calls recordWrite() after every create/update/delete, so admin actions
// don't need to do anything. Use withAuditActor() for background jobs, and
// logAuthEvent() for login/logout.

const actorOverride = new AsyncLocalStorage();

const WRITE_ACTIONS = {
    create: 'CREATE',
    createMany: 'CREATE_MANY',
    createManyAndReturn: 'CREATE_MANY',
    update: 'UPDATE',
    updateMany: 'UPDATE_MANY',
    updateManyAndReturn: 'UPDATE_MANY',
    upsert: 'UPSERT',
    delete: 'DELETE',
    deleteMany: 'DELETE_MANY',
};

// Models that are not worth auditing (high-volume, no business meaning).
const SKIPPED_MODELS = new Set(['AuditLog', 'PageView']);

const SENSITIVE_KEY = /pass(word)?|secret|token|api_?key/i;
const MAX_STRING = 1000;

export function auditActionFor(model, operation) {
    if (!model || SKIPPED_MODELS.has(model)) return null;
    return WRITE_ACTIONS[operation] || null;
}

/** Run fn with a fixed actor, e.g. withAuditActor('system: auto status update', () => ...) */
export function withAuditActor(actor, fn) {
    return actorOverride.run({ actor, source: 'system' }, fn);
}

async function getRequestContext() {
    const override = actorOverride.getStore();
    if (override) return { actor: override.actor, actorId: null, source: override.source, ip: null };

    let ip = null;
    let session = null;
    let inRequest = false;

    try {
        const { cookies, headers } = await import('next/headers');
        const h = await headers();
        inRequest = true;
        ip = (h.get('x-forwarded-for') || h.get('x-real-ip') || '').split(',')[0].trim() || null;
        const token = (await cookies()).get('session')?.value;
        if (token) session = await decrypt(token);
    } catch {
        // Not inside a request (build step, script, cron) - no cookies available.
    }

    const user = session?.user;
    if (user?.username) return { actor: user.username, actorId: user.id || null, source: 'admin', ip };
    if (inRequest) return { actor: 'public visitor', actorId: null, source: 'public', ip };
    return { actor: 'system', actorId: null, source: 'system', ip };
}

function sanitize(value, depth = 0) {
    if (value == null) return value;
    if (depth > 4) return '[…]';
    if (typeof value === 'string') return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}… (${value.length} chars)` : value;
    if (typeof value === 'bigint') return value.toString();
    if (value instanceof Date) return value.toISOString();
    if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) return `[binary ${value.length} bytes]`;
    if (Array.isArray(value)) {
        const items = value.slice(0, 50).map((v) => sanitize(v, depth + 1));
        if (value.length > 50) items.push(`… ${value.length - 50} more`);
        return items;
    }
    if (typeof value === 'object') {
        const out = {};
        for (const [k, v] of Object.entries(value)) {
            out[k] = SENSITIVE_KEY.test(k) ? '[redacted]' : sanitize(v, depth + 1);
        }
        return out;
    }
    return value;
}

function describeRecord(record) {
    if (!record || typeof record !== 'object') return null;
    for (const key of ['title', 'name', 'username', 'fullName', 'label', 'heading', 'email']) {
        if (typeof record[key] === 'string' && record[key].trim()) return record[key].trim().slice(0, 200);
    }
    return null;
}

function recordIdOf(args, result) {
    const id = result?.id ?? args?.where?.id;
    return id == null ? null : String(id);
}

/**
 * Called by the Prisma extension after a successful write.
 * Never throws: a logging failure must not break the actual save.
 */
export async function recordWrite(baseClient, { model, operation, action, args, result }) {
    try {
        const ctx = await getRequestContext();
        const isMany = action.endsWith('_MANY');
        const name = describeRecord(result) || describeRecord(args?.data) || describeRecord(args?.create);
        const verb = { CREATE: 'Created', UPDATE: 'Updated', UPSERT: 'Saved', DELETE: 'Deleted' }[action];

        let summary;
        if (isMany) {
            const count = Array.isArray(result) ? result.length : result?.count;
            summary = `${action.replace('_MANY', '').toLowerCase()} ${count ?? '?'} ${model} record(s)`;
        } else {
            summary = `${verb} ${model}${name ? ` "${name}"` : ''}`;
        }

        let changes;
        if (operation === 'upsert') changes = { create: args?.create, update: args?.update };
        else if (operation.startsWith('delete')) changes = operation === 'delete' ? { deleted: result } : { where: args?.where };
        else changes = args?.data;
        if (isMany && args?.where && !operation.startsWith('delete')) changes = { where: args.where, data: args?.data };

        await baseClient.auditLog.create({
            data: {
                actor: ctx.actor,
                actorId: ctx.actorId,
                action,
                model,
                recordId: isMany ? null : recordIdOf(args, result),
                summary,
                changes: changes === undefined ? undefined : sanitize(changes),
                ip: ctx.ip,
                source: ctx.source,
            },
        });
    } catch (error) {
        console.error('[audit] failed to record write:', error?.message || error);
    }
}

/** For events that aren't database writes of content: LOGIN, LOGIN_FAILED, LOGOUT. */
export async function logAuthEvent(baseClient, { action, username, userId = null }) {
    try {
        const ctx = await getRequestContext();
        await baseClient.auditLog.create({
            data: {
                actor: username || ctx.actor,
                actorId: userId || ctx.actorId,
                action,
                model: 'AdminUser',
                recordId: userId,
                summary: {
                    LOGIN: 'Logged in to admin',
                    LOGIN_FAILED: `Failed login attempt${username ? ` for "${String(username).slice(0, 100)}"` : ''}`,
                    LOGOUT: 'Logged out of admin',
                }[action] || action,
                ip: ctx.ip,
                source: 'admin',
            },
        });
    } catch (error) {
        console.error('[audit] failed to record auth event:', error?.message || error);
    }
}
