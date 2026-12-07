'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
    Megaphone,
    Plus,
    Pencil,
    Trash2,
    Eye,
    Power,
    CheckCircle,
    AlertCircle,
    Loader2,
    Upload,
    X,
    Calendar,
    MapPin
} from 'lucide-react';
import { getPopups, createPopup, updatePopup, togglePopupActive, deletePopup } from './actions';
import AnnouncementPopup from '@/components/AnnouncementPopup';
import styles from '../admin.module.css';

const EMPTY_FORM = {
    title: '',
    badge: 'Upcoming Expo',
    subtitle: '',
    description: '',
    eventDate: '',
    venue: '',
    ctaLabel: 'View Event Details',
    ctaUrl: '/events',
    secondaryLabel: '',
    secondaryUrl: '',
    imageUrl: '',
    isActive: true,
    showOncePerSession: true,
};

const Snackbar = ({ message, type, onClose }) => {
    useEffect(() => {
        const timer = setTimeout(onClose, 3500);
        return () => clearTimeout(timer);
    }, [onClose]);

    const bgColor = type === 'success' ? '#10b981' : '#ef4444';

    return (
        <div style={{
            position: 'fixed', bottom: '24px', right: '24px', backgroundColor: bgColor, color: 'white',
            padding: '12px 24px', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
            display: 'flex', alignItems: 'center', gap: '12px', zIndex: 1100
        }}>
            {type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
            <span>{message}</span>
            <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', display: 'flex' }}>
                <X size={16} />
            </button>
        </div>
    );
};

export default function AdminPopupPage() {
    const [popups, setPopups] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [selectedFile, setSelectedFile] = useState(null);
    const [previewSrc, setPreviewSrc] = useState('');
    const [clearImage, setClearImage] = useState(false);
    const [previewPopup, setPreviewPopup] = useState(null);
    const [snackbar, setSnackbar] = useState(null);

    const loadPopups = useCallback(async () => {
        const res = await getPopups();
        if (res.success) {
            setPopups(res.data || []);
        } else {
            setSnackbar({ message: res.error || 'Failed to load popups', type: 'error' });
        }
        setIsLoading(false);
    }, []);

    useEffect(() => {
        let active = true;
        getPopups().then((res) => {
            if (!active) return;
            if (res.success) {
                setPopups(res.data || []);
            } else {
                setSnackbar({ message: res.error || 'Failed to load popups', type: 'error' });
            }
            setIsLoading(false);
        });
        return () => {
            active = false;
        };
    }, []);

    const resetForm = () => {
        setEditingId(null);
        setForm(EMPTY_FORM);
        setSelectedFile(null);
        setPreviewSrc('');
        setClearImage(false);
    };

    const handleEdit = (item) => {
        setEditingId(item.id);
        setForm({
            title: item.title || '',
            badge: item.badge || '',
            subtitle: item.subtitle || '',
            description: item.description || '',
            eventDate: item.eventDate || '',
            venue: item.venue || '',
            ctaLabel: item.ctaLabel || '',
            ctaUrl: item.ctaUrl || '',
            secondaryLabel: item.secondaryLabel || '',
            secondaryUrl: item.secondaryUrl || '',
            imageUrl: item.image || '',
            isActive: Boolean(item.isActive),
            showOncePerSession: item.showOncePerSession !== false,
        });
        setSelectedFile(null);
        setPreviewSrc(item.image || '');
        setClearImage(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setSelectedFile(file);
        setClearImage(false);
        setPreviewSrc(URL.createObjectURL(file));
    };

    const handleRemoveImage = () => {
        setSelectedFile(null);
        setPreviewSrc('');
        setForm((prev) => ({ ...prev, imageUrl: '' }));
        setClearImage(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);

        const fd = new FormData();
        fd.append('title', form.title);
        fd.append('badge', form.badge);
        fd.append('subtitle', form.subtitle);
        fd.append('description', form.description);
        fd.append('eventDate', form.eventDate);
        fd.append('venue', form.venue);
        fd.append('ctaLabel', form.ctaLabel);
        fd.append('ctaUrl', form.ctaUrl);
        fd.append('secondaryLabel', form.secondaryLabel);
        fd.append('secondaryUrl', form.secondaryUrl);
        fd.append('isActive', String(form.isActive));
        fd.append('showOncePerSession', String(form.showOncePerSession));
        if (clearImage) fd.append('clearImage', 'true');
        if (selectedFile) {
            fd.append('image', selectedFile);
        } else if (form.imageUrl) {
            fd.append('imageUrl', form.imageUrl);
        }

        const res = editingId ? await updatePopup(editingId, fd) : await createPopup(fd);
        setIsSaving(false);

        if (res.success) {
            setSnackbar({
                message: editingId ? 'Popup updated successfully!' : 'Popup created successfully!',
                type: 'success',
            });
            resetForm();
            loadPopups();
        } else {
            setSnackbar({ message: res.error || 'Failed to save popup', type: 'error' });
        }
    };

    const handleToggle = async (item) => {
        const res = await togglePopupActive(item.id, !item.isActive);
        if (res.success) {
            setSnackbar({
                message: !item.isActive ? `"${item.title}" is now live on the homepage.` : `"${item.title}" deactivated.`,
                type: 'success',
            });
            loadPopups();
        } else {
            setSnackbar({ message: res.error || 'Failed to update status', type: 'error' });
        }
    };

    const handleDelete = async (item) => {
        if (!confirm(`Delete popup "${item.title}"?`)) return;
        const res = await deletePopup(item.id);
        if (res.success) {
            setSnackbar({ message: 'Popup deleted.', type: 'success' });
            if (editingId === item.id) resetForm();
            loadPopups();
        } else {
            setSnackbar({ message: res.error || 'Failed to delete popup', type: 'error' });
        }
    };

    const openCurrentFormPreview = () => {
        setPreviewPopup({
            id: editingId || 0,
            isActive: true,
            title: form.title || 'Announcement Preview',
            badge: form.badge,
            subtitle: form.subtitle,
            description: form.description,
            eventDate: form.eventDate,
            venue: form.venue,
            ctaLabel: form.ctaLabel,
            ctaUrl: form.ctaUrl,
            secondaryLabel: form.secondaryLabel,
            secondaryUrl: form.secondaryUrl,
            image: previewSrc || form.imageUrl || null,
        });
    };

    return (
        <div>
            {snackbar && <Snackbar {...snackbar} onClose={() => setSnackbar(null)} />}
            {previewPopup && (
                <AnnouncementPopup
                    popup={previewPopup}
                    previewMode
                    onClosePreview={() => setPreviewPopup(null)}
                />
            )}

            <div className={styles.pageHeader}>
                <div>
                    <h1 className={styles.pageTitle}>Homepage Popup</h1>
                    <p className={styles.pageSubtitle}>Create and manage announcement popups shown to visitors on the homepage</p>
                </div>
            </div>

            <div className={styles.card} style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', gap: '1rem', flexWrap: 'wrap' }}>
                    <h2 className={styles.cardTitle} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                        <Megaphone size={20} />
                        {editingId ? 'Edit Popup' : 'Create New Popup'}
                    </h2>
                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                        <button type="button" onClick={openCurrentFormPreview} className={styles.btnSecondary} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <Eye size={16} /> Preview Modal
                        </button>
                        {editingId && (
                            <button type="button" onClick={resetForm} className={styles.btnSecondary}>
                                Cancel Edit
                            </button>
                        )}
                    </div>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.25rem' }}>
                    <div className={styles.formGroup}>
                        <label className={styles.label}>Title *</label>
                        <input
                            type="text"
                            className={styles.input}
                            required
                            placeholder="e.g. Himalayan Green Energy Expo 2027"
                            value={form.title}
                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Badge Label</label>
                        <input
                            type="text"
                            className={styles.input}
                            placeholder="e.g. 5th Edition · Clean Energy Expo"
                            value={form.badge}
                            onChange={(e) => setForm({ ...form, badge: e.target.value })}
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Subtitle / Theme</label>
                        <input
                            type="text"
                            className={styles.input}
                            placeholder='e.g. "Resilient Energy, Prosperous Nepal"'
                            value={form.subtitle}
                            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Event Date</label>
                        <input
                            type="text"
                            className={styles.input}
                            placeholder="e.g. Jan 17 – 19, 2027"
                            value={form.eventDate}
                            onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Venue / Location</label>
                        <input
                            type="text"
                            className={styles.input}
                            placeholder="e.g. Bhrikutimandap, Kathmandu"
                            value={form.venue}
                            onChange={(e) => setForm({ ...form, venue: e.target.value })}
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Image URL (or upload below)</label>
                        <input
                            type="text"
                            className={styles.input}
                            placeholder="/images/higex-2027-poster.jpg or https://..."
                            value={form.imageUrl}
                            onChange={(e) => {
                                const val = e.target.value;
                                setForm({ ...form, imageUrl: val });
                                if (!selectedFile) setPreviewSrc(val);
                                setClearImage(false);
                            }}
                        />
                    </div>

                    <div className={styles.formGroup} style={{ gridColumn: '1 / -1' }}>
                        <label className={styles.label}>Description</label>
                        <textarea
                            rows={3}
                            className={styles.textarea}
                            placeholder="Short announcement summary..."
                            value={form.description}
                            onChange={(e) => setForm({ ...form, description: e.target.value })}
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Primary Button Text</label>
                        <input
                            type="text"
                            className={styles.input}
                            placeholder="e.g. View Event Details"
                            value={form.ctaLabel}
                            onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Primary Button URL</label>
                        <input
                            type="text"
                            className={styles.input}
                            placeholder="e.g. /events/10"
                            value={form.ctaUrl}
                            onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })}
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Secondary Button Text (Optional)</label>
                        <input
                            type="text"
                            className={styles.input}
                            placeholder="e.g. Visit higex.org"
                            value={form.secondaryLabel}
                            onChange={(e) => setForm({ ...form, secondaryLabel: e.target.value })}
                        />
                    </div>

                    <div className={styles.formGroup}>
                        <label className={styles.label}>Secondary Button URL (Optional)</label>
                        <input
                            type="text"
                            className={styles.input}
                            placeholder="e.g. https://www.higex.org"
                            value={form.secondaryUrl}
                            onChange={(e) => setForm({ ...form, secondaryUrl: e.target.value })}
                        />
                    </div>

                    <div className={styles.formGroup} style={{ gridColumn: '1 / -1' }}>
                        <label className={styles.label}>Popup Poster / Banner Image (16:9 recommended)</label>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1rem' }}>
                            <label className={styles.btnSecondary} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                                <Upload size={16} />
                                <span>{selectedFile ? selectedFile.name : 'Upload Image'}</span>
                                <input type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
                            </label>
                            {(previewSrc || form.imageUrl) && (
                                <button type="button" onClick={handleRemoveImage} className={styles.btnSecondary} style={{ color: '#ef4444' }}>
                                    Remove Image
                                </button>
                            )}
                        </div>
                        {previewSrc && (
                            <div style={{ marginTop: '0.85rem', maxWidth: '360px', borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--border-soft)' }}>
                                <img src={previewSrc} alt="Popup poster preview" style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', display: 'block' }} />
                            </div>
                        )}
                    </div>

                    <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'center' }}>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 500 }}>
                            <input
                                type="checkbox"
                                checked={form.isActive}
                                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                            />
                            Active (show on homepage — replaces any other active popup)
                        </label>

                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 500 }}>
                            <input
                                type="checkbox"
                                checked={form.showOncePerSession}
                                onChange={(e) => setForm({ ...form, showOncePerSession: e.target.checked })}
                            />
                            Show once per visitor session
                        </label>
                    </div>

                    <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                        <button type="submit" disabled={isSaving} className={styles.btnAddNew} style={{ width: 'auto', padding: '0.75rem 1.75rem' }}>
                            {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
                            {isSaving ? 'Saving...' : editingId ? 'Update Popup' : 'Save Popup'}
                        </button>
                    </div>
                </form>
            </div>

            <div className={styles.card}>
                <h2 className={styles.cardTitle} style={{ marginBottom: '1rem' }}>
                    Saved Popups ({popups.length})
                </h2>

                {isLoading ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        Loading popups...
                    </div>
                ) : popups.length === 0 ? (
                    <div className={styles.emptyState}>
                        No popups created yet. Use the form above to add one.
                    </div>
                ) : (
                    <div style={{ display: 'grid', gap: '1rem' }}>
                        {popups.map((item) => (
                            <div
                                key={item.id}
                                style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: '1rem',
                                    padding: '1rem',
                                    borderRadius: '12px',
                                    border: item.isActive ? '1px solid #10b981' : '1px solid var(--border-soft)',
                                    background: item.isActive ? '#ecfdf5' : '#ffffff',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: '1 1 320px' }}>
                                    {item.image && (
                                        <img
                                            src={item.image}
                                            alt={item.title}
                                            style={{ width: '120px', height: '68px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }}
                                        />
                                    )}
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                            <strong style={{ fontSize: '1rem' }}>{item.title}</strong>
                                            <span style={{
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                                padding: '2px 8px',
                                                borderRadius: '9999px',
                                                background: item.isActive ? '#10b981' : '#e2e8f0',
                                                color: item.isActive ? '#ffffff' : '#475569',
                                            }}>
                                                {item.isActive ? 'ACTIVE' : 'INACTIVE'}
                                            </span>
                                        </div>
                                        {item.subtitle && (
                                            <div style={{ fontSize: '0.85rem', color: '#dc2626', fontWeight: 500, marginTop: '2px' }}>
                                                {item.subtitle}
                                            </div>
                                        )}
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.8rem', color: '#64748b', marginTop: '4px' }}>
                                            {item.eventDate && (
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                    <Calendar size={13} /> {item.eventDate}
                                                </span>
                                            )}
                                            {item.venue && (
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                    <MapPin size={13} /> {item.venue}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                    <button
                                        type="button"
                                        onClick={() => setPreviewPopup(item)}
                                        className={styles.btnSecondary}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', fontSize: '0.82rem' }}
                                    >
                                        <Eye size={14} /> Preview
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleToggle(item)}
                                        className={styles.btnSecondary}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '5px',
                                            padding: '6px 12px',
                                            fontSize: '0.82rem',
                                            color: item.isActive ? '#d97706' : '#059669',
                                        }}
                                    >
                                        <Power size={14} /> {item.isActive ? 'Deactivate' : 'Activate'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleEdit(item)}
                                        className={styles.btnSecondary}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', fontSize: '0.82rem' }}
                                    >
                                        <Pencil size={14} /> Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(item)}
                                        className={styles.btnSecondary}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', fontSize: '0.82rem', color: '#ef4444' }}
                                    >
                                        <Trash2 size={14} /> Delete
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
