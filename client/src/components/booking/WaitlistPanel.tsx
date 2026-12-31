import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../../lib/api.ts";
import { formatDiningDate } from "../../lib/diningDate.ts";
import { errorMessage, type WaitlistEntry } from "../../lib/types.ts";

const REFRESH_MS = 30000;
export default function WaitlistPanel() {
    const [entries, setEntries] = useState<WaitlistEntry[]>([]);
    useEffect(() => {
        let active = true;
        // A missed refresh is harmless: the last list stays and the next one follows shortly.
        const load = () => api.get("/waitlist/my").then((res) => { if (active) setEntries(res.data); }).catch(() => undefined);
        void load();
        const timer = setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
        return () => { active = false; clearInterval(timer); };
    }, []);
    const leave = async (id: string) => {
        try {
            await api.delete(`/waitlist/${id}`);
            setEntries((prev) => prev.filter((e) => e._id !== id));
            toast.success("You left the waitlist");
        } catch (err) { toast.error(errorMessage(err, "Could not leave the waitlist.")); }
    };
    if (!entries.length) return null;
    return (
        <section className="space-y-4" aria-labelledby="waitlist-heading">
            <h2 id="waitlist-heading" className="font-display text-lg font-medium text-primary">Waitlist</h2>
            <ul className="space-y-3">
                {entries.map((e) => (
                    <li key={e._id} className={`bg-white border rounded-md p-5 flex flex-wrap justify-between items-center gap-4 text-sm ${e.status === "offered" ? "border-secondary" : "border-outline-variant/20"}`}>
                        <div>
                            <p className="font-medium text-primary">{e.restaurant?.name}</p>
                            <p className="text-xs text-black/65 mt-1">{formatDiningDate(e.date)} at {e.time}, {e.guests} {e.guests === 1 ? "guest" : "guests"}</p>
                            <p role="status" className="text-xs mt-1">{e.status === "offered" && e.expiresAt
                                ? <strong className="text-secondary">A table opened. It is held for you until {new Date(e.expiresAt).toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" })} (your time).</strong>
                                : "Waiting for a table. Keep an eye on this page."}</p>
                        </div>
                        <div className="flex gap-3 text-xs">
                            {e.status === "offered" && e.restaurant && <Link to={`/booking/${e.restaurant.slug}?${new URLSearchParams({ slot:e.time, date:e.date.slice(0, 10), guests:String(e.guests) })}`} className="bg-primary text-white px-4 py-2.5">Book this table</Link>}
                            <button type="button" onClick={() => leave(e._id)} className="border border-outline-variant px-4 py-2.5 cursor-pointer">Leave waitlist</button>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
}
