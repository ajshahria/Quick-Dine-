export interface CalendarBooking { bookingId: string; date: string; time: string; guests: number }
export interface CalendarRestaurant { name: string; address?: string; diningMinutes?: number }

const escapeText = (value: string) => value.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");

/** RFC 5545 limits lines to 75 bytes; longer ones continue after a line break and a space. */
function fold(line: string) {
    const encoder = new TextEncoder();
    let out = "";
    let size = 0;
    for (const char of line) {
        const bytes = encoder.encode(char).length;
        if (size + bytes > 75) { out += "\r\n "; size = 1; }
        out += char;
        size += bytes;
    }
    return out;
}

export function bookingToIcs(booking: CalendarBooking, restaurant: CalendarRestaurant, now = new Date()) {
    const start = new Date(`${booking.date.slice(0, 10)}T${booking.time}:00+06:00`);
    const end = new Date(start.getTime() + (restaurant.diningMinutes || 90) * 60_000);
    return [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//QuickDine//Reservations//EN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        `UID:${booking.bookingId}@quickdine`,
        `DTSTAMP:${stamp(now)}`,
        `DTSTART:${stamp(start)}`,
        `DTEND:${stamp(end)}`,
        `SUMMARY:${escapeText(`Table at ${restaurant.name}`)}`,
        ...(restaurant.address ? [`LOCATION:${escapeText(restaurant.address)}`] : []),
        `DESCRIPTION:${escapeText(`Party of ${booking.guests}. Reference ${booking.bookingId}.`)}`,
        "END:VEVENT",
        "END:VCALENDAR",
        "",
    ].map(fold).join("\r\n");
}
