import type { ReactNode } from "react";
import AuthModal from "./AuthModal.tsx";
import Footer from "./Footer.tsx";
import Navbar from "./Navbar.tsx";

export default function PageShell({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen bg-surface flex flex-col pt-20">
            <Navbar />
            <AuthModal />
            <main className="grow max-w-3xl w-full mx-auto px-6 md:px-10 py-16">{children}</main>
            <Footer />
        </div>
    );
}
