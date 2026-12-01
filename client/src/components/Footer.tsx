import { Link } from "react-router-dom";
import { footerLinks } from "../assets/assets";

export default function Footer() {
    return (
        <footer className="w-full bg-surface-container-low border-t border-outline-variant/20 pt-14 pb-8">
            <div className="max-w-7xl mx-auto px-6 md:px-10 flex flex-col md:flex-row md:items-start md:justify-between gap-10">
                {/* Brand */}
                <div className="max-w-xs">
                    <Link to="/" className="text-primary block mb-3">
                        <img src="/logo.svg" alt="QuickDine home" className="h-10" />
                    </Link>
                    <p className="text-black/55 text-sm leading-relaxed">
                        Discover restaurants and book a table in a few clicks.
                    </p>
                </div>

                <nav aria-label="Footer" className="flex flex-col gap-3 md:items-end">
                    <h4 className="text-xs font-medium tracking-widest text-primary uppercase">EXPLORE</h4>
                    <ul className="flex flex-wrap gap-x-6 gap-y-2 md:justify-end">
                        {footerLinks.map((link) => (
                            <li key={link.label}>
                                <Link to={link.path} className="text-sm text-black/55 hover:text-secondary transition-colors">
                                    {link.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>

            {/* Bottom Bar */}
            <div className="max-w-7xl mx-auto px-6 md:px-10 mt-10 pt-6 border-t border-outline-variant/10">
                <p className="text-xs text-black/55">© {new Date().getFullYear()} QuickDine. All rights reserved.</p>
            </div>
        </footer>
    );
}
