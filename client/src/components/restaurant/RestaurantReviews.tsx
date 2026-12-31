/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import api from "../../lib/api.ts";

const PAGE_SIZE = 5;

export default function RestaurantReviews({ restaurantId }: { restaurantId?: string }) {
    const [reviews, setReviews] = useState<any[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!restaurantId) return;
        let active = true;
        api.get(`/restaurants/${restaurantId}/reviews?page=${page}&limit=${PAGE_SIZE}`)
            .then((res) => {
                if (!active) return;
                setReviews((prev) => (page === 1 ? res.data.items : [...prev, ...res.data.items]));
                setTotal(res.data.total);
                setError("");
            })
            .catch((err: any) => active && setError(err?.response?.data?.message || "Reviews could not be loaded."))
            .finally(() => active && setLoading(false));
        return () => { active = false; };
    }, [restaurantId, page]);

    return (
        <section className="space-y-8 pt-6 border-t border-outline-variant/10 text-left">
            <h2 className="font-display text-xl font-semibold text-primary">Guest Experiences</h2>

            <div className="space-y-6">
                {error ? (
                    <p role="alert" className="text-xs text-error">{error}</p>
                ) : !loading && reviews.length === 0 ? (
                    <p className="text-xs text-black/65 italic">No reviews yet. Diners can review a visit after it is completed.</p>
                ) : (
                    reviews.map((r) => (
                        <div key={r._id} className="pb-6 border-b border-outline-variant/10 last:border-b-0 space-y-2">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-medium text-primary">{r.user?.name || "Former diner"}</h3>
                                    <span className="text-xs text-black/65">Reviewed {new Date(r.createdAt).toLocaleDateString()}</span>
                                </div>
                                <div className="flex items-center gap-0.5 text-secondary" role="img" aria-label={`Rated ${r.rating} out of 5`}>
                                    {[...Array(5)].map((_, i) => (
                                        <Star
                                            key={i}
                                            size={12}
                                            fill={i < r.rating ? "currentColor" : "none"}
                                            className={i < r.rating ? "" : "text-outline-variant"}
                                        />
                                    ))}
                                </div>
                            </div>
                            {r.comment && <p className="text-xs text-black/65 max-w-lg leading-relaxed">{r.comment}</p>}
                        </div>
                    ))
                )}
                {loading && <p className="text-xs text-black/65">Loading reviews…</p>}
                {!loading && !error && reviews.length < total && (
                    <button onClick={() => { setLoading(true); setPage((p) => p + 1); }} className="text-xs tracking-widest uppercase text-secondary hover:underline cursor-pointer">
                        Show more reviews
                    </button>
                )}
            </div>
        </section>
    );
}
