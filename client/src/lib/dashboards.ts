import type { Role } from "../context/AppContext.tsx";

const DASHBOARDS: Record<Role, string> = { user: "/dashboard", owner: "/owner/dashboard", admin: "/admin/dashboard" };

export const dashboardPath = (role: Role) => DASHBOARDS[role];

/** Where to go after signing in, or null to stay, so nobody loses a booking they were making. */
export function pathAfterSignIn(role: Role, current: string) {
    if (current.endsWith("/dashboard") || (current === "/" && role !== "user")) return dashboardPath(role);
    return null;
}
