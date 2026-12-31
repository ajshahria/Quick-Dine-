import { Link } from "react-router-dom";
import PageShell from "../components/PageShell.tsx";
import { usePageTitle } from "../lib/pageTitle.ts";

export default function NotFound() {
    usePageTitle("Page not found");

    return (
        <PageShell>
            <div className="text-center py-12">
                <p className="text-sm text-secondary tracking-[0.25em] mb-4">404</p>
                <h1 className="font-display text-3xl md:text-4xl text-primary mb-4">This table doesn't exist</h1>
                <p className="text-sm text-black/65 mb-10">The page may have moved, or the address may have a typo.</p>
                <Link to="/search" className="inline-block bg-primary hover:bg-secondary text-white text-xs font-medium tracking-widest uppercase px-8 py-4 transition-colors">
                    Browse restaurants
                </Link>
            </div>
        </PageShell>
    );
}
