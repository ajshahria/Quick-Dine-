import { expect, test } from "@playwright/test";
import { diningDay, emailedLink, signUp } from "./helpers";

test("a visitor finds a restaurant, signs up, books, saves the date and cancels", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Find a table" }).click();
    await expect(page).toHaveURL(/\/search/);
    await page.getByRole("link", { name: "Demo Table", exact: true }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Demo Table" })).toBeVisible();
    await expect(page).toHaveTitle("Demo Table | QuickDine");

    await page.getByLabel("Dining date").fill(diningDay(3));
    await page.getByRole("button", { name: /^18:00/ }).click();
    await page.getByRole("button", { name: "LOGIN TO RESERVE" }).click();

    const dialog = page.getByRole("dialog");
    const email = `nadia${Date.now()}@gmail.com`;
    await dialog.getByRole("button", { name: "SIGN UP" }).click();
    await dialog.getByLabel("FULL NAME").fill("Nadia Rahman");
    await dialog.getByLabel("EMAIL ADDRESS").fill(email);
    await dialog.getByLabel("PHONE NUMBER (OPTIONAL)").fill("01712345678");
    await dialog.getByLabel("PASSWORD", { exact: true }).fill("BrowserTest123!");
    await dialog.getByRole("button", { name: "CREATE ACCOUNT" }).click();
    await expect(dialog.getByRole("heading", { name: "Check your inbox" })).toBeVisible();

    await page.goto(await emailedLink(page, email));
    await page.getByRole("button", { name: "Confirm my email" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto("/restaurant/demo-table");
    await page.getByLabel("Dining date").fill(diningDay(3));
    await page.getByRole("button", { name: /^18:00/ }).click();
    await page.getByRole("button", { name: "RESERVE NOW" }).click();
    await expect(page.getByLabel("FULL NAME")).toHaveValue("Nadia Rahman");
    await page.getByRole("button", { name: "BOOK TABLE" }).click();
    await expect(page.getByRole("heading", { name: "Reservation Confirmed" })).toBeVisible();

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Add to calendar" }).click();
    expect((await download).suggestedFilename()).toMatch(/^quickdine-GR-[0-9A-F]{8}\.ics$/);

    await page.getByRole("link", { name: "MY BOOKINGS" }).click();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByRole("button", { name: "Confirm cancellation" }).click();
    await expect(page.getByText("No upcoming reservations scheduled.")).toBeVisible();
});

test("a diner who forgot their password sets a new one from the emailed link", async ({ page, browser }) => {
    const { email, password } = await signUp(page);
    const signUpLink = await emailedLink(page, email);
    const other = await (await browser.newContext()).newPage();
    await other.goto("/dashboard");
    await other.getByRole("button", { name: "AUTHENTICATE" }).click();
    const dialog = other.getByRole("dialog");
    await dialog.getByRole("button", { name: "Forgot password?" }).click();
    await dialog.getByLabel("EMAIL ADDRESS").fill(email);
    await dialog.getByRole("button", { name: "Send reset link" }).click();
    await expect(dialog.getByText("If an account uses")).toBeVisible();
    await expect.poll(() => emailedLink(other, email)).not.toBe(signUpLink);

    await other.goto(await emailedLink(other, email));
    await other.getByLabel("NEW PASSWORD", { exact: true }).fill("Changed456!");
    await other.getByLabel("REPEAT NEW PASSWORD", { exact: true }).fill("Changed456!");
    await other.getByRole("button", { name: "Save new password" }).click();
    await expect(other).toHaveURL(/\/dashboard$/);
    await expect(other.getByText(/Welcome back/)).toBeVisible();

    // The first device is signed out and the old password no longer works.
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "AUTHENTICATE" }).click();
    await page.getByLabel("EMAIL ADDRESS").fill(email);
    await page.getByLabel("PASSWORD", { exact: true }).fill(password);
    await page.getByRole("button", { name: "LOGIN", exact: true }).click();
    await expect(page.getByText("Invalid email or password")).toBeVisible();
    await other.context().close();
});

test("two people race for the last table and exactly one gets it", async ({ browser }) => {
    const date = diningDay(5);
    const people = await Promise.all([1, 2].map(async () => {
        const page = await (await browser.newContext()).newPage();
        await signUp(page);
        // The party fills the restaurant, so only one of the two bookings can fit.
        await page.goto(`/booking/demo-table?date=${date}&slot=19:00&guests=8`);
        await expect(page.getByLabel("PHONE NUMBER")).toHaveValue("01712345678");
        return page;
    }));

    const answers = await Promise.all(people.map(async (page) => {
        const response = page.waitForResponse((r) => r.url().endsWith("/api/bookings") && r.request().method() === "POST");
        await page.getByRole("button", { name: "BOOK TABLE" }).click();
        return (await response).status();
    }));

    expect([...answers].sort()).toEqual([201, 409]);
    const winner = people[answers.indexOf(201)];
    const other = people[answers.indexOf(409)];
    await expect(winner.getByRole("heading", { name: "Reservation Confirmed" })).toBeVisible();
    await expect(other.getByRole("button", { name: "BOOK TABLE" })).toBeEnabled();
    await expect(other.getByRole("heading", { name: "Reservation Confirmed" })).toHaveCount(0);

    await other.goto("/restaurant/demo-table");
    await other.getByLabel("Dining date").fill(date);
    await expect(other.getByRole("button", { name: /^19:00/ })).toBeDisabled();
    await Promise.all(people.map((page) => page.context().close()));
});
