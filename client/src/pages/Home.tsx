/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from "react";
import Navbar from "../components/Navbar.tsx";
import Footer from "../components/Footer.tsx";
import AuthModal from "../components/AuthModal.tsx";
import Hero from "../components/home/Hero.tsx";
import CuisineBrowse from "../components/home/CuisineBrowse.tsx";
import DemoSection from "../components/home/DemoSection.tsx";
import TrendingRow from "../components/home/TrendingRow.tsx";

import { useAppContext } from "../context/AppContext.tsx";
import api from "../lib/api.ts";
import { readSavedList, saveList } from "../lib/savedList.ts";
import toast from "react-hot-toast";

export default function Home() {
    const isDemo = !!useAppContext().user?.isDemo;
    const [trending, setTrending] = useState<any[]>(() => (isDemo ? null : readSavedList<any>()) ?? []);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let current = true;
        const fetchTrending = async () => {
           try {
            const res = await api.get("/restaurants/featured")
            if (!current) return;
            setTrending(res.data)
            // Demo restaurants must not appear for ordinary visitors.
            if (!res.data.some((r: any) => r.isDemo)) saveList(res.data)
           } catch (error : any) {
            if (current) toast.error(error?.response?.data?.message || error?.message);
           }finally{
            if (current) setLoading(false);
           }
        };
        fetchTrending();
        // Entering or leaving the demo changes which restaurants are visible, so start over.
        return () => { current = false; setTrending([]); setLoading(true); };
    }, [isDemo]);

    return (
        <div className="min-h-screen bg-surface flex flex-col pt-0">
            <Navbar />
            <AuthModal />
            <main className="flex-1">
                <Hero />
                <DemoSection />
                <CuisineBrowse />
                <TrendingRow trending={trending} loading={loading} />
            </main>
            <Footer />
        </div>
    );
}
