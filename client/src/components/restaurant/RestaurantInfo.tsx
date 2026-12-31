/* eslint-disable @typescript-eslint/no-explicit-any */
import { MapPin, Clock, Utensils, ChefHat } from "lucide-react";

interface RestaurantInfoProps {
    restaurant: any;
}

export default function RestaurantInfo({ restaurant }: RestaurantInfoProps) {
    if (!restaurant) return null;
    const slots = [...(restaurant.availableSlots ?? [])].sort();

    return (
        <div className="space-y-12 text-left">
            {/* Info Ribbon */}
            <div className="grid grid-cols-3 gap-4 py-6 border-y border-outline-variant/10">
                <div className="text-center border-r border-outline-variant/10 px-2">
                    <ChefHat className="text-secondary mx-auto mb-2" size={20} />
                    <span className="block text-[9px] tracking-wider text-black/65 uppercase">CHEF</span>
                    <span className="text-xs text-primary mt-1 block">{restaurant.chef}</span>
                </div>
                <div className="text-center border-r border-outline-variant/10 px-2">
                    <Utensils className="text-secondary mx-auto mb-2" size={20} />
                    <span className="block text-[9px] tracking-wider text-black/65 uppercase">CUISINE</span>
                    <span className="text-xs text-primary mt-1 block">{restaurant.cuisine}</span>
                </div>
                <div className="text-center px-2">
                    <Clock className="text-secondary mx-auto mb-2" size={20} />
                    <span className="block text-[9px] tracking-wider text-black/65 uppercase">TABLES FROM</span>
                    <span className="text-xs text-primary mt-1 block">{slots.length > 1 ? `${slots[0]} to ${slots[slots.length - 1]}` : slots[0] || "Not set"}</span>
                </div>
            </div>

            {/* About Section */}
            <section className="space-y-4">
                <h2 className="font-display text-xl font-semibold text-primary">About the Dining Room</h2>
                <p className="text-sm text-black/65 leading-relaxed">{restaurant.description}</p>
                <div className="flex items-start gap-2 text-sm text-black/65 pt-2">
                    <MapPin size={16} className="text-secondary shrink-0 mt-0.5" />
                    <span>{restaurant.address}</span>
                </div>
            </section>
        </div>
    );
}
