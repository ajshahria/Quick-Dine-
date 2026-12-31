import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAppContext } from "../context/AppContext.tsx";
import { useDialog } from "../lib/useDialog.ts";
import { pathAfterSignIn } from "../lib/dashboards.ts";
import DemoButtons from "./DemoButtons.tsx";
import { X, Mail, Lock, User, Phone } from "lucide-react";

export default function AuthModal() {
    const { isAuthModalOpen, setAuthModalOpen, authMode, setAuthMode, login, register, demoEnabled } = useAppContext();
    const isLoginTab = authMode === "login";
    const navigate = useNavigate();
    const { pathname } = useLocation();

    // Form states
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [phone, setPhone] = useState("");
    const [isOwner, setIsOwner] = useState<boolean>(false);

    const [formLoading, setFormLoading] = useState(false);

    const resetForm = () => {
        setName("");
        setEmail("");
        setPassword("");
        setPhone("");
        setIsOwner(false);
    };

    const handleClose = () => {
        resetForm();
        setAuthModalOpen(false);
    };

    const dialogRef = useDialog<HTMLDivElement>(isAuthModalOpen, handleClose);

    if (!isAuthModalOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormLoading(true);

        const account = isLoginTab
            ? await login(email, password)
            : await register(name, email, password, phone, isOwner ? "owner" : "user");

        setFormLoading(false);
        if (account) {
            handleClose();
            const path = pathAfterSignIn(account.role, pathname);
            if (path && path !== pathname) navigate(path);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            {/* Click outside to close */}
            <div className="absolute inset-0" onClick={handleClose}></div>

            {/* Modal Container */}
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="auth-title"
                className="relative w-full max-w-md max-h-full overflow-y-auto bg-white border border-outline-variant/30 ambient-shadow rounded-lg z-10 flex flex-col"
            >
                {/* Close Button */}
                <button
                    onClick={handleClose}
                    className="absolute top-3 right-3 p-1 z-10 text-black/65 hover:text-primary transition-colors cursor-pointer"
                    aria-label="Close"
                >
                    <X size={20} />
                </button>

                {/* Header Tabs */}
                <div className="flex border-b border-outline-variant/20">
                    <button
                        type="button"
                        aria-pressed={isLoginTab}
                        onClick={() => setAuthMode("login")}
                        className={`flex-1 py-5 text-center text-xs font-medium tracking-widest transition-soft cursor-pointer ${
                            isLoginTab
                                ? "text-primary border-b-2 border-primary bg-surface-container-lowest"
                                : "text-black/65 hover:text-primary bg-surface-container-low/50"
                        }`}
                    >
                        SIGN IN
                    </button>
                    <button
                        type="button"
                        aria-pressed={!isLoginTab}
                        onClick={() => setAuthMode("register")}
                        className={`flex-1 py-5 text-center text-xs font-medium tracking-widest transition-soft cursor-pointer ${
                            !isLoginTab
                                ? "text-primary border-b-2 border-primary bg-surface-container-lowest"
                                : "text-black/65 hover:text-primary bg-surface-container-low/50"
                        }`}
                    >
                        SIGN UP
                    </button>
                </div>

                {/* Form Content */}
                <form onSubmit={handleSubmit} className="p-8 space-y-6 flex-1 flex flex-col justify-between">
                    <div>
                        <div className="text-center mb-8">
                            <h2 id="auth-title" className="font-display text-2xl font-medium text-primary tracking-tight">Welcome to QuickDine</h2>
                            <p className="text-xs text-black/65 mt-2 leading-relaxed">
                                Access your exclusive reservations and curated dining profile.
                            </p>
                        </div>

                        <div className="space-y-5">
                            {/* Name Field (Register Only) */}
                            {!isLoginTab && (
                                <div className="space-y-1">
                                    <label htmlFor="auth-name" className="block text-left text-[10px] font-medium text-black/65 tracking-wider uppercase">
                                        FULL NAME
                                    </label>
                                    <div className="relative">
                                        <span className="absolute inset-y-0 left-0 flex items-center pr-3 pointer-events-none text-black/65">
                                            <User size={16} />
                                        </span>
                                        <input
                                            id="auth-name"
                                            autoComplete="name"
                                            type="text"
                                            required={!isLoginTab}
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            placeholder="Sarah Jenkins"
                                            className="w-full pl-7 pb-2 pt-1 text-sm bg-transparent border-b border-outline-variant/60 focus:border-secondary focus:outline-none transition-colors"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Email Field */}
                            <div className="space-y-1">
                                <label htmlFor="auth-email" className="block text-left text-[10px] font-medium text-black/65 tracking-wider uppercase">
                                    EMAIL ADDRESS
                                </label>
                                <div className="relative">
                                    <span className="absolute inset-y-0 left-0 flex items-center pr-3 pointer-events-none text-black/65">
                                        <Mail size={16} />
                                    </span>
                                    <input
                                        id="auth-email"
                                        data-autofocus
                                        autoComplete="email"
                                        type="email"
                                        required
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="you@example.com"
                                        className="w-full pl-7 pb-2 pt-1 text-sm bg-transparent border-b border-outline-variant/60 focus:border-secondary focus:outline-none transition-colors"
                                    />
                                </div>
                            </div>

                            {/* Phone Field (Register Only) */}
                            {!isLoginTab && (
                                <div className="space-y-1">
                                    <label htmlFor="auth-phone" className="block text-left text-[10px] font-medium text-black/65 tracking-wider uppercase">
                                        PHONE NUMBER (OPTIONAL)
                                    </label>
                                    <div className="relative">
                                        <span className="absolute inset-y-0 left-0 flex items-center pr-3 pointer-events-none text-black/65">
                                            <Phone size={16} />
                                        </span>
                                        <input
                                            id="auth-phone"
                                            autoComplete="tel"
                                            type="tel"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            placeholder="+1 (555) 000-0000"
                                            className="w-full pl-7 pb-2 pt-1 text-sm bg-transparent border-b border-outline-variant/60 focus:border-secondary focus:outline-none transition-colors"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Password Field */}
                            <div className="space-y-1">
                                <label htmlFor="auth-password" className="block text-left text-[10px] font-medium text-black/65 tracking-wider uppercase">
                                    PASSWORD
                                </label>
                                <div className="relative">
                                    <span className="absolute inset-y-0 left-0 flex items-center pr-3 pointer-events-none text-black/65">
                                        <Lock size={16} />
                                    </span>
                                    <input
                                        id="auth-password"
                                        type="password"
                                        required
                                        minLength={isLoginTab ? 6 : 8}
                                        autoComplete={isLoginTab ? "current-password" : "new-password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••"
                                        className="w-full pl-7 pb-2 pt-1 text-sm bg-transparent border-b border-outline-variant/60 focus:border-secondary focus:outline-none transition-colors"
                                    />
                                </div>
                            </div>

                            {/* Owner Checkbox (Register Only) */}
                            {!isLoginTab && (
                                <div className="flex items-center gap-2.5 pt-2">
                                    <input
                                        type="checkbox"
                                        id="isOwner"
                                        checked={isOwner}
                                        onChange={(e) => setIsOwner(e.target.checked)}
                                        className="h-4 w-4 accent-secondary rounded border-outline-variant/60 cursor-pointer"
                                    />
                                    <label htmlFor="isOwner" className="text-xs text-black/65 select-none cursor-pointer">
                                        I am a Restaurant Owner / Manager
                                    </label>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Submit Buttons */}
                    <div className="mt-8">
                        <button
                            type="submit"
                            disabled={formLoading}
                            className="w-full bg-primary hover:bg-secondary text-white py-3.5 px-4 text-xs font-medium tracking-widest uppercase focus:outline-none transition-colors disabled:opacity-75 cursor-pointer"
                        >
                            {formLoading ? "PROCESSING..." : isLoginTab ? "LOGIN" : "CREATE ACCOUNT"}
                        </button>

                        <p className="text-center text-[11px] text-black/65 mt-4 leading-relaxed">
                            By signing in, you agree to our{" "}
                            <Link to="/terms" onClick={handleClose} className="underline hover:text-primary">
                                Terms of Service
                            </Link>
                            .
                        </p>

                        {demoEnabled && (
                            <div className="mt-6 pt-5 border-t border-outline-variant/30">
                                <p className="text-center text-xs text-black/65 mb-3">Or look around with sample data</p>
                                <DemoButtons compact onSignedIn={handleClose} />
                            </div>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
}
