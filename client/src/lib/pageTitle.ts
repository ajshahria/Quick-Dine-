import { useEffect } from "react";

const SITE = "QuickDine";
export const formatTitle = (title?: string) => (title ? `${title} | ${SITE}` : `${SITE} | Restaurant Discovery & Table Booking`);

export function usePageTitle(title?: string) {
    useEffect(() => { document.title = formatTitle(title); }, [title]);
}
