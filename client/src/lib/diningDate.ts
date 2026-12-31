const TIME_ZONE = "Asia/Dhaka";

export const diningToday = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone:TIME_ZONE, year:"numeric", month:"2-digit", day:"2-digit" }).format(now);

const diningTime = (now: Date) => new Intl.DateTimeFormat("en-GB", { timeZone:TIME_ZONE, hour:"2-digit", minute:"2-digit", hourCycle:"h23" }).format(now);

/** The next day with a time still to come, and those times. Restaurants run on Dhaka time, wherever the visitor is. */
export function nextDiningSlots(slots: string[], now = new Date()) {
    const today = diningToday(now);
    const sorted = [...slots].sort();
    const left = sorted.filter((slot) => slot > diningTime(now));
    if (left.length > 0 || sorted.length === 0) return { date:today, isToday:true, slots:left };
    const tomorrow = new Date(`${today}T00:00:00Z`);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    return { date:tomorrow.toISOString().slice(0, 10), isToday:false, slots:sorted };
}

/** Booking dates are calendar days stored at midnight UTC, so format them in UTC or they shift by a day. */
export function formatDiningDate(date: string, options: Intl.DateTimeFormatOptions = { month:"short", day:"numeric", year:"numeric" }) {
    const value = new Date(date);
    return Number.isNaN(value.getTime()) ? "" : value.toLocaleDateString("en-US", { ...options, timeZone:"UTC" });
}
