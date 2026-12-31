import { Link } from "react-router-dom";
import { CodeXml, Flag, Share2 } from "lucide-react";
import toast from "react-hot-toast";
import { bottomLinks, footerSections, ISSUES_URL, SOURCE_URL } from "../assets/assets";

export default function Footer() {
    const share = async () => {
        try {
            if (navigator.share) await navigator.share({ title: "QuickDine", url: window.location.origin });
            else {
                await navigator.clipboard.writeText(window.location.origin);
                toast.success("Link copied");
            }
        } catch (error) {
            // Closing the share sheet is not a failure.
            if ((error as Error).name !== "AbortError") toast.error("The link could not be shared.");
        }
    };

    return (
        <footer className="w-full bg-surface-container-low border-t border-outline-variant/20 pt-20 pb-12">
            <div className="max-w-7xl mx-auto px-6 md:px-10 grid grid-cols-1 md:grid-cols-4 gap-10">
                {/* Brand */}
                <div className="md:col-span-1">
                    <Link to="/" className="text-primary block mb-2">
                        <img src="/logo.svg" alt="QuickDine home" width={179} height={40} className="h-10 w-auto mt-1.5" />
                    </Link>

                    <p className="text-black/65 text-sm leading-relaxed pr-4">
                        Connecting discerning palates with the world's most exceptional culinary experiences.
                    </p>
                </div>

                {/* Dynamic Sections */}
                {footerSections.map((section) => (
                    <div key={section.title} className="flex flex-col gap-4">
                        <h2 className="text-xs font-medium tracking-widest text-primary uppercase">{section.title}</h2>

                        {section.links.map((link) => (
                            <Link
                                key={link.label}
                                to={link.path}
                                className="text-sm text-black/65 hover:text-secondary transition-colors"
                            >
                                {link.label}
                            </Link>
                        ))}
                    </div>
                ))}

                {/* Contact */}
                <div className="flex flex-col gap-4">
                    <h2 className="text-xs font-medium tracking-widest text-primary uppercase">CONTACT</h2>

                    <a href={ISSUES_URL} target="_blank" rel="noreferrer" className="text-sm text-black/65 hover:text-secondary transition-colors">
                        Ask on GitHub
                    </a>

                    <div className="flex gap-4 mt-2">
                        <a href={SOURCE_URL} target="_blank" rel="noreferrer" aria-label="Source code on GitHub" className="text-black/65 hover:text-secondary transition-colors">
                            <CodeXml size={18} aria-hidden="true" />
                        </a>
                        <button type="button" onClick={share} aria-label="Share QuickDine" className="text-black/65 hover:text-secondary transition-colors cursor-pointer">
                            <Share2 size={18} aria-hidden="true" />
                        </button>
                        <a href={`${ISSUES_URL}/new`} target="_blank" rel="noreferrer" aria-label="Report a problem" className="text-black/65 hover:text-secondary transition-colors">
                            <Flag size={18} aria-hidden="true" />
                        </a>
                    </div>
                </div>
            </div>

            {/* Bottom Bar */}
            <div className="max-w-7xl mx-auto px-6 md:px-10 mt-16 pt-8 border-t border-outline-variant/10 flex flex-col md:flex-row justify-between items-center gap-4">
                <p className="text-xs text-black/65">© 2026 QuickDine. All rights reserved.</p>

                <div className="flex gap-6">
                    {bottomLinks.map((link) => (
                        <Link key={link.label} to={link.path} className="text-xs text-black/65 hover:text-secondary">
                            {link.label}
                        </Link>
                    ))}
                </div>
            </div>
        </footer>
    );
}
