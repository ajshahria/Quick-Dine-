import { expect, type Page } from "@playwright/test";

let count = 0;

/** Creates an account through the API and signs this page's browser in. */
export async function signUp(page: Page, role: "user" | "owner" = "user") {
    const { csrfToken } = await (await page.request.get("/api/auth/csrf")).json();
    count += 1;
    const account = { name: `Guest ${count}`, email: `guest-${Date.now()}-${count}@example.test`, password: "BrowserTest123!", phone: "01712345678", role };
    const response = await page.request.post("/api/auth/register", { headers: { "X-CSRF-Token": csrfToken }, data: account });
    expect(response.status(), await response.text()).toBe(201);
    return account;
}

/** A calendar day in Dhaka, counted from today, as YYYY-MM-DD. */
export function diningDay(daysAhead: number) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date(Date.now() + daysAhead * 86_400_000));
}
