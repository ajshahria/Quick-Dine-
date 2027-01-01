import { expect, type Page } from "@playwright/test";

let count = 0;

/** The link in the newest email the test server kept for this address. */
export async function emailedLink(page: Page, email: string): Promise<string> {
    let link: string | null = null;
    await expect.poll(async () => (link = (await (await page.request.get("/api/test-mail", { params: { to: email } })).json()).link)).not.toBeNull();
    return link!;
}

/** Creates an account through the API and signs this page's browser in. */
export async function signUp(page: Page, role: "user" | "owner" = "user") {
    const { csrfToken } = await (await page.request.get("/api/auth/csrf")).json();
    count += 1;
    const account = { name: `Guest ${count}`, email: `guest${Date.now()}n${count}@gmail.com`, password: "BrowserTest123!", phone: "01712345678", role };
    const response = await page.request.post("/api/auth/register", { headers: { "X-CSRF-Token": csrfToken }, data: account });
    expect(response.status(), await response.text()).toBe(202);
    const token = new URL(await emailedLink(page, account.email)).searchParams.get("token");
    const confirmed = await page.request.post("/api/auth/confirm-email", { headers: { "X-CSRF-Token": csrfToken }, data: { token } });
    expect(confirmed.status(), await confirmed.text()).toBe(201);
    return account;
}

/** A calendar day in Dhaka, counted from today, as YYYY-MM-DD. */
export function diningDay(daysAhead: number) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date(Date.now() + daysAhead * 86_400_000));
}
