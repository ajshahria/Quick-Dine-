import { usePageTitle } from "../lib/pageTitle.ts";
import PageShell from "../components/PageShell.tsx";
import { infoPages, type InfoPageKey } from "../assets/infoPages.ts";

export default function InfoPage({ page }: { page: InfoPageKey }) {
    const { title, intro, sections } = infoPages[page];
    usePageTitle(title);

    return (
        <PageShell>
            <h1 className="font-display text-3xl md:text-4xl text-primary mb-4">{title}</h1>
            <p className="text-base text-black/65 leading-relaxed mb-12">{intro}</p>
            <div className="space-y-10">
                {sections.map((section) => (
                    <section key={section.heading}>
                        <h2 className="font-display text-xl text-primary mb-3">{section.heading}</h2>
                        <p className="text-sm text-black/65 leading-relaxed">{section.body}</p>
                    </section>
                ))}
            </div>
        </PageShell>
    );
}
