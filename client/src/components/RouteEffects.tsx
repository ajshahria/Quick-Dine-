import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { formatTitle } from "../lib/pageTitle.ts";

const TITLES: Record<string, string | undefined> = {
    "/": undefined,
    "/search": "Restaurants",
    "/dashboard": "My bookings",
    "/owner/dashboard": "Owner dashboard",
    "/admin/dashboard": "Admin console",
    "/confirm-email": "Confirm your email",
    "/reset-password": "Choose a new password",
};

/** Titles each page and starts it at the top. Pages with their own title set it when they load. */
export default function RouteEffects() {
    const { pathname } = useLocation();
    const navigationType = useNavigationType();

    useEffect(() => {
        if (pathname in TITLES) document.title = formatTitle(TITLES[pathname]);
        else if (pathname.startsWith("/booking/")) document.title = formatTitle("Confirm your booking");
    }, [pathname]);

    useEffect(() => {
        // Back and forward keep the browser's own scroll position.
        if (navigationType !== "POP") window.scrollTo(0, 0);
    }, [pathname, navigationType]);

    return null;
}
