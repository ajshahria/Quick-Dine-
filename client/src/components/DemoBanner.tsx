import { useNavigate } from "react-router-dom";
import { useAppContext } from "../context/AppContext.tsx";

export default function DemoBanner() {
    const { user, logout } = useAppContext();
    const navigate = useNavigate();

    if (!user?.isDemo) return null;

    const leave = async () => {
        if (await logout()) navigate("/");
    };

    return (
        <aside aria-label="Demo mode" className="sticky bottom-0 z-30 bg-secondary-container text-on-surface text-xs px-6 py-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <span>You're trying the {user.role === "user" ? "diner" : user.role} demo. It uses sample data that resets.</span>
            <button type="button" onClick={leave} className="font-medium underline underline-offset-2 cursor-pointer hover:no-underline">
                Leave or switch role
            </button>
        </aside>
    );
}
