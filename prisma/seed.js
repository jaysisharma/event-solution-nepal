const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
    const username = 'admin';
    // Precomputed bcrypt hash for 'password123' (10 salt rounds)
    const defaultHashedPassword = '$2b$10$LLSVk7zZJJazD835wSr8KuadYxOenIDObCa4t9fu9cbF8g1AIzs22';

    // Check if admin already exists
    const existingAdmin = await prisma.adminUser.findUnique({
        where: { username },
    });

    if (existingAdmin) {
        console.log('✅ Admin user already exists.');
    } else {
        // Create admin
        await prisma.adminUser.create({
            data: {
                username,
                password: defaultHashedPassword,
            },
        });

        console.log(`✅ Admin user created.`);
        console.log(`👤 Username: ${username}`);
        console.log(`🔑 Password: password123`);
    }

    // Seed Site Settings
    const existingSettings = await prisma.siteSettings.findFirst();
    if (!existingSettings) {
        await prisma.siteSettings.create({
            data: {
                whatsappNumber: '9779851336342',
                websiteUrl: 'http://x8408o8kkw8ococggsssg0o0.72.61.248.195.sslip.io/',
            }
        });
        console.log('✅ Site settings seeded.');
    } else {
        console.log('ℹ️ Site settings already exist.');
    }

    // Clean up earlier duplicate 'dashain-fest' event if present
    try {
        const duplicateDashain = await prisma.exhibitorEvent.findUnique({
            where: { slug: 'dashain-fest' }
        });
        if (duplicateDashain) {
            const editions = await prisma.exhibitorEdition.findMany({
                where: { eventId: duplicateDashain.id }
            });
            for (const ed of editions) {
                await prisma.exhibitor.deleteMany({
                    where: { editionId: ed.id }
                });
            }
            await prisma.exhibitorEdition.deleteMany({
                where: { eventId: duplicateDashain.id }
            });
            await prisma.exhibitorEvent.delete({
                where: { id: duplicateDashain.id }
            });
            console.log('🧹 Cleaned up earlier duplicate dashain-fest event from database.');
        }
    } catch (cleanErr) {
        console.warn('⚠️ Warning cleaning duplicate dashain-fest:', cleanErr.message);
    }

    // Sanitize any legacy screenshot logos to use the clean placeholder logo
    try {
        const updatedLogos = await prisma.exhibitor.updateMany({
            where: {
                OR: [
                    { logo: '' },
                    { logo: null }
                ]
            },
            data: {
                logo: '/placeholder-logo.svg'
            }
        });
        if (updatedLogos.count > 0) {
            console.log(`🖼️ Sanitized ${updatedLogos.count} exhibitor logos to /placeholder-logo.svg.`);
        }
    } catch (sanitizeErr) {
        console.warn('⚠️ Warning updating legacy exhibitor logos:', sanitizeErr.message);
    }

    // Seed default SitePopup for Himalayan Green Energy Expo 2027 only when no popups exist yet
    try {
        const popupCount = await prisma.sitePopup.count();
        if (popupCount === 0) {
            const expoEvent = await prisma.event.findFirst({
                where: {
                    title: { contains: 'Himalayan Green Energy Expo', mode: 'insensitive' }
                },
                orderBy: { id: 'desc' }
            });

            await prisma.sitePopup.create({
                data: {
                    isActive: true,
                    badge: '5th Edition · South Asia’s Clean Energy Expo',
                    title: 'Himalayan Green Energy Expo 2027',
                    subtitle: '"Resilient Energy, Prosperous Nepal"',
                    description: 'Jointly organized by IPPAN and Event Solution Pvt. Ltd., featuring 150+ exhibitors and 300+ stalls across hydropower, solar, wind, BESS, green hydrogen, and electric vehicles.',
                    image: '/images/higex-2027-poster.jpg',
                    eventDate: 'Jan 17 – 19, 2027 (Magh 3–5, 2083)',
                    venue: 'Bhrikutimandap, Kathmandu',
                    ctaLabel: 'View Event Details',
                    ctaUrl: expoEvent ? `/events/${expoEvent.id}` : '/events',
                    secondaryLabel: 'Visit higex.org',
                    secondaryUrl: 'https://www.higex.org',
                    showOncePerSession: true,
                }
            });
            console.log('✅ Seeded default Himalayan Green Energy Expo 2027 popup.');
        } else {
            console.log('ℹ️ Site popups already exist.');
        }
    } catch (popupErr) {
        console.warn('⚠️ Warning seeding default site popup:', popupErr.message);
    }

    // Backfill official registration website URL for Himalayan Green Energy Expo events if unset
    try {
        const updatedExpo = await prisma.event.updateMany({
            where: {
                title: { contains: 'Himalayan Green Energy Expo', mode: 'insensitive' },
                registrationUrl: null,
            },
            data: {
                registrationUrl: 'https://www.higex.org',
            },
        });
        if (updatedExpo.count > 0) {
            console.log(`🔗 Backfilled registrationUrl for ${updatedExpo.count} Himalayan Green Energy Expo event(s).`);
        }
    } catch (regErr) {
        console.warn('⚠️ Warning backfilling HIGEX registrationUrl:', regErr.message);
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
