import { useAppContext } from "../../context/AppContext.tsx";
import DemoButtons from "../DemoButtons.tsx";

export default function DemoSection() {
    const { demoEnabled, user } = useAppContext();
    if (!demoEnabled || user) return null;

    return (
        <section aria-labelledby="demo-heading" className="pt-20 max-w-7xl mx-auto px-6 md:px-10">
            <h2 id="demo-heading" className="font-display text-2xl md:text-3xl font-semibold text-primary mb-2">Look around without an account</h2>
            <p className="text-sm text-black/65 mb-8">Pick a role to open QuickDine with sample data.</p>
            <DemoButtons />
        </section>
    );
}
