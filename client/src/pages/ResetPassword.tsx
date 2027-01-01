import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import PageShell from "../components/PageShell.tsx";
import { useAppContext } from "../context/AppContext.tsx";
import { dashboardPath } from "../lib/dashboards.ts";

/** Opened from the forgotten-password email. */
export default function ResetPassword() {
    const { resetPassword } = useAppContext();
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const [password, setPassword] = useState("");
    const [repeat, setRepeat] = useState("");
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (password !== repeat) { toast.error("The passwords don't match"); return; }
        setSaving(true);
        const account = await resetPassword(params.get("token") ?? "", password);
        setSaving(false);
        if (account) navigate(dashboardPath(account.role), { replace: true });
    };

    const fields = [
        { id: "new-password", label: "NEW PASSWORD", value: password, set: setPassword },
        { id: "repeat-password", label: "REPEAT NEW PASSWORD", value: repeat, set: setRepeat },
    ];

    return (
        <PageShell>
            <form onSubmit={handleSubmit} className="max-w-sm mx-auto py-12 space-y-6">
                <div className="text-center">
                    <h1 className="font-display text-3xl md:text-4xl text-primary mb-4">Choose a new password</h1>
                    <p className="text-sm text-black/65">Use at least 8 characters. Your other devices will be signed out.</p>
                </div>
                {fields.map(({ id, label, value, set }) => (
                    <div key={id} className="space-y-1">
                        <label htmlFor={id} className="block text-left text-[10px] font-medium text-black/65 tracking-wider uppercase">{label}</label>
                        <input
                            id={id}
                            type="password"
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={value}
                            onChange={(e) => set(e.target.value)}
                            className="w-full pb-2 pt-1 text-sm bg-transparent border-b border-outline-variant/60 focus:border-secondary focus:outline-none transition-colors"
                        />
                    </div>
                ))}
                <button
                    type="submit"
                    disabled={saving}
                    className="w-full bg-primary hover:bg-secondary text-white py-3.5 px-4 text-xs font-medium tracking-widest uppercase transition-colors disabled:opacity-75 cursor-pointer"
                >
                    {saving ? "Saving..." : "Save new password"}
                </button>
            </form>
        </PageShell>
    );
}
