/* eslint-disable @typescript-eslint/no-explicit-any */
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import RestaurantCard from "../RestaurantCard.tsx";

interface TrendingRowProps {
    trending: any[];
    loading: boolean;
}

export default function TrendingRow({ trending, loading }: TrendingRowProps) {
    return (
        <section className="py-24 bg-surface-container-low/50">
            <div className="max-w-7xl mx-auto px-6 md:px-10">
                <div className="flex justify-between items-end mb-12">
                    <div>
                        <span className="text-[10px] text-secondary tracking-[0.2em] block mb-2 uppercase">
                            CURRENTLY TRENDING
                        </span>
                        <h2 className="font-display text-2xl md:text-3xl font-semibold text-primary">Trending Fine Dining</h2>
                    </div>
                    <Link
                        to="/search"
                        className="text-xs text-secondary hover:text-primary transition-colors flex items-center gap-1.5 group"
                    >
                        VIEW ALL <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                    </Link>
                </div>

                {loading && trending.length === 0 ? (
                    <div aria-hidden="true" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {[1, 2, 3].map((n) => (
                            <div key={n} className="bg-white border border-outline-variant/10 rounded-md overflow-hidden animate-pulse">
                                <div className="h-60 bg-black/10" />
                                <div className="p-5 space-y-3">
                                    <div className="h-3 w-20 bg-black/10" />
                                    <div className="h-5 w-40 bg-black/10" />
                                    <div className="h-3 w-28 bg-black/10" />
                                    <div className="h-8 w-full bg-black/5 mt-8" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {trending.slice(0, 3).map((r) => (
                            <RestaurantCard key={r._id} restaurant={r} />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}
