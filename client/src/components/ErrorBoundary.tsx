import { Component, type ReactNode } from "react";

export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    render() {
        if (!this.state.failed) return this.props.children;
        return (
            <main role="alert" className="min-h-screen bg-surface flex flex-col items-center justify-center p-6 text-center">
                <h1 className="font-display text-3xl text-primary mb-3">Something went wrong</h1>
                <p className="text-sm text-black/65 mb-8 max-w-sm leading-relaxed">
                    This page stopped working. Reloading usually fixes it, and your confirmed bookings are safe.
                </p>
                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="bg-primary hover:bg-secondary text-white text-xs font-medium tracking-widest uppercase px-6 py-3 cursor-pointer transition-colors"
                    >
                        Reload
                    </button>
                    <a href="/" className="border border-outline-variant hover:border-primary text-primary text-xs font-medium tracking-widest uppercase px-6 py-3 transition-colors">
                        Go home
                    </a>
                </div>
            </main>
        );
    }
}
