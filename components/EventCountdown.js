'use client';

import { useEffect, useState } from 'react';
import styles from './EventCountdown.module.css';

function diff(target) {
    const ms = target - Date.now();
    if (ms <= 0) return null;
    return {
        days: Math.floor(ms / 86400000),
        hours: Math.floor((ms / 3600000) % 24),
        minutes: Math.floor((ms / 60000) % 60),
        seconds: Math.floor((ms / 1000) % 60),
    };
}

export default function EventCountdown({ target }) {
    const [left, setLeft] = useState(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        const t = new Date(target).getTime();
        const tick = () => setLeft(diff(t));
        tick();
        setReady(true);
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [target]);

    if (!ready || !left) return null;

    const units = [['Days', left.days], ['Hours', left.hours], ['Minutes', left.minutes], ['Seconds', left.seconds]];
    return (
        <div className={styles.wrap} aria-label="Time until the event">
            {units.map(([label, value]) => (
                <div key={label} className={styles.unit}>
                    <span className={styles.value}>{String(value).padStart(2, '0')}</span>
                    <span className={styles.label}>{label}</span>
                </div>
            ))}
        </div>
    );
}
