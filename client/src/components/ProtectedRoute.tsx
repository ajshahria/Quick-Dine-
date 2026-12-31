import { Link } from "react-router-dom";
import { useAppContext } from "../context/AppContext.tsx";
import { dashboardPath } from "../lib/dashboards.ts";
import { ShieldAlert } from "lucide-react";
import AuthModal from "./AuthModal.tsx";
import Loader from "./Loader.tsx";

interface ProtectedRouteProps {
    children: React.ReactNode;
    allowedRoles?: ("user" | "admin" | "owner")[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
    const { isAuthenticated, user, loading, openAuthModal, logout } = useAppContext();

    if (loading) {
        return <Loader text="Loading Panel Access..." />;
    }

    if (!isAuthenticated) {
        return (
            <main className="min-h-screen bg-surface flex flex-col items-center justify-center p-6 text-center">
                <div className="max-w-md bg-white border border-outline-variant/20 p-10 ambient-shadow rounded-lg flex flex-col items-center">
                    <ShieldAlert size={40} className="text-secondary mb-6" />
                    <h1 className="font-display text-2xl text-primary mb-3">Login to continue</h1>
                    <p className="text-sm text-black/65 mb-8 leading-relaxed">
                        Reservation booking and dashboard management are reserved exclusively for registered QuickDine members.
                    </p>

                    <div className="flex flex-col gap-3 w-full">
                        <button
                            onClick={() => openAuthModal("login")}
                            className="w-full bg-primary hover:bg-primary-container text-white py-3.5 px-4 text-xs font-medium tracking-widest uppercase hover:text-secondary focus:outline-none transition-colors cursor-pointer"
                        >
                            AUTHENTICATE
                        </button>
                        <AuthModal />
                    </div>
                </div>
            </main>
        );
    }

    if (allowedRoles && user && !allowedRoles.includes(user.role)) {
        return (
            <main className="min-h-screen bg-surface flex flex-col items-center justify-center p-6 text-center">
                <div className="max-w-md bg-white border border-outline-variant/20 p-10 ambient-shadow rounded-lg flex flex-col items-center">
                    <ShieldAlert size={40} className="text-error mb-6" />
                    <h1 className="font-display text-2xl text-primary mb-3">Access Denied</h1>
                    <p className="text-sm text-black/65 mb-8 leading-relaxed">
                        You are signed in as {user.email} ({user.role === "user" ? "diner" : user.role}). This page needs a different account type.
                    </p>
                    <div className="flex flex-col gap-3 w-full">
                        <Link
                            to={dashboardPath(user.role)}
                            className="w-full bg-primary hover:bg-primary-container text-white py-3.5 px-4 text-xs font-medium tracking-widest uppercase hover:text-secondary transition-colors"
                        >
                            Go to my dashboard
                        </Link>
                        <button
                            onClick={async () => { if (await logout()) openAuthModal("login"); }}
                            className="w-full border border-outline-variant/40 hover:border-secondary text-primary py-3.5 px-4 text-xs font-medium tracking-widest uppercase transition-colors cursor-pointer"
                        >
                            Sign in as someone else
                        </button>
                    </div>
                </div>
            </main>
        );
    }

    return <>{children}</>;
}
