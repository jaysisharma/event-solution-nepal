import { PrismaClient } from '@prisma/client';
import { auditActionFor, recordWrite } from '@/lib/audit';

// Every create/update/delete made through this client is recorded in the
// AuditLog table (who, what, when, from which IP). See lib/audit.js.
const prismaClientSingleton = () => {
    const base = new PrismaClient();

    return base.$extends({
        name: 'audit-log',
        query: {
            $allModels: {
                async $allOperations({ model, operation, args, query }) {
                    const action = auditActionFor(model, operation);
                    const result = await query(args);
                    if (action) await recordWrite(base, { model, operation, action, args, result });
                    return result;
                },
            },
        },
    });
};

const globalForPrisma = global;

const prisma = globalForPrisma.prisma || prismaClientSingleton();

export default prisma;

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
