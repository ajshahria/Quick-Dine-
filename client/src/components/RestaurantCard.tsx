import { Link } from "react-router-dom";
import { Star, MapPinIcon } from "lucide-react";
import { nextDiningSlots } from "../lib/diningDate.ts";
import RestaurantImage from "./RestaurantImage.tsx";

interface RestaurantCardProps {
    restaurant: {
        _id: string;
        name: string;
        slug: string;
        cuisine: string;
        priceRange: string;
        rating: number;
        reviewCount: number;
        location: string;
        image: string;
        availableSlots: string[];
        /** Times the API confirmed as free for the searched date and party. */
        availableTimes?: string[];
        featured?: boolean;
        exclusive?: boolean;
    };
    date?: string;
    guests?: string;
}

export default function RestaurantCard({ restaurant, date, guests = "2" }: RestaurantCardProps) {
    // Times the API has checked go straight to booking. Others open the restaurant, which checks them first.
    const checked = date && restaurant.availableTimes ? restaurant.availableTimes : null;
    const next = checked ? { date: date!, isToday: true, slots: checked } : nextDiningSlots(restaurant.availableSlots);
    const slotPath = (slot: string) =>
        `/${checked ? "booking" : "restaurant"}/${restaurant.slug}?${new URLSearchParams({ slot, date: next.date, guests })}`;

    return (
        <div className="group relative bg-white border border-outline-variant/10 card-hover-effect overflow-hidden rounded-md flex flex-col h-full">
            {/* Image & Badges */}
            <Link to={`/restaurant/${restaurant.slug}`} className="relative h-60 overflow-hidden block">
                <RestaurantImage
                    src={restaurant.image}
                    alt={restaurant.name}
                    sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-linear-to-t from-black/30 via-transparent to-transparent"></div>

                {/* Exclusive & Featured Badges */}
                <div className="absolute bottom-4 left-4 flex flex-wrap gap-2">
                    {restaurant.exclusive && (
                        <span className="text-[9px] font-medium tracking-widest text-white bg-secondary py-1 px-2.5 uppercase">
                            EXCLUSIVE
                        </span>
                    )}
                    {restaurant.featured && (
                        <span className="text-[9px] font-medium tracking-widest text-on-primary bg-primary py-1 px-2.5 uppercase">
                            RECOMMENDED
                        </span>
                    )}
                </div>
            </Link>

            {/* Content Body */}
            <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                    {/* Eyebrow metadata */}
                    <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] font-medium text-secondary tracking-widest uppercase">{restaurant.cuisine}</span>
                        <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-medium text-black/65">{restaurant.priceRange}</span>
                            <span className="text-xs" aria-hidden="true">•</span>
                            <div className="flex items-center gap-0.5 text-secondary">
                                {restaurant.reviewCount > 0 && <Star size={12} fill="currentColor" aria-hidden="true" />}
                                <span className="text-xs font-medium text-primary">{restaurant.reviewCount > 0 ? Number(restaurant.rating).toFixed(1) : "New"}</span>
                            </div>
                        </div>
                    </div>

                    {/* Restaurant Title */}
                    <Link to={`/restaurant/${restaurant.slug}`} className="block mb-2">
                        <h3 className="font-display text-lg font-semibold text-primary group-hover:text-secondary transition-colors line-clamp-1">
                            {restaurant.name}
                        </h3>
                    </Link>

                    {/* Location */}
                    <p className="text-xs text-black/65 mb-4 flex items-center gap-1">
                        <MapPinIcon size={14} className="" />
                        {restaurant.location}
                    </p>
                </div>

                {/* Quick Slots */}
                <div>
                    <div className="border-t border-outline-variant/10 my-3"></div>
                    <span className="block text-[9px] font-medium text-black/65 tracking-wider uppercase mb-2">
                        {next.isToday ? "QUICK RESERVATION" : "QUICK RESERVATION, TOMORROW"}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                        {next.slots.slice(0, 3).map((slot) => (
                            <Link
                                key={slot}
                                to={slotPath(slot)}
                                aria-label={`${slot} at ${restaurant.name}`}
                                className="text-[10px] font-medium border border-outline-variant/60 hover:border-primary px-3 py-1.5 transition-colors text-black/65 hover:text-primary bg-surface"
                            >
                                {slot}
                            </Link>
                        ))}
                        <Link
                            to={`/restaurant/${restaurant.slug}`}
                            aria-label={`All times at ${restaurant.name}`}
                            className="text-[10px] font-medium border border-outline-variant/20 px-3 py-1.5 transition-colors text-secondary hover:bg-secondary hover:text-white"
                        >
                            ALL SLOTS
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
