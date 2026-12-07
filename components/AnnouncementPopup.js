'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { X, Calendar, MapPin, ArrowRight, ExternalLink, Sparkles } from 'lucide-react';
import styles from './AnnouncementPopup.module.css';

function renderActionLink(url, label, className, onNavigate, isSecondary = false) {
    if (!url || !label) return null;
    const isExternal = /^https?:\/\//i.test(url);
    const Icon = isSecondary ? ExternalLink : ArrowRight;

    if (isExternal) {
        return (
            <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className={className}
                onClick={onNavigate}
            >
                <span>{label}</span>
                <Icon size={16} />
            </a>
        );
    }

    return (
        <Link href={url} className={className} onClick={onNavigate}>
            <span>{label}</span>
            <Icon size={16} />
        </Link>
    );
}

export default function AnnouncementPopup({ popup, previewMode = false, onClosePreview }) {
    const [isOpen, setIsOpen] = useState(false);

    const handleClose = useCallback(() => {
        if (previewMode) {
            setIsOpen(false);
            if (onClosePreview) onClosePreview();
            return;
        }
        if (popup?.id && popup.showOncePerSession !== false) {
            try {
                sessionStorage.setItem(`es_popup_dismissed_${popup.id}`, 'true');
            } catch {
                // Ignore storage errors in restricted browsing modes
            }
        }
        setIsOpen(false);
    }, [popup, previewMode, onClosePreview]);

    useEffect(() => {
        if (previewMode) return;
        if (!popup || !popup.isActive) return;

        if (popup.showOncePerSession !== false) {
            try {
                if (sessionStorage.getItem(`es_popup_dismissed_${popup.id}`)) {
                    return;
                }
            } catch {
                // Ignore storage errors
            }
        }

        let openTimer = null;
        let fallbackTimer = null;

        const scheduleOpen = (delayMs) => {
            if (openTimer) clearTimeout(openTimer);
            openTimer = setTimeout(() => setIsOpen(true), delayMs);
        };

        let preloaderAlreadyShown = false;
        try {
            preloaderAlreadyShown = Boolean(sessionStorage.getItem('preloaderShown'));
        } catch {
            preloaderAlreadyShown = true;
        }

        if (preloaderAlreadyShown) {
            scheduleOpen(450);
        } else {
            const onPreloaderDone = () => scheduleOpen(450);
            window.addEventListener('preloader-complete', onPreloaderDone, { once: true });
            // Safety fallback in case Preloader is absent or already hidden
            fallbackTimer = setTimeout(() => scheduleOpen(150), 3200);
            return () => {
                window.removeEventListener('preloader-complete', onPreloaderDone);
                if (openTimer) clearTimeout(openTimer);
                if (fallbackTimer) clearTimeout(fallbackTimer);
            };
        }

        return () => {
            if (openTimer) clearTimeout(openTimer);
        };
    }, [popup, previewMode]);

    const visible = previewMode ? Boolean(popup) : isOpen;

    useEffect(() => {
        if (!visible) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') handleClose();
        };
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [visible, handleClose]);

    if (!popup || !visible) return null;

    return (
        <div
            className={styles.overlay}
            role="dialog"
            aria-modal="true"
            aria-labelledby="site-announcement-popup-title"
            onClick={(e) => {
                if (e.target === e.currentTarget) handleClose();
            }}
        >
            <div className={styles.modal}>
                <button
                    type="button"
                    className={styles.closeBtn}
                    onClick={handleClose}
                    aria-label="Close announcement popup"
                >
                    <X size={18} />
                </button>

                {popup.image && (
                    <div className={styles.mediaWrapper}>
                        <img
                            src={popup.image}
                            alt={popup.title}
                            className={styles.mediaImg}
                        />
                        <div className={styles.mediaGradient} />
                        {popup.badge && (
                            <span className={styles.badge}>
                                <Sparkles size={13} />
                                {popup.badge}
                            </span>
                        )}
                    </div>
                )}

                <div className={styles.body}>
                    {!popup.image && popup.badge && (
                        <span className={styles.badgeInline}>
                            <Sparkles size={13} />
                            {popup.badge}
                        </span>
                    )}

                    <h2 id="site-announcement-popup-title" className={styles.title}>
                        {popup.title}
                    </h2>

                    {popup.subtitle && (
                        <p className={styles.subtitle}>{popup.subtitle}</p>
                    )}

                    {(popup.eventDate || popup.venue) && (
                        <div className={styles.metaRow}>
                            {popup.eventDate && (
                                <span className={styles.metaChip}>
                                    <Calendar size={14} />
                                    {popup.eventDate}
                                </span>
                            )}
                            {popup.venue && (
                                <span className={styles.metaChip}>
                                    <MapPin size={14} />
                                    {popup.venue}
                                </span>
                            )}
                        </div>
                    )}

                    {popup.description && (
                        <p className={styles.description}>{popup.description}</p>
                    )}

                    <div className={styles.actions}>
                        {renderActionLink(popup.ctaUrl, popup.ctaLabel, styles.primaryBtn, handleClose, false)}
                        {renderActionLink(popup.secondaryUrl, popup.secondaryLabel, styles.secondaryBtn, handleClose, true)}
                        <button
                            type="button"
                            className={styles.dismissBtn}
                            onClick={handleClose}
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
