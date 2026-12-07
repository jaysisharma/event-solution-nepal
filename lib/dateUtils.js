/**
 * Attempts to parse a sortable date from a flexible string.
 * Handles "Jan 15, 2026" or ranges like "Jan 15 - Jan 19, 2026".
 * Returns a Date object or null.
 */
export function parseSortDate(dateStr) {
    if (!dateStr) return null;

    // Check if it's already a clean ISO date (YYYY-MM-DD)
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
        const d = new Date(dateStr);
        return isNaN(d.getTime()) ? null : d;
    }

    // Remove "From " or "from " if present at start
    let cleaned = dateStr.replace(/^(from|From)\s+/, '');

    // Try to take the first part of a range (split by " - " or " to ")
    // We use spaces around the hyphen to avoid breaking ISO dates
    const firstPart = cleaned.split(/\s+[-–]\s+|(?:\s+to\s+)/i)[0].trim();

    // If firstPart is just "Jan 15" and there's a year later in the string, append the year
    const yearMatch = cleaned.match(/\d{4}/);
    let dateToParse = firstPart;
    if (!firstPart.match(/\d{4}/) && yearMatch) {
        dateToParse = `${firstPart}, ${yearMatch[0]}`;
    }

    const parsed = new Date(dateToParse);
    return isNaN(parsed.getTime()) ? null : parsed;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const RANGE_SPLIT = /\s*[-–]\s*|\s+to\s+/i;

function monthIndex(name) {
    return MONTHS.indexOf(String(name || '').trim().slice(0, 3).toUpperCase());
}

/**
 * Last day of an event as a { y, m, d } calendar date (m is 0-11).
 * Handles single days ("15"), ranges ("17 - 19", "28 to 2") and
 * month ranges ("DEC-JAN"). Returns null if it can't be read.
 */
export function getEventEndDate(month, dateStr, year) {
    if (!month || !dateStr || !year) return null;

    const months = String(month).split(RANGE_SPLIT).map(monthIndex);
    const days = String(dateStr).split(RANGE_SPLIT).map((p) => parseInt(p, 10));
    const startMonth = months[0];
    let endMonth = months[months.length - 1];
    const startDay = days[0];
    const endDay = days[days.length - 1];
    let y = parseInt(year, 10);

    if (startMonth < 0 || endMonth < 0 || isNaN(endDay) || isNaN(y)) return null;

    // "28 - 2" in one month means the range runs into the next month.
    if (months.length === 1 && !isNaN(startDay) && endDay < startDay) endMonth += 1;
    // "DEC-JAN": the end month is in the following year.
    if (endMonth < startMonth) endMonth += 12;

    y += Math.floor(endMonth / 12);
    return { y, m: endMonth % 12, d: endDay };
}

/** Today's calendar date in Nepal, regardless of the server's timezone. */
function todayInNepal() {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu', year: 'numeric', month: 'numeric', day: 'numeric' })
            .formatToParts(new Date())
            .map((p) => [p.type, p.value])
    );
    return { y: +parts.year, m: +parts.month - 1, d: +parts.day };
}

/**
 * An event is completed once its LAST day has passed in Nepal time,
 * so a 17 - 19 Jan event stays "upcoming" until the end of 19 Jan.
 */
export function isEventCompleted(month, dateStr, year, today = todayInNepal()) {
    const end = getEventEndDate(month, dateStr, year);
    if (!end) return false;
    const endKey = Date.UTC(end.y, end.m, end.d);
    const todayKey = Date.UTC(today.y, today.m, today.d);
    return endKey < todayKey;
}

/**
 * Formats a date string for display (e.g., "Mar 13, 2026").
 * Returns the original string if it's a range or custom text.
 */
export function formatDisplayDate(dateStr) {
    if (!dateStr) return '';

    const lowerStr = dateStr.toLowerCase();
    // Range patterns or custom text that should be displayed exactly as entered
    const isRange = lowerStr.includes(' - ') ||
        lowerStr.includes(' to ') ||
        lowerStr.startsWith('from ') ||
        (dateStr.split(/\s*[-–]\s*|(?:\s+to\s+)/i).length > 1 && !dateStr.match(/^\d{4}-\d{2}-\d{2}/));

    const date = new Date(dateStr);
    // If it's a valid date and not a range, format it nicely
    if (!isNaN(date.getTime()) && !isRange) {
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    }

    return dateStr; // Return as is for ranges or custom text
}

/**
 * Determines the effective status for sorting logic.
 */
export function getHeroEffectiveStatus(slide, now = new Date()) {
    // Priority: Try parsing the display string first to catch manual overrides
    const parsed = parseSortDate(slide.eventDate);
    if (parsed) return parsed < now ? 'COMPLETED' : 'UPCOMING';

    // Fallback to sortDate if exists
    if (slide.sortDate) {
        const sDate = new Date(slide.sortDate);
        return sDate < now ? 'COMPLETED' : 'UPCOMING';
    }

    return slide.status || 'UPCOMING';
}

/**
 * Geberates a stable sort date for hero slides.
 */
export function getHeroSortableDate(slide) {
    // Priority: Display string
    const parsed = parseSortDate(slide.eventDate);
    if (parsed) return parsed;

    // Fallback: DB field
    if (slide.sortDate) return new Date(slide.sortDate);

    return slide.status === 'COMPLETED' ? new Date(0) : new Date(2100, 0, 1);
}

/**
 * Complex sorting logic for hero slides to ensure stability and priority.
 */
export function sortHeroSlides(slides, now = new Date()) {
    return [...slides].sort((a, b) => {
        const statusA = getHeroEffectiveStatus(a, now);
        const statusB = getHeroEffectiveStatus(b, now);

        // 1. Status priority (UPCOMING before COMPLETED)
        if (statusA === 'UPCOMING' && statusB === 'COMPLETED') return -1;
        if (statusA === 'COMPLETED' && statusB === 'UPCOMING') return 1;

        // 2. Featured priority (within the status group)
        if (a.isFeatured && !b.isFeatured) return -1;
        if (!a.isFeatured && b.isFeatured) return 1;

        // 3. Date priority
        const dateA = getHeroSortableDate(a);
        const dateB = getHeroSortableDate(b);

        if (statusA === 'UPCOMING') {
            const diff = dateA.getTime() - dateB.getTime();
            if (diff !== 0) return diff;
        } else {
            const diff = dateB.getTime() - dateA.getTime();
            if (diff !== 0) return diff;
        }

        // 4. Final stable fallback (ID or index)
        return (a.id || 0) - (b.id || 0);
    });
}
