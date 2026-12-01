/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import api from "../../lib/api.ts";

export default function OwnerAnalytics() {
    const [data, setData] = useState<any>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        api.get("/owner/analytics")
            .then((res) => active && setData(res.data))
            .catch((err: any) => active && setError(err?.response?.data?.message || "Insights could not be loaded."));
        return () => { active = false; };
    }, []);

    if (error) return <p role="alert" className="text-sm text-error">{error}</p>;
    if (!data) return <p className="text-sm text-black/55">Loading insights…</p>;

    const { totals, daily, slots } = data;
    const maxGuests = Math.max(1, ...daily.map((d: any) => d.guests));
    const tiles = [
        { label: "Bookings", value: totals.bookings },
        { label: "Guests seated or expected", value: totals.guests },
        { label: "Completed visits", value: totals.completed },
        { label: "Cancellation rate", value: `${totals.cancellationRate}%` },
    ];

    return (
        <section className="space-y-8" aria-labelledby="insights-heading">
            <div>
                <h2 id="insights-heading" className="font-display text-2xl text-primary">Insights</h2>
                <p className="text-xs text-black/55 mt-1">
                    Dining dates {data.from} to {data.to} (last {data.days} days, Asia/Dhaka). Cancelled bookings are excluded from guest counts.
                </p>
            </div>

            <dl className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {tiles.map((t) => (
                    <div key={t.label} className="bg-white border border-outline-variant/20 rounded-sm p-4">
                        <dt className="text-[10px] tracking-wider uppercase text-black/55">{t.label}</dt>
                        <dd className="text-2xl text-primary mt-1">{t.value}</dd>
                    </div>
                ))}
            </dl>

            <div className="bg-white border border-outline-variant/20 rounded-sm p-4">
                <h3 className="text-xs tracking-wider uppercase text-black/55 mb-4">Guests per day</h3>
                <div className="flex items-end gap-1 h-32" role="img" aria-label={`Guests per day; busiest day had ${Math.max(0, ...daily.map((d: any) => d.guests))} guests`}>
                    {daily.map((d: any) => (
                        <div
                            key={d.date}
                            title={`${d.date}: ${d.guests} guests, ${d.bookings} bookings`}
                            className="flex-1 bg-secondary/70 rounded-t-sm min-h-px"
                            style={{ height: `${(d.guests / maxGuests) * 100}%` }}
                        />
                    ))}
                </div>
                <div className="flex justify-between text-[10px] text-black/55 mt-2">
                    <span>{data.from}</span>
                    <span>{data.to}</span>
                </div>
            </div>

            <div className="bg-white border border-outline-variant/20 rounded-sm p-4 overflow-x-auto">
                <h3 className="text-xs tracking-wider uppercase text-black/55 mb-4">Occupancy by time slot</h3>
                <table className="w-full text-sm">
                    <caption className="sr-only">Occupancy by time slot over the period ({data.totalSeats} seats per slot each day)</caption>
                    <thead>
                        <tr className="text-left text-[10px] tracking-wider uppercase text-black/55">
                            <th className="py-2">Time</th><th className="py-2">Bookings</th><th className="py-2">Guests</th><th className="py-2">Occupancy</th>
                        </tr>
                    </thead>
                    <tbody>
                        {slots.map((s: any) => (
                            <tr key={s.time} className="border-t border-outline-variant/10">
                                <td className="py-2">{s.time}</td>
                                <td className="py-2">{s.bookings}</td>
                                <td className="py-2">{s.guests}</td>
                                <td className="py-2">
                                    <div className="flex items-center gap-2">
                                        <div className="w-24 h-2 bg-surface rounded-sm overflow-hidden" aria-hidden="true">
                                            <div className="h-full bg-secondary" style={{ width: `${Math.min(100, s.occupancy)}%` }} />
                                        </div>
                                        <span>{s.occupancy}%</span>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
