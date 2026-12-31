import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Store, UtensilsCrossed } from "lucide-react";
import { useAppContext, type Role } from "../context/AppContext.tsx";

const ROLES: { role: Role; label: string; description: string; path: string; icon: typeof Store }[] = [
    { role: "user", label: "Diner", description: "Search, book and reschedule a table", path: "/dashboard", icon: UtensilsCrossed },
    { role: "owner", label: "Owner", description: "See the floor plan, bookings and insights", path: "/owner/dashboard", icon: Store },
    { role: "admin", label: "Admin", description: "Approve restaurants and view activity", path: "/admin/dashboard", icon: ShieldCheck },
];

/** One-click sign-in with sample data. Shows nothing unless the API has demo mode on. */
export default function DemoButtons({ compact = false, onSignedIn }: { compact?: boolean; onSignedIn?: () => void }) {
    const { demoEnabled, demoLogin } = useAppContext();
    const [pending, setPending] = useState<Role | null>(null);
    const navigate = useNavigate();

    if (!demoEnabled) return null;

    const enter = async (role: Role, path: string) => {
        setPending(role);
        const success = await demoLogin(role);
        setPending(null);
        if (!success) return;
        onSignedIn?.();
        navigate(path);
    };

    return (
        <div role="group" aria-label="Try the demo" className={`grid gap-3 ${compact ? "grid-cols-3" : "grid-cols-1 md:grid-cols-3 md:gap-6"}`}>
            {ROLES.map(({ role, label, description, path, icon: Icon }) => (
                <button
                    key={role}
                    type="button"
                    disabled={pending !== null}
                    onClick={() => enter(role, path)}
                    aria-label={`Try as ${label.toLowerCase()}`}
                    className={`group bg-white border border-outline-variant/40 hover:border-secondary transition-colors cursor-pointer disabled:opacity-60 ${compact ? "py-3 text-center" : "p-6 text-left flex items-start gap-4"}`}
                >
                    <Icon size={compact ? 18 : 24} strokeWidth={1.4} aria-hidden="true" className={`text-secondary shrink-0 ${compact ? "mx-auto mb-1.5" : "mt-0.5"}`} />
                    <span>
                        <span className={`block text-primary font-medium ${compact ? "text-xs" : "text-base"}`}>{pending === role ? "Opening..." : label}</span>
                        {!compact && <span className="block text-sm text-black/65 mt-1">{description}</span>}
                    </span>
                </button>
            ))}
        </div>
    );
}
