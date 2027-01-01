import { expect, test } from "@playwright/test";
import { diningDay, signUp } from "./helpers";

test("search shows only restaurants that can seat the party at that time", async ({ page }) => {
    await page.goto(`/search?date=${diningDay(1)}&time=19:00&guests=8`);
    await expect(page.getByText(/with a table for 8/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Garden Plate", exact: true }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Last Table House", exact: true })).toHaveCount(0);
    await page.getByRole("link", { name: "19:00 at Garden Plate" }).click();
    await expect(page).toHaveURL(/\/booking\/garden-plate\?.*guests=8/);
});

test("the owner sees a booking arrive live, and the waitlist fills a cancelled table", async ({ browser }) => {
    const date = diningDay(1);
    const open = async () => (await browser.newContext()).newPage();
    const [owner, first, second] = await Promise.all([open(), open(), open()]);
    await owner.goto("/");
    await owner.getByRole("button", { name: "Sign In" }).click();
    await owner.getByLabel("EMAIL ADDRESS").fill("host@example.test");
    await owner.getByLabel("PASSWORD", { exact: true }).fill("DemoPassword123!");
    await owner.getByRole("button", { name: "LOGIN", exact: true }).click();
    await expect(owner.getByRole("dialog")).toBeHidden();
    await owner.goto("/owner/dashboard");
    await owner.getByRole("button", { name: "Floor Plan" }).click();
    await owner.getByLabel("Date").fill(date);
    await owner.getByLabel("Time").fill("19:00");
    await expect(owner.getByText("2 of 3 tables taken")).toBeVisible();

    await Promise.all([signUp(first), signUp(second)]);
    await first.goto(`/restaurant/last-table-house?date=${date}&slot=19:00&guests=2`);
    await expect(first.getByRole("button", { name: /^19:00/ })).toHaveAttribute("aria-pressed", "true");
    await first.getByRole("button", { name: "RESERVE NOW" }).click();
    await first.getByRole("button", { name: "BOOK TABLE" }).click();
    await expect(first.getByRole("heading", { name: "Reservation Confirmed" })).toBeVisible();
    // No reload on the owner's page: the change arrives by itself.
    await expect(owner.getByText("3 of 3 tables taken")).toBeVisible();

    await second.goto(`/restaurant/last-table-house?date=${date}&guests=2`);
    await second.getByLabel("Fully booked time you would like").selectOption("19:00");
    await second.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(second.getByText(/You are on the waitlist/)).toBeVisible();

    await first.goto("/dashboard");
    await first.getByRole("button", { name: "Cancel", exact: true }).click();
    await first.getByRole("button", { name: "Confirm cancellation" }).click();
    await expect(first.getByText("No upcoming reservations scheduled.")).toBeVisible();

    await second.goto("/dashboard");
    await second.getByRole("link", { name: "Book this table" }).click();
    await second.getByRole("button", { name: "BOOK TABLE" }).click();
    await expect(second.getByRole("heading", { name: "Reservation Confirmed" })).toBeVisible();

    await second.goto("/dashboard");
    await second.getByRole("button", { name: "Change", exact: true }).click();
    await second.getByLabel("New date").fill(diningDay(6));
    await second.getByLabel("New time").selectOption("21:00");
    await second.getByRole("button", { name: "Save changes" }).click();
    await expect(second.getByText("Reservation updated")).toBeVisible();
    await expect(owner.getByText("2 of 3 tables taken")).toBeVisible();
    await Promise.all([owner, first, second].map((page) => page.context().close()));
});
