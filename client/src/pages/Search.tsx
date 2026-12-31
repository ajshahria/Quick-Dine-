/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar.tsx";
import Footer from "../components/Footer.tsx";
import RestaurantCard from "../components/RestaurantCard.tsx";
import AuthModal from "../components/AuthModal.tsx";
import { diningToday } from "../lib/diningDate.ts";
import { SlidersHorizontal, Search as SearchIcon, X, Check, MapPin, SearchXIcon } from "lucide-react";
import api from "../lib/api.ts";
import { useDialog } from "../lib/useDialog.ts";
import toast from "react-hot-toast";

const PAGE_SIZE = 12;

export default function Search() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [restaurants, setRestaurants] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [loadingMore, setLoadingMore] = useState(false);

    // UI Layout states
    const [showMobileFilters, setShowMobileFilters] = useState(false);
    const filterDialog = useDialog<HTMLDivElement>(showMobileFilters, () => setShowMobileFilters(false));

    // Filter states initialized from URL params
    const searchVal = searchParams.get("search") || "";
    const locationVal = searchParams.get("location") || "";
    const cuisinesSelected = searchParams.getAll("cuisine");
    const pricesSelected = searchParams.getAll("priceRange");
    const sortVal = searchParams.get("sort") || "";
    const dateVal = searchParams.get("date") || "";
    const guestsVal = searchParams.get("guests") || "2";
    const timeVal = searchParams.get("time") || "";

    // Temp text inputs for immediate user typing (submit on enter/click)
    const [tempSearch, setTempSearch] = useState(searchVal);
    const [tempLocation, setTempLocation] = useState(locationVal);

    const [tempDate, setTempDate] = useState(dateVal);
    const [tempGuests, setTempGuests] = useState(guestsVal);
    const [tempTime, setTempTime] = useState(timeVal);

    useEffect(() => {
        // Sync inputs with URL params on navigation
        (() => {
            setTempSearch(searchVal);
            setTempLocation(locationVal);
            setTempDate(dateVal);
            setTempGuests(guestsVal);
            setTempTime(timeVal);
        })();
    }, [searchVal, locationVal, dateVal, guestsVal, timeVal]);

    useEffect(() => {
        // Filters can change faster than the server answers; only the latest answer counts.
        let active = true;
        const fetchRestaurants = async () => {
            try {
                setLoading(true);

                const res = await api.get(`/restaurants?${searchParams.toString()}&page=1&limit=${PAGE_SIZE}`)
                if (!active) return;
                // An API deployed before paging returns a plain array.
                const items = Array.isArray(res.data) ? res.data : res.data.items
                setRestaurants(items)
                setTotal(Array.isArray(res.data) ? items.length : res.data.total)
                setPage(1)
            } catch (error:any) {
                if (!active) return;
                toast.error(error?.response?.data?.message || error?.message);
            }finally{
            if (active) setLoading(false)
            }
        };

        fetchRestaurants();
        return () => { active = false; };
    }, [searchParams]);

    const loadMore = async () => {
        if (loadingMore) return;
        setLoadingMore(true);
        try {
            const res = await api.get(`/restaurants?${searchParams.toString()}&page=${page + 1}&limit=${PAGE_SIZE}`);
            setRestaurants((prev) => [...prev, ...res.data.items]);
            setTotal(res.data.total);
            setPage(page + 1);
        } catch (error: any) {
            toast.error(error?.response?.data?.message || error?.message);
        } finally {
            setLoadingMore(false);
        }
    };

    const handleTextSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const nextParams = new URLSearchParams(searchParams);
        if (tempSearch) nextParams.set("search", tempSearch);
        else nextParams.delete("search");

        if (tempLocation) nextParams.set("location", tempLocation);
        else nextParams.delete("location");

        // Party size and time only narrow the results once there is a date.
        for (const [key, value] of [["date", tempDate], ["guests", tempDate && tempGuests], ["time", tempDate && tempTime]]) {
            if (value) nextParams.set(key, value);
            else nextParams.delete(key);
        }

        setSearchParams(nextParams);
    };

    const handleCuisineToggle = (cuisine: string) => {
        const nextParams = new URLSearchParams(searchParams);
        const current = nextParams.getAll("cuisine");

        if (current.includes(cuisine)) {
            // Remove
            const updated = current.filter((c) => c !== cuisine);
            nextParams.delete("cuisine");
            updated.forEach((u) => nextParams.append("cuisine", u));
        } else {
            // Add
            nextParams.append("cuisine", cuisine);
        }
        setSearchParams(nextParams);
    };

    const handlePriceToggle = (price: string) => {
        const nextParams = new URLSearchParams(searchParams);
        const current = nextParams.getAll("priceRange");

        if (current.includes(price)) {
            const updated = current.filter((p) => p !== price);
            nextParams.delete("priceRange");
            updated.forEach((u) => nextParams.append("priceRange", u));
        } else {
            nextParams.append("priceRange", price);
        }
        setSearchParams(nextParams);
    };

    const handleSortChange = (sort: string) => {
        const nextParams = new URLSearchParams(searchParams);
        if (sort) {
            nextParams.set("sort", sort);
        } else {
            nextParams.delete("sort");
        }
        setSearchParams(nextParams);
    };

    const clearAllFilters = () => {
        setSearchParams(new URLSearchParams());
        setTempSearch("");
        setTempLocation("");
        setTempDate("");
        setTempGuests("2");
        setTempTime("");
    };

    const priceOptions = ["$", "$$", "$$$", "$$$$"];
    const cuisineOptions = ["Italian", "French", "Japanese", "Steakhouse", "Vegetarian"];

    return (
        <div className="min-h-screen bg-surface flex flex-col pt-20">
            <Navbar />
            <AuthModal />

            <h1 className="sr-only">Find a restaurant</h1>
            {/* Sub-header / Search inputs */}
            <div className="bg-white border-b border-outline-variant/10 py-4 z-10 md:sticky md:top-16 shadow-sm">
                <div className="max-w-7xl mx-auto px-6 md:px-10 flex flex-col md:flex-row gap-4 items-center justify-between">
                    <form onSubmit={handleTextSubmit} className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                        <div className="relative grow sm:grow-0 min-w-50">
                            <SearchIcon size={16} className="absolute left-2.5 top-2 text-black/65" />
                            <input
                                type="text"
                                aria-label="Search restaurants or cuisines"
                                placeholder="Search cuisine or name..."
                                value={tempSearch}
                                onChange={(e) => setTempSearch(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 text-xs border border-outline-variant/40 rounded-md focus:border-secondary focus:outline-none bg-surface-container-low/30"
                            />
                        </div>
                        <div className="relative grow sm:grow-0 min-w-50">
                            <MapPin size={16} className="absolute left-2.5 top-2 text-black/65" />
                            <input
                                type="text"
                                aria-label="Location"
                                placeholder="Location..."
                                value={tempLocation}
                                onChange={(e) => setTempLocation(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 text-xs border border-outline-variant/40 rounded-md focus:border-secondary focus:outline-none bg-surface-container-low/30"
                            />
                        </div>
                        <label className="text-[10px] text-black/65">Date
                            <input type="date" min={diningToday()} value={tempDate} onChange={(e) => setTempDate(e.target.value)} className="block text-xs border border-outline-variant/40 rounded-md px-2 py-1.5 bg-white text-on-surface" />
                        </label>
                        <label className="text-[10px] text-black/65">Time
                            <input type="time" step={1800} value={tempTime} onChange={(e) => setTempTime(e.target.value)} className="block text-xs border border-outline-variant/40 rounded-md px-2 py-1.5 bg-white text-on-surface" />
                        </label>
                        <label className="text-[10px] text-black/65">Guests
                            <input type="number" min={1} step={1} value={tempGuests} onChange={(e) => setTempGuests(e.target.value)} className="block w-16 text-xs border border-outline-variant/40 rounded-md px-2 py-1.5 bg-white text-on-surface" />
                        </label>
                        <button
                            type="submit"
                            className="bg-primary hover:bg-secondary text-white text-[10px] font-medium tracking-wider uppercase px-5 py-2.5 rounded-md cursor-pointer transition-colors"
                        >
                            UPDATE
                        </button>
                    </form>

                    <div className="flex gap-3 w-full md:w-auto justify-end">
                        <button
                            onClick={() => setShowMobileFilters(true)}
                            className="md:hidden flex items-center gap-1.5 border border-outline-variant/50 hover:border-primary text-xs font-medium px-4 py-2 bg-white cursor-pointer transition-colors"
                        >
                            <SlidersHorizontal size={14} />
                            <span>Filters</span>
                        </button>
                    </div>
                </div>
            </div>

            <main className="grow max-w-7xl w-full mx-auto px-6 md:px-10 py-10 flex gap-10">
                {/* Desktop Sidebar Filters */}
                <aside className="hidden md:block w-64 shrink-0">
                    <div className="sticky top-44 space-y-8">
                        <div className="flex justify-between items-center pb-4 border-b border-outline-variant/10">
                            <h2 className="font-display text-lg font-medium text-primary">Filters</h2>
                            <button
                                onClick={clearAllFilters}
                                className="text-[10px] font-medium text-secondary hover:text-primary tracking-wider uppercase cursor-pointer"
                            >
                                Clear All
                            </button>
                        </div>

                        {/* Cuisine Filter */}
                        <div className="space-y-3">
                            <h3 className="text-xs font-medium text-primary tracking-wider uppercase">Cuisine</h3>
                            <div className="space-y-2">
                                {cuisineOptions.map((c) => {
                                    const active = cuisinesSelected.includes(c);
                                    return (
                                        <button
                                            key={c}
                                            onClick={() => handleCuisineToggle(c)} aria-pressed={active}
                                            className="w-full flex items-center justify-between text-left text-xs text-black/65 hover:text-primary transition-colors cursor-pointer py-1"
                                        >
                                            <span>{c}</span>
                                            <div
                                                className={`w-4 h-4 border rounded-sm flex items-center justify-center transition-colors ${
                                                    active ? "bg-primary border-primary text-white" : "border-outline-variant"
                                                }`}
                                            >
                                                {active && <Check size={10} />}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Price Range Filter */}
                        <div className="space-y-3">
                            <h3 className="text-xs text-primary tracking-wider uppercase">Price Range</h3>
                            <div className="grid grid-cols-4 gap-1.5">
                                {priceOptions.map((p) => {
                                    const active = pricesSelected.includes(p);
                                    return (
                                        <button
                                            key={p}
                                            onClick={() => handlePriceToggle(p)} aria-pressed={active}
                                            className={`py-2 text-center text-xs transition-colors cursor-pointer border rounded-sm ${
                                                active
                                                    ? "bg-primary border-primary text-white"
                                                    : "border-outline-variant/50 text-on-surface hover:border-primary"
                                            }`}
                                        >
                                            {p}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </aside>

                {/* Results Section */}
                <div className="flex-1 flex flex-col">
                    <div className="flex justify-between items-center mb-8 pb-4 border-b border-outline-variant/10">
                        <p className="text-sm text-black/65">
                            {total} {total === 1 ? "Restaurant" : "Restaurants"} {dateVal ? `with a table for ${guestsVal}` : "Available"}
                        </p>

                        <div className="flex items-center gap-2">
                            <label htmlFor="search-sort" className="text-xs text-black/65 tracking-wider uppercase">SORT BY:</label>
                            <select
                                id="search-sort"
                                value={sortVal}
                                onChange={(e) => handleSortChange(e.target.value)}
                                className="text-xs bg-transparent border border-outline-variant/30 px-3 py-1.5 focus:outline-none cursor-pointer rounded-sm"
                            >
                                <option value="">Default (Newest)</option>
                                <option value="price_low">Price: Low to High</option>
                                <option value="price_high">Price: High to Low</option>
                            </select>
                        </div>
                    </div>

                    {loading ? (
                        <div className="grow flex justify-center items-center py-24">
                            <div className="w-10 h-10 border-2 border-outline-variant/30 border-t-secondary rounded-full animate-spin"></div>
                        </div>
                    ) : restaurants.length === 0 ? (
                        <div className="grow flex flex-col items-center justify-center py-24 text-center">
                            <SearchXIcon size={36} className="text-outline-variant mb-4" />
                            <h2 className="font-display text-xl font-medium mb-2">No Restaurants Found</h2>
                            <p className="text-xs text-black/65 max-w-sm mb-6">
                                We couldn't find any premium establishments matching your search query. Try widening your filters.
                            </p>
                            <button
                                onClick={clearAllFilters}
                                className="bg-primary hover:bg-secondary text-white text-xs tracking-widest uppercase px-6 py-3 transition-colors cursor-pointer"
                            >
                                CLEAR ALL FILTERS
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col lg:flex-row gap-6 grow">
                            {/* Restaurants List Grid */}
                            <div className="grid gap-6 grow grid-cols-1 lg:grid-cols-2 ">
                                {restaurants.map((restaurant) => (
                                    <RestaurantCard key={restaurant._id} restaurant={restaurant} date={dateVal || undefined} guests={guestsVal} />
                                ))}
                            </div>
                        </div>
                    )}
                    {!loading && restaurants.length < total && (
                        <div className="flex flex-col items-center gap-2 mt-10">
                            <p className="text-xs text-black/65">Showing {restaurants.length} of {total}</p>
                            <button
                                onClick={loadMore}
                                disabled={loadingMore}
                                className="border border-primary text-primary hover:bg-primary hover:text-white text-xs tracking-widest uppercase px-6 py-3 transition-colors cursor-pointer disabled:opacity-50"
                            >
                                {loadingMore ? "Loading…" : "Load more"}
                            </button>
                        </div>
                    )}
                </div>
            </main>

            {/* Mobile Filters Drawer Modal */}
            {showMobileFilters && (
                <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm md:hidden animate-in fade-in duration-200">
                    <div ref={filterDialog} role="dialog" aria-modal="true" aria-label="Filters" className="w-80 bg-white h-full p-6 flex flex-col justify-between shadow-2xl animate-in slide-in-from-right duration-300">
                        <div>
                            <div className="flex justify-between items-center pb-4 border-b border-outline-variant/10">
                                <h2 className="font-display text-lg font-medium text-primary">Filters</h2>
                                <button
                                    onClick={() => setShowMobileFilters(false)} aria-label="Close filters"
                                    className="p-1 text-black/65 hover:text-primary transition-colors cursor-pointer"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Cuisines */}
                            <div className="py-6 space-y-3">
                                <h3 className="text-xs text-primary tracking-wider uppercase">Cuisine</h3>
                                <div className="space-y-2">
                                    {cuisineOptions.map((c) => {
                                        const active = cuisinesSelected.includes(c);
                                        return (
                                            <button
                                                key={c}
                                                onClick={() => handleCuisineToggle(c)} aria-pressed={active}
                                                className="w-full flex items-center justify-between text-left text-xs text-black/65 hover:text-primary py-1 cursor-pointer"
                                            >
                                                <span>{c}</span>
                                                <div
                                                    className={`w-4 h-4 border rounded-sm flex items-center justify-center ${
                                                        active ? "bg-primary border-primary text-white" : "border-outline-variant"
                                                    }`}
                                                >
                                                    {active && <Check size={10} />}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Prices */}
                            <div className="py-4 space-y-3 border-t border-outline-variant/10">
                                <h3 className="text-xs font-medium text-primary tracking-wider uppercase">Price Range</h3>
                                <div className="grid grid-cols-4 gap-1.5">
                                    {priceOptions.map((p) => {
                                        const active = pricesSelected.includes(p);
                                        return (
                                            <button
                                                key={p}
                                                onClick={() => handlePriceToggle(p)} aria-pressed={active}
                                                className={`py-2 text-center text-xs font-medium transition-colors cursor-pointer border rounded-sm ${
                                                    active
                                                        ? "bg-primary border-primary text-white"
                                                        : "border-outline-variant/50 text-on-surface hover:border-primary"
                                                }`}
                                            >
                                                {p}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Drawer Bottom Actions */}
                        <div className="border-t border-outline-variant/10 pt-4 flex gap-3">
                            <button
                                onClick={clearAllFilters}
                                className="flex-1 border border-outline-variant/50 py-3 text-xs font-medium tracking-widest uppercase cursor-pointer"
                            >
                                CLEAR
                            </button>
                            <button
                                onClick={() => setShowMobileFilters(false)}
                                className="flex-1 bg-primary text-white py-3 text-xs font-medium tracking-widest uppercase hover:bg-secondary cursor-pointer"
                            >
                                APPLY
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <Footer />
        </div>
    );
}
