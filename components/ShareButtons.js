'use client';

import { useState } from 'react';
import { Link2, Check, Share2 } from 'lucide-react';
import { FaWhatsapp, FaFacebookF } from 'react-icons/fa';
import styles from './ShareButtons.module.css';

export default function ShareButtons({ title }) {
    const [copied, setCopied] = useState(false);
    const url = () => window.location.href;

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(url());
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {}
    };
    const open = (href) => window.open(href, '_blank', 'noopener,noreferrer');

    return (
        <div className={styles.row}>
            <span className={styles.label}><Share2 size={14} /> Share</span>
            <button type="button" className={styles.btn} onClick={() => open(`https://wa.me/?text=${encodeURIComponent(title + ' ' + url())}`)} aria-label="Share on WhatsApp"><FaWhatsapp size={16} /></button>
            <button type="button" className={styles.btn} onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`)} aria-label="Share on Facebook"><FaFacebookF size={14} /></button>
            <button type="button" className={styles.btn} onClick={copy} aria-label="Copy link">{copied ? <Check size={16} /> : <Link2 size={16} />}</button>
        </div>
    );
}
