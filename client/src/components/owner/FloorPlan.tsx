import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Pencil, Plus, Trash2 } from "lucide-react";
import api from "../../lib/api.ts";
import { diningToday, nextDiningSlots } from "../../lib/diningDate.ts";
import { errorMessage, type FloorTable, type Table } from "../../lib/types.ts";

interface PlanRestaurant { availableSlots:string[]; tables?:Table[]; diningMinutes?:number }
interface FloorPlanProps<T extends PlanRestaurant> {
    restaurant: T;
    setRestaurant: (restaurant: T) => void;
    /** Changes whenever a booking changes, so the plan reloads. */
    revision: number;
}
const clamp = (n: number) => Math.min(96, Math.max(4, Math.round(n)));
const size = (seats: number) => 44 + Math.min(seats, 10) * 4;
const field = "border border-outline-variant/40 bg-white px-2 py-2 text-xs rounded-sm";
const starter: Table[] = [{ label:"T1", seats:2, x:20, y:30 }, { label:"T2", seats:4, x:50, y:30 }, { label:"T3", seats:4, x:75, y:30 }];

export default function FloorPlan<T extends PlanRestaurant>({ restaurant, setRestaurant, revision }: FloorPlanProps<T>) {
    const next = nextDiningSlots(restaurant.availableSlots);
    const [date, setDate] = useState(next.date);
    const [time, setTime] = useState(next.slots[0] || "19:00");
    const [floor, setFloor] = useState<FloorTable[]>([]);
    const [error, setError] = useState("");
    const [draft, setDraft] = useState<Table[] | null>(null);
    const [minutes, setMinutes] = useState(String(restaurant.diningMinutes || 90));
    const [selected, setSelected] = useState(0);
    const [saving, setSaving] = useState(false);
    const room = useRef<HTMLDivElement>(null);
    const hasPlan = !!restaurant.tables?.length;

    useEffect(() => {
        if (!hasPlan || !date || !time) return;
        let active = true;
        api.get(`/owner/floor?date=${date}&time=${time}`)
            .then((res) => { if (active) { setFloor(res.data.tables); setError(""); } })
            .catch((err) => { if (active) setError(errorMessage(err, "The floor plan could not be loaded.")); });
        return () => { active = false; };
    }, [hasPlan, date, time, revision, restaurant]);

    const change = (index: number, patch: Partial<Table>) => setDraft((prev) => prev && prev.map((t, i) => (i === index ? { ...t, ...patch } : t)));
    const startEditing = () => {
        setMinutes(String(restaurant.diningMinutes || 90));
        setSelected(0);
        setDraft(hasPlan ? restaurant.tables!.map((t) => ({ ...t })) : starter);
    };
    const add = () => {
        if (!draft) return;
        let n = draft.length + 1;
        while (draft.some((t) => t.label === `T${n}`)) n += 1;
        setDraft([...draft, { label:`T${n}`, seats:2, x:50, y:50 }]);
        setSelected(draft.length);
    };
    const drag = (index: number, e: React.PointerEvent) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId) || !room.current) return;
        const box = room.current.getBoundingClientRect();
        change(index, { x:clamp((e.clientX - box.left) / box.width * 100), y:clamp((e.clientY - box.top) / box.height * 100) });
    };
    const nudge = (index: number, e: React.KeyboardEvent) => {
        const step = { ArrowLeft:[-2, 0], ArrowRight:[2, 0], ArrowUp:[0, -2], ArrowDown:[0, 2] }[e.key];
        if (!step || !draft) return;
        e.preventDefault();
        change(index, { x:clamp(draft[index].x + step[0]), y:clamp(draft[index].y + step[1]) });
    };
    const save = async () => {
        if (!draft) return;
        setSaving(true);
        try {
            const tables = draft.map((t) => ({ ...t, label:t.label.trim(), group:t.group?.trim() || undefined }));
            const res = await api.put("/owner/tables", { tables, diningMinutes:Number(minutes) });
            setRestaurant(res.data);
            setDraft(null);
            toast.success("Floor plan saved");
        } catch (err) {
            toast.error(errorMessage(err, "The floor plan could not be saved."));
        } finally {
            setSaving(false);
        }
    };

    if (draft) {
        const table = draft[selected];
        return (
            <section className="space-y-5 text-left" aria-labelledby="floor-heading">
                <div>
                    <h2 id="floor-heading" className="font-display text-2xl text-primary">Edit floor plan</h2>
                    <p className="text-xs text-black/65 mt-1">Drag a table, or select it and use the arrow keys. Tables with the same group name can be joined for a large party.</p>
                </div>
                <div ref={room} className="relative w-full aspect-4/3 md:aspect-2/1 bg-surface-container-low border border-outline-variant/40 rounded-md overflow-hidden">
                    {draft.map((t, i) => (
                        <button
                            key={i}
                            type="button"
                            aria-pressed={i === selected}
                            aria-label={`Table ${t.label}, ${t.seats} seats`}
                            onPointerDown={(e) => { setSelected(i); e.currentTarget.setPointerCapture(e.pointerId); }}
                            onPointerMove={(e) => drag(i, e)}
                            onClick={() => setSelected(i)}
                            onKeyDown={(e) => nudge(i, e)}
                            style={{ left:`${t.x}%`, top:`${t.y}%`, width:size(t.seats), height:size(t.seats) }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 touch-none cursor-move rounded-lg border-2 text-xs flex flex-col items-center justify-center ${i === selected ? "bg-primary text-white border-primary" : "bg-white text-primary border-outline-variant"}`}
                        >
                            <strong>{t.label}</strong><span className="text-[10px]">{t.seats} seats</span>
                        </button>
                    ))}
                </div>
                {table && (
                    <fieldset className="bg-white border border-outline-variant/20 rounded-md p-4 flex flex-wrap items-end gap-4">
                        <legend className="text-xs font-medium px-1">Selected table</legend>
                        <label className="text-xs">Name<input className={`${field} block mt-1 w-24`} maxLength={12} value={table.label} onChange={(e) => change(selected, { label:e.target.value })} /></label>
                        <label className="text-xs">Seats<input className={`${field} block mt-1 w-20`} type="number" min={1} max={30} value={table.seats || ""} onChange={(e) => change(selected, { seats:Number(e.target.value) })} /></label>
                        <label className="text-xs">Join group (optional)<input className={`${field} block mt-1 w-36`} maxLength={20} value={table.group || ""} onChange={(e) => change(selected, { group:e.target.value })} /></label>
                        <button type="button" disabled={draft.length === 1} onClick={() => { setDraft(draft.filter((_, i) => i !== selected)); setSelected(0); }} className="flex items-center gap-1 text-xs text-error py-2 disabled:opacity-40 cursor-pointer"><Trash2 size={14} aria-hidden="true" /> Remove table</button>
                    </fieldset>
                )}
                <div className="flex flex-wrap items-end gap-4">
                    <button type="button" onClick={add} disabled={draft.length >= 60} className="flex items-center gap-1 border border-primary px-4 py-2 text-xs cursor-pointer disabled:opacity-40"><Plus size={14} aria-hidden="true" /> Add table</button>
                    <label className="text-xs">Minutes per meal<input className={`${field} block mt-1 w-24`} type="number" min={30} max={360} step={15} value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
                    <p className="text-xs text-black/65 py-2">{draft.length} tables, {draft.reduce((sum, t) => sum + t.seats, 0)} seats</p>
                    <div className="flex gap-3 ml-auto">
                        <button type="button" onClick={() => setDraft(null)} className="border border-outline-variant px-4 py-2 text-xs cursor-pointer">Discard</button>
                        <button type="button" onClick={save} disabled={saving} className="bg-primary text-white px-4 py-2 text-xs cursor-pointer disabled:opacity-50">{saving ? "Saving…" : "Save floor plan"}</button>
                    </div>
                </div>
            </section>
        );
    }

    if (!hasPlan) return (
        <section className="bg-white border border-outline-variant/20 rounded-md p-10 text-center space-y-4">
            <h2 className="font-display text-2xl text-primary">Set up your tables</h2>
            <p className="text-sm text-black/65 max-w-md mx-auto">QuickDine now counts seats for each time separately. Add your tables, and it will also account for how long each party stays.</p>
            <button type="button" onClick={startEditing} className="bg-primary text-white px-5 py-3 text-xs cursor-pointer">Create floor plan</button>
        </section>
    );

    const taken = floor.filter((t) => t.booking);
    const parties = [...new Map(taken.map((t) => [t.booking!._id, t.booking!])).values()];
    return (
        <section className="space-y-5 text-left" aria-labelledby="floor-heading">
            <div className="flex flex-wrap justify-between items-end gap-4">
                <div>
                    <h2 id="floor-heading" className="font-display text-2xl text-primary">Floor plan</h2>
                    <p className="text-xs text-black/65 mt-1">Who is seated at a chosen moment (Asia/Dhaka). Updates as bookings change.</p>
                </div>
                <button type="button" onClick={startEditing} className="flex items-center gap-2 border border-primary px-4 py-2 text-xs cursor-pointer"><Pencil size={14} aria-hidden="true" /> Edit tables</button>
            </div>
            <div className="flex flex-wrap gap-4">
                <label className="text-xs">Date<input type="date" className={`${field} block mt-1`} min={diningToday()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
                <label className="text-xs">Time<input type="time" step={900} className={`${field} block mt-1`} value={time} onChange={(e) => setTime(e.target.value)} /></label>
                <p role="status" className="text-xs text-black/65 self-end py-2">{taken.length} of {floor.length} tables taken</p>
            </div>
            {error && <p role="alert" className="text-sm text-error">{error}</p>}
            <ul className="relative w-full aspect-4/3 md:aspect-2/1 bg-surface-container-low border border-outline-variant/40 rounded-md overflow-hidden">
                {floor.map((t) => (
                    <li
                        key={t.label}
                        style={{ left:`${t.x}%`, top:`${t.y}%`, width:size(t.seats), height:size(t.seats) }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border-2 text-xs flex flex-col items-center justify-center text-center overflow-hidden ${t.booking ? "bg-secondary text-white border-secondary" : "bg-white text-primary border-outline-variant border-dashed"}`}
                    >
                        <strong>{t.label}</strong>
                        <span className="text-[10px]">{t.booking ? `Party of ${t.booking.guests}` : `${t.seats} free`}</span>
                    </li>
                ))}
            </ul>
            {parties.length > 0 && (
                <ul className="bg-white border border-outline-variant/20 rounded-md divide-y divide-outline-variant/20 text-sm">
                    {parties.map((b) => <li key={b._id} className="p-3 flex flex-wrap justify-between gap-2"><span>{b.name}, {b.guests} {b.guests === 1 ? "guest" : "guests"}</span><span className="text-black/65">{b.tables.join(" + ")}, from {b.time}</span></li>)}
                </ul>
            )}
        </section>
    );
}
