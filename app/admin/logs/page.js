import Link from 'next/link';
import prisma from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import styles from '../admin.module.css';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 50;

const ACTION_COLORS = {
    CREATE: { bg: '#dcfce7', fg: '#166534' },
    CREATE_MANY: { bg: '#dcfce7', fg: '#166534' },
    UPDATE: { bg: '#dbeafe', fg: '#1e40af' },
    UPDATE_MANY: { bg: '#dbeafe', fg: '#1e40af' },
    UPSERT: { bg: '#dbeafe', fg: '#1e40af' },
    DELETE: { bg: '#fee2e2', fg: '#991b1b' },
    DELETE_MANY: { bg: '#fee2e2', fg: '#991b1b' },
    LOGIN: { bg: '#f1f5f9', fg: '#334155' },
    LOGOUT: { bg: '#f1f5f9', fg: '#334155' },
    LOGIN_FAILED: { bg: '#fef3c7', fg: '#92400e' },
};

function formatTime(date) {
    return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kathmandu',
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).format(date);
}

export default async function AuditLogPage({ searchParams }) {
    if (!(await getSession())) redirect('/admin/login');

    const params = await searchParams;
    const actor = params?.actor || '';
    const model = params?.model || '';
    const action = params?.action || '';
    const page = Math.max(1, parseInt(params?.page || '1', 10) || 1);

    const where = {
        ...(actor && { actor }),
        ...(model && { model }),
        ...(action && { action }),
    };

    const [logs, total, actors, models] = await Promise.all([
        prisma.auditLog.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * PAGE_SIZE,
            take: PAGE_SIZE,
        }),
        prisma.auditLog.count({ where }),
        prisma.auditLog.findMany({ distinct: ['actor'], select: { actor: true }, orderBy: { actor: 'asc' } }),
        prisma.auditLog.findMany({ distinct: ['model'], select: { model: true }, orderBy: { model: 'asc' } }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const pageLink = (p) => {
        const q = new URLSearchParams({ ...(actor && { actor }), ...(model && { model }), ...(action && { action }), page: String(p) });
        return `/admin/logs?${q}`;
    };

    const selectStyle = { padding: '0.5rem 0.75rem', borderRadius: 8, border: '1px solid var(--border-soft)', background: 'var(--bg-card)', color: 'var(--text-primary)' };

    return (
        <div>
            <div className={styles.pageHeader}>
                <div>
                    <h1 className={styles.pageTitle}>Activity Log</h1>
                    <p className={styles.pageSubtitle}>Every change saved to the database: who did it, what changed and when (Nepal time).</p>
                </div>
            </div>

            <form method="get" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.5rem', alignItems: 'center' }}>
                <select name="actor" defaultValue={actor} style={selectStyle} aria-label="Filter by person">
                    <option value="">Everyone</option>
                    {actors.map((a) => <option key={a.actor} value={a.actor}>{a.actor}</option>)}
                </select>
                <select name="model" defaultValue={model} style={selectStyle} aria-label="Filter by section">
                    <option value="">All sections</option>
                    {models.map((m) => <option key={m.model} value={m.model}>{m.model}</option>)}
                </select>
                <select name="action" defaultValue={action} style={selectStyle} aria-label="Filter by action">
                    <option value="">All actions</option>
                    {Object.keys(ACTION_COLORS).map((a) => <option key={a} value={a}>{a.replace('_', ' ').toLowerCase()}</option>)}
                </select>
                <button type="submit" className={styles.btnAddNew} style={{ border: 'none', cursor: 'pointer' }}>Filter</button>
                {(actor || model || action) && <Link href="/admin/logs" style={{ color: 'var(--text-secondary)' }}>Clear</Link>}
                <span style={{ marginLeft: 'auto', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{total} entr{total === 1 ? 'y' : 'ies'}</span>
            </form>

            <div className={styles.tableContainer}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th>When</th>
                            <th>Who</th>
                            <th>Action</th>
                            <th>What</th>
                            <th>Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        {logs.length === 0 ? (
                            <tr><td colSpan="5" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No activity recorded yet.</td></tr>
                        ) : logs.map((log) => {
                            const color = ACTION_COLORS[log.action] || ACTION_COLORS.LOGIN;
                            return (
                                <tr key={log.id}>
                                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.85rem' }}>{formatTime(log.createdAt)}</td>
                                    <td>
                                        <div style={{ fontWeight: 600 }}>{log.actor}</div>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                            {[log.source, log.ip].filter(Boolean).join(' · ')}
                                        </div>
                                    </td>
                                    <td>
                                        <span className={styles.badge} style={{ background: color.bg, color: color.fg }}>
                                            {log.action.replace('_', ' ')}
                                        </span>
                                    </td>
                                    <td>
                                        <div>{log.summary || log.model}</div>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                            {log.model}{log.recordId ? ` #${log.recordId}` : ''}
                                        </div>
                                    </td>
                                    <td style={{ maxWidth: 380 }}>
                                        {log.changes ? (
                                            <details>
                                                <summary style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Show data</summary>
                                                <pre style={{ fontSize: '0.75rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 300, overflow: 'auto', marginTop: '0.5rem' }}>
                                                    {JSON.stringify(log.changes, null, 2)}
                                                </pre>
                                            </details>
                                        ) : <span style={{ color: 'var(--text-secondary)' }}>–</span>}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {totalPages > 1 && (
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', alignItems: 'center', marginTop: '1.5rem' }}>
                    {page > 1 ? <Link href={pageLink(page - 1)}>← Newer</Link> : <span />}
                    <span style={{ color: 'var(--text-secondary)' }}>Page {page} of {totalPages}</span>
                    {page < totalPages ? <Link href={pageLink(page + 1)}>Older →</Link> : <span />}
                </div>
            )}
        </div>
    );
}
