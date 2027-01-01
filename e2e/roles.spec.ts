import { expect, test } from "@playwright/test";

const roles = [
    { label: "diner", path: "/dashboard", heading: /Welcome back/ },
    { label: "owner", path: "/owner/dashboard", heading: /./ },
    { label: "admin", path: "/admin/dashboard", heading: "Admin Console" },
];

for (const { label, path, heading } of roles) {
    test(`the ${label} demo opens in one click and can be left`, async ({ page }) => {
        await page.goto("/");
        await page.getByRole("region", { name: "Look around without an account" }).getByRole("button", { name: new RegExp(`Try as ${label}`, "i") }).click();
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        await expect(page.getByRole("main").getByRole("heading", { name: heading }).first()).toBeVisible();
        await page.getByRole("button", { name: "Leave or switch role" }).click();
        await expect(page.getByRole("button", { name: new RegExp(`Try as ${label}`, "i") })).toBeVisible();
    });
}

test("a diner cannot open the owner or admin pages", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Try as diner/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    for (const path of ["/owner/dashboard", "/admin/dashboard"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { name: "Access Denied" })).toBeVisible();
    }
});

for (const { label, path } of roles) {
    test(`a ${label} who signs in with a password lands on their own dashboard`, async ({ page }) => {
        await page.goto("/admin/dashboard");
        await page.getByRole("button", { name: "AUTHENTICATE" }).click();
        await page.getByLabel("EMAIL ADDRESS").fill(`${label}@example.test`);
        await page.getByLabel("PASSWORD", { exact: true }).fill("DemoPassword123!");
        await page.getByRole("button", { name: "LOGIN", exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`:4173${path}$`));
        // The admin page keeps the same address, so wait for the sign-in itself to finish.
        await expect(page.getByRole("heading", { name: "Login to continue" })).toHaveCount(0);
        await expect(page.getByRole("main").getByRole("heading").first()).toBeVisible();
        await expect(page.getByRole("heading", { name: "Access Denied" })).toHaveCount(0);
        // The session must survive a reload, not just the first render.
        await page.reload();
        await expect(page.getByRole("main").getByRole("heading").first()).toBeVisible();
        await expect(page.getByRole("heading", { name: "Login to continue" })).toHaveCount(0);
    });
}
