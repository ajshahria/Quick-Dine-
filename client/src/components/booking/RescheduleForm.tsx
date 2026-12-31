import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../../lib/api.ts";
import { diningToday } from "../../lib/diningDate.ts";
import { errorMessage, type Slot } from "../../lib/types.ts";

interface RescheduleBooking { _id:string; date:string; time:string; guests:number; restaurant:{ _id:string } }
interface RescheduleFormProps {
    booking: RescheduleBooking;
    onCancel: () => void;
    onMoved: (booking: { _id:string; date:string; time:string; guests:number }) => void;
}
export default function RescheduleForm({ booking, onCancel, onMoved }: RescheduleFormProps) {
    const original = booking.date.slice(0, 10);
    const [date, setDate] = useState(original);
    const [guests, setGuests] = useState(String(booking.guests));
    const [time, setTime] = useState(booking.time);
    const [slots, setSlots] = useState<Slot[] | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!date) return;
        let active = true;
        api.get(`/restaurants/${booking.restaurant._id}/availability?date=${date}`)
            .then((res) => { if (active) setSlots(res.data); })
            .catch((err) => { if (active) { setSlots([]); toast.error(errorMessage(err, "Availability could not be loaded.")); } });
        return () => { active = false; };
    }, [booking.restaurant._id, date]);

    // This booking's own table counts as taken here, so on the same day only the server knows for sure.
    const open = (slot: Slot) => date === original || (slot.isAvailable && slot.availableSeats >= Number(guests));
    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await api.put(`/bookings/${booking._id}/reschedule`, { date, time, guests:Number(guests) });
            toast.success("Reservation updated");
            onMoved(res.data);
        } catch (err) {
            toast.error(errorMessage(err, "The reservation could not be changed."));
            setSaving(false);
        }
    };
    const field = "block mt-1 border border-outline-variant/60 rounded-sm px-2 py-2 bg-white";
    return (
        <form onSubmit={submit} aria-label="Change reservation" className="w-full border-t border-outline-variant/20 pt-4 flex flex-wrap items-end gap-4 text-xs">
            <label>New date<input required type="date" min={diningToday()} value={date} onChange={(e) => { setDate(e.target.value); setSlots(null); }} className={field} /></label>
            <label>New party size<input required type="number" min={1} step={1} value={guests} onChange={(e) => setGuests(e.target.value)} className={`${field} w-24`} /></label>
            <label>New time
                <select required value={time} disabled={!slots} onChange={(e) => setTime(e.target.value)} className={field}>
                    {!slots && <option value={time}>Loading…</option>}
                    {slots && !slots.some((s) => s.time === time && open(s)) && <option value={time} disabled>Choose a time</option>}
                    {slots?.filter(open).map((s) => <option key={s.time} value={s.time}>{s.time}</option>)}
                </select>
            </label>
            <button type="submit" disabled={saving || !slots?.some((s) => s.time === time && open(s))} className="bg-primary text-white px-4 py-2.5 cursor-pointer disabled:opacity-40">{saving ? "Saving…" : "Save changes"}</button>
            <button type="button" disabled={saving} onClick={onCancel} className="border border-outline-variant px-4 py-2.5 cursor-pointer">Keep as it is</button>
        </form>
    );
}
