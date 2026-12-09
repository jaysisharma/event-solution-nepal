import React from 'react';
import prisma from '@/lib/db';
import Image from 'next/image';
import Link from 'next/link';
import { MapPin, Clock, Calendar, ArrowLeft, ArrowRight, Building2, Briefcase, CalendarPlus, Navigation, MessageCircle, ExternalLink } from 'lucide-react';
import { notFound } from 'next/navigation';
import TicketRequestForm from '@/components/TicketRequestForm';
import EventCountdown from '@/components/EventCountdown';
import ShareButtons from '@/components/ShareButtons';
import styles from './page.module.css';

export const dynamic = 'force-dynamic';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function resolveDate(event) {
    if (event.eventDate) return new Date(event.eventDate);
    const m = MONTHS.indexOf(String(event.month || '').slice(0, 3).toUpperCase());
    const d = parseInt(event.date);
    const y = parseInt(event.year);
    if (m < 0 || isNaN(d) || isNaN(y)) return null;
    return new Date(y, m, d);
}

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

export async function generateMetadata({ params }) {
    const { id: idParam } = await params;
    const event = await prisma.event.findUnique({ where: { id: parseInt(idParam) } });
    if (!event) return { title: 'Event Not Found' };
    const description = event.description ? event.description.substring(0, 160) : `Join us for ${event.title}`;
    return {
        title: `${event.title} | Event Solution Nepal`,
        description,
        openGraph: { title: event.title, description, images: event.image ? [event.image] : undefined },
    };
}

export default async function EventDetailsPage({ params }) {
    const { id: idParam } = await params;
    const id = parseInt(idParam);
    if (isNaN(id)) notFound();

    const event = await prisma.event.findUnique({ where: { id } });
    if (!event) notFound();

    const [others, settings] = await Promise.all([
        prisma.event.findMany({
            where: { id: { not: id }, status: 'UPCOMING' },
            orderBy: { createdAt: 'desc' },
            take: 3,
        }),
        prisma.siteSettings.findFirst().catch(() => null),
    ]);

    const date = resolveDate(event);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const isPast = date ? date < today : event.status === 'COMPLETED';
    const fullDate = date
        ? date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
        : `${event.month} ${event.date}, ${event.year}`;

    // "time" in the data is sometimes a date; only show it when it looks like a clock time
    const showTime = event.time && /(\d\s*[:.]\s*\d|\b\d{1,2}\s*(am|pm)\b)/i.test(event.time);

    const waNumber = (settings?.whatsappNumber || '9779851336342').replace(/\D/g, '');
    const waText = encodeURIComponent(`Hello Event Solution, I'd like to know more about ${event.title}.`);

    const calendarUrl = date
        ? `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(event.title)}&dates=${ymd(date)}/${ymd(new Date(date.getTime() + 86400000))}&location=${encodeURIComponent(event.location || '')}&details=${encodeURIComponent((event.description || '').slice(0, 500))}`
        : null;
    const mapsUrl = event.location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}` : null;

    const facts = [
        { icon: Calendar, label: 'Date', value: fullDate },
        showTime && { icon: Clock, label: 'Time', value: event.time },
        event.location && { icon: MapPin, label: 'Venue', value: event.location },
        event.organizer && { icon: Building2, label: 'Organized by', value: event.organizer.trim() },
        event.managedBy && { icon: Briefcase, label: 'Managed by', value: event.managedBy.trim() },
    ].filter(Boolean);

    return (
        <main className={styles.main}>
            {/* ---------- Hero ---------- */}
            <section className={styles.hero}>
                {event.image && (
                    <Image src={event.image} alt="" fill priority sizes="100vw" className={styles.heroImg} />
                )}
                <div className={styles.heroShade} />
                <div className={styles.heroInner}>
                    <Link href="/#upcoming-events" className={styles.back}><ArrowLeft size={16} /> All events</Link>
                    <div className={styles.heroText}>
                        <span className={`${styles.badge} ${isPast ? styles.badgePast : ''}`}>
                            {isPast ? 'Completed' : 'Upcoming event'}
                        </span>
                        <h1 className={styles.title}>{event.title}</h1>
                        <div className={styles.heroMeta}>
                            <span><Calendar size={18} /> {fullDate}</span>
                            {event.location && <span><MapPin size={18} /> {event.location}</span>}
                        </div>
                        {!isPast && date && <EventCountdown target={date.toISOString()} />}
                    </div>
                </div>
            </section>

            {/* ---------- Body ---------- */}
            <div className={styles.container}>
                <div className={styles.grid}>
                    <div className={styles.content}>
                        {/* Quick facts */}
                        <div className={styles.facts}>
                            {facts.map(({ icon: Icon, label, value }) => (
                                <div className={styles.fact} key={label}>
                                    <span className={styles.factIcon}><Icon size={20} /></span>
                                    <div>
                                        <div className={styles.factLabel}>{label}</div>
                                        <div className={styles.factValue}>{value}</div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* About */}
                        <section className={styles.section}>
                            <h2 className={styles.h2}>About the event</h2>
                            <p className={styles.description}>
                                {event.description || 'More details about this event will be shared soon.'}
                            </p>
                        </section>

                        {/* Actions */}
                        <section className={styles.actions}>
                            {calendarUrl && (
                                <a href={calendarUrl} target="_blank" rel="noopener noreferrer" className={styles.actionBtn}>
                                    <CalendarPlus size={18} /> Add to calendar
                                </a>
                            )}
                            {mapsUrl && (
                                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={styles.actionBtn}>
                                    <Navigation size={18} /> Get directions
                                </a>
                            )}
                            <ShareButtons title={event.title} />
                        </section>

                        {/* Managed by */}
                        <section className={styles.managed}>
                            <h3>Managed by Event Solution Nepal</h3>
                            <p>
                                From stage and stalls to guest flow and registration, our team handles the details so
                                organizers and visitors can focus on the event.
                            </p>
                            <Link href="/contact" className={styles.textLink}>Plan your event with us <ArrowRight size={16} /></Link>
                        </section>
                    </div>

                    {/* ---------- Sidebar ---------- */}
                    <aside className={styles.aside}>
                        <div className={styles.sticky}>
                            {event.ticketTemplate ? (
                                <div id="get-tickets" style={{ scrollMarginTop: '100px' }}>
                                    <TicketRequestForm
                                        eventName={event.title}
                                        eventId={event.id}
                                        ticketPrice={event.ticketPrice}
                                        ticketTypes={event.ticketTypes}
                                    />
                                </div>
                            ) : (
                                <div className={styles.card}>
                                    <h3 className={styles.cardTitle}>Registration</h3>
                                    {event.registrationUrl ? (
                                        <>
                                            <p className={styles.cardText}>
                                                Registration and visitor passes for this event are available on the official event website.
                                            </p>
                                            <a
                                                href={event.registrationUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={`${styles.cta} ${styles.ctaPrimary}`}
                                            >
                                                Visit Official Website <ExternalLink size={18} />
                                            </a>
                                            <div className={styles.divider}>or</div>
                                        </>
                                    ) : (
                                        <p className={styles.cardText}>
                                            Online registration isn&apos;t available for this event. Reach out and we&apos;ll
                                            point you to the right place.
                                        </p>
                                    )}
                                    <a
                                        href={`https://wa.me/${waNumber}?text=${waText}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.cta}
                                    >
                                        <MessageCircle size={18} /> Ask on WhatsApp
                                    </a>
                                </div>
                            )}
                        </div>
                    </aside>
                </div>

                {/* ---------- More events ---------- */}
                {others.length > 0 && (
                    <section className={styles.more}>
                        <h2 className={styles.h2}>More upcoming events</h2>
                        <div className={styles.moreGrid}>
                            {others.map((o) => (
                                <Link key={o.id} href={`/events/${o.id}`} className={styles.moreCard}>
                                    <div className={styles.moreImg}>
                                        {o.image && <Image src={o.image} alt={o.title} fill sizes="(max-width: 768px) 100vw, 33vw" style={{ objectFit: 'cover' }} />}
                                    </div>
                                    <div className={styles.moreBody}>
                                        <span className={styles.moreDate}>{o.month} {o.date}, {o.year}</span>
                                        <h3>{o.title}</h3>
                                        {o.location && <span className={styles.moreLoc}><MapPin size={14} /> {o.location}</span>}
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </main>
    );
}
