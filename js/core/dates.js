export const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Format a Date as local YYYY-MM-DD (never UTC-shifted). */
export function toLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/** Add (or subtract) whole days to a YYYY-MM-DD key. */
export function addDays(dateKey, days) {
    const [y, m, d] = dateKey.split('-').map(Number);
    return toLocalDateKey(new Date(y, m - 1, d + days));
}

/** Parse a YYYY-MM-DD string as local midnight. */
export function parseLocalDate(dateStr) {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
}

/** Return 7 local YYYY-MM-DD keys (Mon-Sun) for a week offset from today. */
export function getWeekDates(offset = 0, referenceDate = new Date()) {
    const dayOfWeek = referenceDate.getDay();
    const monday = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth(),
        referenceDate.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1) + offset * 7
    );

    const dates = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
        dates.push(toLocalDateKey(d));
    }
    return dates;
}

/** Calculate consecutive daily completions backwards from referenceDate. */
export function calculateStreak(habit, referenceDate = new Date()) {
    const completedSet = new Set(habit.completedDates || []);
    let streak = 0;
    // If today is not done yet, the streak is still alive until the day ends:
    // count back from yesterday instead of showing 0.
    const startOffset = completedSet.has(toLocalDateKey(referenceDate)) ? 0 : 1;
    for (let i = startOffset; i < 365 + startOffset; i++) {
        const checkDate = new Date(
            referenceDate.getFullYear(),
            referenceDate.getMonth(),
            referenceDate.getDate() - i
        );
        if (completedSet.has(toLocalDateKey(checkDate))) {
            streak++;
        } else {
            break;
        }
    }
    return streak;
}
