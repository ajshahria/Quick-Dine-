/* eslint-disable @typescript-eslint/no-explicit-any */
import { Star } from "lucide-react";
import { usePageTitle } from "../../lib/pageTitle.ts";
import RestaurantImage from "../RestaurantImage.tsx";

interface RestaurantHeroProps {
    restaurant: any;
}

export default function RestaurantHero({ restaurant }: RestaurantHeroProps) {
    usePageTitle(restaurant?.name);
    if (!restaurant) return null;

    return (
        <section className="relative h-[480px] w-full overflow-hidden text-left animate-in fade-in duration-500">
            <RestaurantImage src={restaurant.image} alt="" sizes="100vw" priority className="w-full h-full object-cover brightness-[0.7]" />
            <div className="absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-transparent"></div>

            {/* Hero Overlay Info */}
            <div className="absolute bottom-0 inset-x-0 py-12">
                <div className="max-w-7xl mx-auto px-6 md:px-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                    <div className="space-y-3">
                        <div className="flex flex-wrap gap-2 items-center">
                            <span className="text-[10px] font-medium tracking-widest text-white bg-secondary py-1 px-3 uppercase">
                                {restaurant.cuisine}
                            </span>
                            {restaurant.exclusive && (
                                <span className="text-[10px] font-medium tracking-widest text-white bg-primary border border-white/20 py-1 px-3 uppercase">
                                    EXCLUSIVE
                                </span>
                            )}
                        </div>

                        <h1 className="font-display text-4xl md:text-5xl font-medium text-white tracking-tight leading-tight">
                            {restaurant.name}
                        </h1>

                        <div className="flex items-center gap-4 text-white/90 text-xs">
                            <div className="flex items-center gap-1 text-secondary-container">
                                {restaurant.reviewCount > 0 && <Star size={14} fill="currentColor" aria-hidden="true" />}
                                <span className="font-medium text-white">{restaurant.reviewCount > 0 ? Number(restaurant.rating).toFixed(1) : "New"}</span>
                            </div>
                            <span>•</span>
                            <span>{restaurant.reviewCount || 0} {restaurant.reviewCount === 1 ? "Review" : "Reviews"}</span>
                            <span>•</span>
                            <span>Price: {restaurant.priceRange}</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
