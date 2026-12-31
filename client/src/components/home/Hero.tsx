import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, MapPin } from "lucide-react";

export default function Hero() {
    const navigate = useNavigate();

    // Search input states
    const [searchQuery, setSearchQuery] = useState("");
    const [location, setLocation] = useState("");

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (searchQuery) params.append("search", searchQuery);
        if (location) params.append("location", location);

        navigate(`/search?${params.toString()}`);
    };

    return (
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
            {/* Background Image */}
            <div className="absolute inset-0 z-0">
                <img
                    alt=""
                    className="w-full h-full object-cover brightness-70"
                    src="/img/hero-1448.webp"
                    srcSet="/img/hero-640.webp 640w, /img/hero-1080.webp 1080w, /img/hero-1448.webp 1448w"
                    sizes="100vw"
                    fetchPriority="high"
                />
                <div className="absolute inset-0 bg-black/30"></div>
            </div>

            {/* Content */}
            <div className="relative z-10 w-full max-w-7xl px-6 md:px-10 text-center">
                <span className="text-sm text-secondary-container tracking-[0.25em] uppercase block mb-4">
                    EXQUISITE DINING EXPERIENCES
                </span>
                <h1 className="font-display text-4xl md:text-6xl text-white mb-12 max-w-3xl mx-auto leading-[1.15] font-medium tracking-tight drop-shadow-md">
                    Curation for the Discerning Palate
                </h1>

                {/* Search Bar Component */}
                <form
                    onSubmit={handleSearchSubmit}
                    className="bg-white p-3 md:p-2.5 ambient-shadow max-w-4xl mx-auto flex flex-col md:flex-row gap-2 "
                >
                    {/* Search Term / Cuisine */}
                    <div className="flex-1 flex items-center border-b md:border-b-0 md:border-r border-outline-variant/30 px-4 py-3">
                        <Search className="text-outline-variant mr-3 shrink-0" size={18} />
                        <input
                            className="w-full bg-transparent border-none focus:outline-none text-sm text-on-surface placeholder:text-black/65"
                            aria-label="Search restaurants or cuisines"
                            placeholder="Search cuisines, restaurants..."
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    {/* Location */}
                    <div className="flex-1 flex items-center border-b md:border-b-0 md:border-r border-outline-variant/30 px-4 py-3">
                        <MapPin className="text-outline-variant mr-3 shrink-0" size={18} />
                        <input
                            className="w-full bg-transparent border-none focus:outline-none text-sm text-on-surface placeholder:text-black/65"
                            aria-label="Location"
                            placeholder="Location (e.g. Sylhet)"
                            type="text"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                        />
                    </div>

                    <button
                        type="submit"
                        className="bg-primary text-on-primary text-xs tracking-widest uppercase px-8 py-4 md:py-3 hover:bg-secondary hover:text-white transition-soft cursor-pointer"
                    >
                        FIND A TABLE
                    </button>
                </form>
            </div>
        </section>
    );
}
