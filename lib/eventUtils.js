import prisma from '@/lib/db';
import { withAuditActor } from '@/lib/audit';

import { isEventCompleted, getEventEndDate } from './dateUtils';
export { isEventCompleted };

export async function updateEventStatuses() {
    return withAuditActor('system (auto status update)', updateEventStatusesInner);
}

async function updateEventStatusesInner() {
    try {
        // Status is automatic: COMPLETED once the event's last day has passed (Nepal time),
        // UPCOMING otherwise. Fixes events in either direction.
        const events = await prisma.event.findMany({
            where: { status: { in: ['UPCOMING', 'COMPLETED'] } },
            select: { id: true, month: true, date: true, year: true, status: true },
        });

        const updates = [];
        for (const event of events) {
            // Leave events with an unreadable date exactly as they are.
            if (!getEventEndDate(event.month, event.date, event.year)) continue;
            const shouldBe = isEventCompleted(event.month, event.date, event.year) ? 'COMPLETED' : 'UPCOMING';
            if (event.status !== shouldBe) {
                updates.push(prisma.event.update({
                    where: { id: event.id },
                    data: { status: shouldBe },
                }));
            }
        }

        if (updates.length > 0) {
            await prisma.$transaction(updates);
            console.log(`Auto-updated status of ${updates.length} event(s).`);
        }
    } catch (error) {
        console.error("Error auto-updating event statuses:", error);
    }
}
