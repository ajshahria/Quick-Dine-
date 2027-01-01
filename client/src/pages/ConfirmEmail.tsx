import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import PageShell from "../components/PageShell.tsx";
import { useAppContext } from "../context/AppContext.tsx";
import { dashboardPath } from "../lib/dashboards.ts";

/** Opened from the sign-up email. It waits for a click because mail scanners open links by themselves. */
export default function ConfirmEmail() {
    const { confirmEmail } = useAppContext();
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const [saving, setSaving] = useState(false);

    const handleConfirm = async () => {
        setSaving(true);
        const account = await confirmEmail(params.get("token") ?? "");
        setSaving(false);
        if (account) navigate(dashboardPath(account.role), { replace: true });
    };

    return (
        <PageShell>
            <div className="text-center py-12">
                <h1 className="font-display text-3xl md:text-4xl text-primary mb-4">Confirm your email</h1>
                <p className="text-sm text-black/65 mb-10">One last step to create your QuickDine account.</p>
                <button
                    type="button"
                    disabled={saving}
                    onClick={handleConfirm}
                    className="bg-primary hover:bg-secondary text-white text-xs font-medium tracking-widest uppercase px-8 py-4 transition-colors disabled:opacity-75 cursor-pointer"
                >
                    {saving ? "Confirming..." : "Confirm my email"}
                </button>
            </div>
        </PageShell>
    );
}
