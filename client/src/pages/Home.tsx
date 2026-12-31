/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from "react";
import Navbar from "../components/Navbar.tsx";
import Footer from "../components/Footer.tsx";
import AuthModal from "../components/AuthModal.tsx";
import Hero from "../components/home/Hero.tsx";
import CuisineBrowse from "../components/home/CuisineBrowse.tsx";
import DemoSection from "../components/home/DemoSection.tsx";
import TrendingRow from "../components/home/TrendingRow.tsx";

import api from "../lib/api.ts";
import { readSavedList, saveList } from "../lib/savedList.ts";
import toast from "react-hot-toast";

export default function Home() {
    const [trending, setTrending] = useState<any[]>(() => readSavedList<any>() ?? []);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchTrending = async () => {
           try {
            const res = await api.get("/restaurants/featured")
            setTrending(res.data)
            saveList(res.data)
           } catch (error : any) {
            toast.error(error?.response?.data?.message || error?.message);
           }finally{
            setLoading(false)
           }
        };
        fetchTrending();
    }, []);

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
