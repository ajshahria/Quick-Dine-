/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useAppContext } from "../context/AppContext.tsx";
import Navbar from "../components/Navbar.tsx";
import Footer from "../components/Footer.tsx";
import AuthModal from "../components/AuthModal.tsx";
import toast from "react-hot-toast";
import Loader from "../components/Loader.tsx";
import RestaurantHero from "../components/restaurant/RestaurantHero.tsx";
import RestaurantInfo from "../components/restaurant/RestaurantInfo.tsx";
import RestaurantReviews from "../components/restaurant/RestaurantReviews.tsx";
import BookingWidget from "../components/restaurant/BookingWidget.tsx";
import api from "../lib/api.ts";
import { diningToday } from "../lib/diningDate.ts";
import { errorMessage, type Slot } from "../lib/types.ts";

export default function RestaurantDetail() {
    const { slug } = useParams<{ slug: string }>();
    const { isAuthenticated, openAuthModal } = useAppContext();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const wanted = { date:searchParams.get("date") || "", slot:searchParams.get("slot") || "", guests:searchParams.get("guests") || "" };

    const [restaurant, setRestaurant] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    // Booking Widget states
    const [selectedDate, setSelectedDate] = useState("");
    const [selectedGuests, setSelectedGuests] = useState(/^[1-9]\d*$/.test(wanted.guests) ? wanted.guests : "2");
    const [selectedSlot, setSelectedSlot] = useState("");
    const [slotsAvailability, setSlotsAvailability] = useState<Slot[]>([]);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [availabilityError, setAvailabilityError] = useState("");

    useEffect(() => {
        const fetchRestaurant = async () => {
           try {
            setLoading(true);
            const res = await api.get(`/restaurants/${slug}`)
            setRestaurant(res.data)

            const today = diningToday();
            setSelectedDate(/^\d{4}-\d{2}-\d{2}$/.test(wanted.date) && wanted.date >= today ? wanted.date : today);


           } catch (error:any) {
            toast.error(error?.response?.data?.message || error?.message);
            navigate("/");
           }
           finally {
            setLoading(false)
           }
        };

        if (slug) {
            fetchRestaurant();
        }
    }, [slug, navigate, wanted.date]);

    useEffect(() => {
        let active = true;
        if (!restaurant?._id || !selectedDate) return;
        const fetchAvailability = async () => {
            setLoadingSlots(true);
            setAvailabilityError("");
            setSelectedSlot("");
            setSlotsAvailability([]);
            try {
                const res = await api.get(`/restaurants/${restaurant._id}/availability?date=${selectedDate}`);
                if (!active) return;
                setSlotsAvailability(res.data);
                // A link from a restaurant card names a time. Select it only if it is really free.
                if (selectedDate === wanted.date && (res.data as Slot[]).some((s) => s.time === wanted.slot && s.isAvailable && s.availableSeats >= Number(wanted.guests || 2))) setSelectedSlot(wanted.slot);
            } catch {
                if (active) setAvailabilityError("Availability could not be loaded. Choose the date again to retry.");
            } finally { if (active) setLoadingSlots(false); }
        };
        void fetchAvailability();
        return () => { active = false; };
    }, [restaurant?._id, selectedDate, wanted.date, wanted.slot, wanted.guests]);

    if (loading) {
        return <Loader text="Loading Restaurant Details..." />;
    }

    if (!restaurant) return null;

    const handleReserveClick = () => {
        if (loadingSlots || availabilityError || !slotsAvailability.some(s => s.time === selectedSlot && s.isAvailable && s.availableSeats >= Number(selectedGuests))) {
            toast.error("Please select a dining time slot.");
            return;
        }

        if (!isAuthenticated) {
            openAuthModal("login");
            return;
        }

        // Redirect to confirmation page with query params
        navigate(`/booking/${restaurant.slug}?slot=${selectedSlot}&date=${selectedDate}&guests=${selectedGuests}`);
    };

    const joinWaitlist = async (time: string) => {
        if (!isAuthenticated) { openAuthModal("login"); return; }
        try {
            await api.post("/waitlist", { restaurantId:restaurant._id, date:selectedDate, time, guests:Number(selectedGuests) });
            toast.success("You are on the waitlist. Check My Bookings for an open table.");
        } catch (error) {
            toast.error(errorMessage(error, "Could not join the waitlist."));
        }
    };

    return (
        <div className="min-h-screen bg-surface flex flex-col pt-20">
            <Navbar />
            <AuthModal />

            {/* Hero Image Section */}
            <RestaurantHero restaurant={restaurant} />

            {/* Split Content Section */}
            <main className="grow max-w-7xl w-full mx-auto px-6 md:px-10 py-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                    {/* Left Column (Details, Menu, Reviews) */}
                    <div className="lg:col-span-8 space-y-12">
                        <RestaurantInfo restaurant={restaurant} />
                        <RestaurantReviews restaurantId={restaurant?._id} />
                    </div>

                    {/* Right Column (Sticky Reservation Widget) */}
                    <div className="lg:col-span-4 lg:sticky lg:top-36">
                        <BookingWidget
                            restaurant={restaurant}
                            selectedDate={selectedDate}
                            setSelectedDate={setSelectedDate}
                            selectedGuests={selectedGuests}
                            setSelectedGuests={setSelectedGuests}
                            selectedSlot={selectedSlot}
                            setSelectedSlot={setSelectedSlot}
                            slotsAvailability={slotsAvailability}
                            loadingSlots={loadingSlots}
                            availabilityError={availabilityError}
                            isAuthenticated={isAuthenticated}
                            handleReserveClick={handleReserveClick}
                            onJoinWaitlist={joinWaitlist}
                        />
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}
