import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { diningDay, signUp } from "./helpers";

async function expectAccessible(page: Page) {
    // Wait for entrance animations, which briefly lower contrast.
    await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 8).join(" | ")}`)).toEqual([]);
}

const publicPages = [
    { path: "/", ready: "Demo Table" },
    { path: "/search", ready: "Demo Table" },
    { path: "/restaurant/demo-table", ready: "Demo Table" },
    { path: "/about", ready: "About QuickDine" },
    { path: "/confirm-email", ready: "Confirm your email" },
    { path: "/reset-password", ready: "Choose a new password" },
    { path: "/missing", ready: "This table doesn't exist" },
];

for (const { path, ready } of publicPages) {
    test(`${path} has no serious accessibility problems and fits a phone`, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole("heading", { name: ready }).first()).toBeVisible();
        await expectAccessible(page);
        await page.setViewportSize({ width: 375, height: 812 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
}

test("the sign-in dialog and booking form are accessible", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectAccessible(page);
    await signUp(page);
    await page.goto(`/booking/demo-table?date=${diningDay(4)}&slot=18:00&guests=2`);
    await expect(page.getByRole("button", { name: "BOOK TABLE" })).toBeVisible();
    await expectAccessible(page);
});

for (const [label, path] of [["diner", "/dashboard"], ["owner", "/owner/dashboard"], ["admin", "/admin/dashboard"]]) {
    test(`the ${label} dashboard has no serious accessibility problems`, async ({ page }) => {
        await page.goto("/");
        await page.getByRole("button", { name: new RegExp(`Try as ${label}`, "i") }).click();
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        await expect(page.getByRole("status").filter({ hasText: /loading/i })).toHaveCount(0);
        await expectAccessible(page);
    });
}

test("the admin statistics table can be scrolled with a keyboard on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await page.getByRole("button", { name: /Try as admin/i }).click();
    await page.getByRole("button", { name: /Analytics & Stats/i }).click();
    await expect(page.getByRole("region", { name: "Recent bookings" })).toBeVisible();
    await expectAccessible(page);
});
