// Same audited client as lib/db.js, so writes from files importing '@/lib/prisma'
// are logged too. Keep only one PrismaClient in the app.
export { default } from '@/lib/db';
