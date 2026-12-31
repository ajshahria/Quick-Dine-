import { CalendarPlus } from "lucide-react";
import { bookingToIcs, type CalendarBooking, type CalendarRestaurant } from "../../lib/calendar.ts";

export default function AddToCalendar({ booking, restaurant }: { booking: CalendarBooking; restaurant: CalendarRestaurant }) {
    const download = () => {
        const url = URL.createObjectURL(new Blob([bookingToIcs(booking, restaurant)], { type: "text/calendar;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `quickdine-${booking.bookingId}.ics`;
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <button
            type="button"
            onClick={download}
            className="inline-flex items-center justify-center gap-2 text-xs font-medium text-secondary hover:text-primary underline underline-offset-4 cursor-pointer transition-colors"
        >
            <CalendarPlus size={14} aria-hidden="true" /> Add to calendar
        </button>
    );
}
