import { defineConfig, devices } from "@playwright/test";

// CI installs Chromium. Elsewhere set E2E_CHANNEL=msedge or chrome to use an installed browser.
const channel = process.env.E2E_CHANNEL;

export default defineConfig({
    testDir: "e2e",
    timeout: 60_000,
    expect: { timeout: 10_000 },
    // The tests share one database, and the last-table test needs to be the only one booking.
    workers: 1,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
    use: {
        baseURL: "http://localhost:4173",
        trace: "retain-on-failure",
        ...devices["Desktop Chrome"],
        channel,
    },
    webServer: [
        {
            command: "npm run build && node scripts/dev-test-server.mjs",
            cwd: "server",
            url: "http://localhost:4180/health/ready",
            timeout: 240_000,
            env: { DEMO_MODE: "true", PORT: "4180", FRONTEND_ORIGINS: "http://localhost:4173" },
        },
        {
            command: "npm run build && npm run preview -- --port 4173 --strictPort",
            cwd: "client",
            url: "http://localhost:4173",
            timeout: 120_000,
            env: { API_PORT: "4180" },
        },
    ],
});
