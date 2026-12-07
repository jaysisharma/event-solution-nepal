'use server';

import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { saveFile, deleteFile } from '@/lib/upload';

function cleanStr(val) {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
}

async function resolveImage(formData, fallbackImage = null) {
    const imageFile = formData.get('image');
    const imageUrlInput = cleanStr(formData.get('imageUrl'));

    if (imageFile && typeof imageFile === 'object' && imageFile.size > 0) {
        const uploaded = await saveFile(imageFile, 'popups');
        if (!uploaded) {
            throw new Error('Failed to upload popup image. Allowed formats: JPEG, PNG, WEBP, GIF, SVG (max 5MB).');
        }
        return uploaded;
    }

    if (typeof imageFile === 'string' && imageFile.trim()) {
        return imageFile.trim();
    }

    if (imageUrlInput !== null) {
        return imageUrlInput;
    }

    return fallbackImage;
}

function isManagedUpload(url) {
    return Boolean(url && (url.includes('cloudinary.com') || url.startsWith('/uploads/')));
}

export async function getPopups() {
    try {
        const popups = await prisma.sitePopup.findMany({
            orderBy: [
                { isActive: 'desc' },
                { updatedAt: 'desc' },
            ],
        });
        return { success: true, data: popups };
    } catch (error) {
        console.error('Failed to fetch popups:', error);
        return { success: false, error: 'Failed to fetch popups', data: [] };
    }
}

export async function createPopup(formData) {
    try {
        const title = cleanStr(formData.get('title'));
        if (!title) {
            return { success: false, error: 'Popup title is required.' };
        }

        const isActive = formData.get('isActive') === 'true';
        const showOncePerSession = formData.get('showOncePerSession') !== 'false';
        const image = await resolveImage(formData, null);

        const data = {
            title,
            badge: cleanStr(formData.get('badge')),
            subtitle: cleanStr(formData.get('subtitle')),
            description: cleanStr(formData.get('description')),
            image,
            eventDate: cleanStr(formData.get('eventDate')),
            venue: cleanStr(formData.get('venue')),
            ctaLabel: cleanStr(formData.get('ctaLabel')),
            ctaUrl: cleanStr(formData.get('ctaUrl')),
            secondaryLabel: cleanStr(formData.get('secondaryLabel')),
            secondaryUrl: cleanStr(formData.get('secondaryUrl')),
            isActive,
            showOncePerSession,
        };

        if (isActive) {
            await prisma.sitePopup.updateMany({
                where: { isActive: true },
                data: { isActive: false },
            });
        }

        const created = await prisma.sitePopup.create({ data });

        revalidatePath('/');
        revalidatePath('/admin/popup');
        return { success: true, data: created };
    } catch (error) {
        console.error('Failed to create popup:', error);
        return { success: false, error: error.message || 'Failed to create popup' };
    }
}

export async function updatePopup(id, formData) {
    try {
        const numericId = parseInt(id, 10);
        const existing = await prisma.sitePopup.findUnique({ where: { id: numericId } });
        if (!existing) {
            return { success: false, error: 'Popup not found.' };
        }

        const title = cleanStr(formData.get('title'));
        if (!title) {
            return { success: false, error: 'Popup title is required.' };
        }

        const isActive = formData.get('isActive') === 'true';
        const showOncePerSession = formData.get('showOncePerSession') !== 'false';
        const clearImage = formData.get('clearImage') === 'true';

        let image = existing.image;
        if (clearImage) {
            image = null;
        } else {
            image = await resolveImage(formData, existing.image);
        }

        if (isActive) {
            await prisma.sitePopup.updateMany({
                where: { isActive: true, NOT: { id: numericId } },
                data: { isActive: false },
            });
        }

        const updated = await prisma.sitePopup.update({
            where: { id: numericId },
            data: {
                title,
                badge: cleanStr(formData.get('badge')),
                subtitle: cleanStr(formData.get('subtitle')),
                description: cleanStr(formData.get('description')),
                image,
                eventDate: cleanStr(formData.get('eventDate')),
                venue: cleanStr(formData.get('venue')),
                ctaLabel: cleanStr(formData.get('ctaLabel')),
                ctaUrl: cleanStr(formData.get('ctaUrl')),
                secondaryLabel: cleanStr(formData.get('secondaryLabel')),
                secondaryUrl: cleanStr(formData.get('secondaryUrl')),
                isActive,
                showOncePerSession,
            },
        });

        if (existing.image && existing.image !== image && isManagedUpload(existing.image)) {
            await deleteFile(existing.image);
        }

        revalidatePath('/');
        revalidatePath('/admin/popup');
        return { success: true, data: updated };
    } catch (error) {
        console.error('Failed to update popup:', error);
        return { success: false, error: error.message || 'Failed to update popup' };
    }
}

export async function togglePopupActive(id, nextActive) {
    try {
        const numericId = parseInt(id, 10);
        if (nextActive) {
            await prisma.sitePopup.updateMany({
                where: { isActive: true, NOT: { id: numericId } },
                data: { isActive: false },
            });
        }

        await prisma.sitePopup.update({
            where: { id: numericId },
            data: { isActive: Boolean(nextActive) },
        });

        revalidatePath('/');
        revalidatePath('/admin/popup');
        return { success: true };
    } catch (error) {
        console.error('Failed to toggle popup status:', error);
        return { success: false, error: 'Failed to update popup status' };
    }
}

export async function deletePopup(id) {
    try {
        const numericId = parseInt(id, 10);
        const existing = await prisma.sitePopup.findUnique({ where: { id: numericId } });
        if (!existing) {
            return { success: false, error: 'Popup not found.' };
        }

        await prisma.sitePopup.delete({ where: { id: numericId } });

        if (isManagedUpload(existing.image)) {
            await deleteFile(existing.image);
        }

        revalidatePath('/');
        revalidatePath('/admin/popup');
        return { success: true };
    } catch (error) {
        console.error('Failed to delete popup:', error);
        return { success: false, error: 'Failed to delete popup' };
    }
}
