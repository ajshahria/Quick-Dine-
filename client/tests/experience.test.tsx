import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import App from "../src/App";
import ErrorBoundary from "../src/components/ErrorBoundary";
import RestaurantCard from "../src/components/RestaurantCard";
import RestaurantImage from "../src/components/RestaurantImage";
import ServerWakeNotice from "../src/components/ServerWakeNotice";
import RestaurantInfo from "../src/components/restaurant/RestaurantInfo";
import AddToCalendar from "../src/components/booking/AddToCalendar";
import { AppContextProvider } from "../src/context/AppContext";
import api from "../src/lib/api";
import { bookingToIcs } from "../src/lib/calendar";
import { formatDiningDate, nextDiningSlots } from "../src/lib/diningDate";
import { imageSrcSet } from "../src/lib/images";
import { readSavedList, saveList } from "../src/lib/savedList";
import { trackServerWake } from "../src/lib/serverWake";

api.defaults.baseURL = "http://localhost/api";
api.defaults.adapter = "fetch";
const API = "http://localhost/api";
const restaurant = { _id: "r1", slug: "test-table", name: "Test Table", cuisine: "Italian", location: "Sylhet", address: "Road 1", image: "/restaurant_1.png", availableSlots: ["18:00", "20:00"], totalSeats: 8, rating: 0, reviewCount: 0, priceRange: "$$" };

const server = setupServer(
    http.get(`${API}/auth/me`, () => HttpResponse.json({ message: "Sign in" }, { status: 401 })),
    http.get(`${API}/auth/csrf`, () => HttpResponse.json({ csrfToken: "test-csrf" })),
    http.get(`${API}/auth/demo`, () => HttpResponse.json({ enabled: true })),
    http.get(`${API}/restaurants/featured`, () => HttpResponse.json([restaurant])),
);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => { server.resetHandlers(); vi.useRealTimers(); vi.restoreAllMocks(); });
afterAll(() => server.close());

const openApp = (path = "/") => render(<MemoryRouter initialEntries={[path]}><AppContextProvider><App /></AppContextProvider></MemoryRouter>);

describe("dining dates", () => {
    it("uses the Dhaka day and time, not the visitor's or UTC", () => {
        // 20:30 UTC on 1 January is 02:30 on 2 January in Dhaka.
        expect(nextDiningSlots(["18:00", "02:00"], new Date("2027-01-01T20:30:00Z"))).toEqual({ date: "2027-01-02", isToday: true, slots: ["18:00"] });
    });
    it("moves to tomorrow after the last time of the day, across a year end", () => {
        expect(nextDiningSlots(["20:00", "18:00"], new Date("2026-12-31T16:00:00Z"))).toEqual({ date: "2027-01-01", isToday: false, slots: ["18:00", "20:00"] });
    });
    it("has no times when none are configured", () => {
        expect(nextDiningSlots([]).slots).toEqual([]);
    });
    it("shows the stored calendar day in every time zone and tolerates a missing date", () => {
        expect(formatDiningDate("2026-10-20")).toBe("Oct 20, 2026");
        expect(formatDiningDate("2026-10-20T00:00:00.000Z")).toBe("Oct 20, 2026");
        expect(formatDiningDate("")).toBe("");
    });
});

describe("restaurant card times", () => {
    const card = (props: Partial<Parameters<typeof RestaurantCard>[0]> = {}) => render(<MemoryRouter><RestaurantCard restaurant={restaurant} {...props} /></MemoryRouter>);
    it("sends unchecked times to the restaurant page, where availability is checked", () => {
        vi.useFakeTimers({ now: new Date("2027-01-01T13:00:00Z"), toFake: ["Date"] });
        card();
        expect(screen.queryByRole("link", { name: "18:00 at Test Table" })).toBeNull();
        expect(screen.getByRole("link", { name: "20:00 at Test Table" })).toHaveAttribute("href", "/restaurant/test-table?slot=20%3A00&date=2027-01-01&guests=2");
    });
    it("sends times the API has checked straight to booking", () => {
        card({ restaurant: { ...restaurant, availableTimes: ["18:00"] }, date: "2027-02-03", guests: "4" });
        expect(screen.getByRole("link", { name: "18:00 at Test Table" })).toHaveAttribute("href", "/booking/test-table?slot=18%3A00&date=2027-02-03&guests=4");
        expect(screen.queryByRole("link", { name: "20:00 at Test Table" })).toBeNull();
    });
});

it("restaurant page shows the restaurant's own dining times", () => {
    const view = render(<RestaurantInfo restaurant={{ ...restaurant, availableSlots: ["21:00", "11:30"] }} />);
    expect(screen.getByText("11:30 to 21:00")).toBeInTheDocument();
    view.rerender(<RestaurantInfo restaurant={{ ...restaurant, availableSlots: [] }} />);
    expect(screen.getByText("Not set")).toBeInTheDocument();
});

describe("images", () => {
    it("offers smaller files for known and Cloudinary images only", () => {
        expect(imageSrcSet("/restaurant_2.jpg")).toContain("/img/restaurant_2-480.webp 480w");
        expect(imageSrcSet("/images/restaurants/cupstory-interior.png")).toContain("/img/cupstory-interior-960.webp 960w");
        expect(imageSrcSet("https://res.cloudinary.com/demo/image/upload/v1/a.jpg")).toContain("https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_480/v1/a.jpg 480w");
        expect(imageSrcSet("https://example.test/a.jpg")).toBeUndefined();
        expect(imageSrcSet(undefined)).toBeUndefined();
    });
    it("falls back when an image cannot load", () => {
        render(<RestaurantImage src="https://example.test/gone.jpg" alt="Dining room" sizes="100vw" />);
        const image = screen.getByAltText("Dining room");
        act(() => { image.dispatchEvent(new Event("error")); });
        expect(image).toHaveAttribute("src", "/img/default-480.webp");
    });
});

describe("calendar file", () => {
    const booking = { bookingId: "GR-1", date: "2027-01-02", time: "18:00", guests: 2 };
    it("converts Dhaka time to UTC, uses the meal length and escapes text", () => {
        const ics = bookingToIcs(booking, { name: "Salt, Smoke; Sea", address: "Road 1\nSylhet", diningMinutes: 120 }, new Date("2026-12-31T00:00:00Z"));
        expect(ics).toContain("DTSTART:20270102T120000Z\r\n");
        expect(ics).toContain("DTEND:20270102T140000Z\r\n");
        expect(ics).toContain("SUMMARY:Table at Salt\\, Smoke\\; Sea");
        expect(ics).toContain("LOCATION:Road 1\\nSylhet");
    });
    it("folds long lines at 75 bytes without losing characters", () => {
        const name = "রেস্তোরাঁ ".repeat(12).trim();
        const ics = bookingToIcs(booking, { name });
        expect(Math.max(...ics.split("\r\n").map((line) => new TextEncoder().encode(line).length))).toBeLessThanOrEqual(75);
        expect(ics.replace(/\r\n /g, "")).toContain(`Table at ${name}`);
        expect(ics).not.toContain("LOCATION");
    });
    it("downloads from the confirmation screen", async () => {
        URL.createObjectURL = vi.fn(() => "blob:booking");
        URL.revokeObjectURL = vi.fn();
        const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
        render(<AddToCalendar booking={booking} restaurant={restaurant} />);
        await userEvent.click(screen.getByRole("button", { name: "Add to calendar" }));
        expect(click).toHaveBeenCalledOnce();
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:booking");
    });
});

describe("saved restaurant list", () => {
    it("returns recent lists and ignores old or damaged ones", () => {
        saveList([restaurant], 1000);
        expect(readSavedList(2000)).toEqual([restaurant]);
        expect(readSavedList(1000 + 25 * 60 * 60 * 1000)).toBeNull();
        localStorage.setItem("quickdine:featured", "{broken");
        expect(readSavedList()).toBeNull();
    });
    it("shows saved restaurants on the home page before the API answers", async () => {
        saveList([{ ...restaurant, name: "Saved Table" }]);
        server.use(http.get(`${API}/restaurants/featured`, () => new Promise<never>(() => {})));
        openApp();
        expect(screen.getByRole("heading", { name: "Saved Table" })).toBeInTheDocument();
    });
    it("never saves demo restaurants, and drops the saved list when a demo starts", async () => {
        saveList([restaurant]);
        server.use(
            http.get(`${API}/restaurants/featured`, () => HttpResponse.json([{ ...restaurant, name: "Demo Only", isDemo: true }])),
            http.post(`${API}/auth/demo`, () => HttpResponse.json({ _id: "d1", name: "Demo", email: "d@example.test", role: "user", isDemo: true })),
            http.get(`${API}/bookings/my`, () => HttpResponse.json([])),
            http.get(`${API}/waitlist/my`, () => HttpResponse.json([])),
        );
        openApp();
        await screen.findByRole("heading", { name: "Demo Only" });
        expect(readSavedList()).toEqual([restaurant]);
        await userEvent.click(await screen.findByRole("button", { name: /Try as diner/i }));
        await screen.findByRole("complementary", { name: "Demo mode" });
        expect(readSavedList()).toBeNull();
    });
    it("keeps working when storage is blocked", () => {
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
        expect(() => saveList([restaurant])).not.toThrow();
    });
});

describe("waking server", () => {
    const refuse = (config: InternalAxiosRequestConfig, status: number) => new AxiosError("refused", "ERR", config, null, { status, statusText: "", data: {}, headers: {}, config });
    const client = (adapter: (config: InternalAxiosRequestConfig) => Promise<unknown>) => {
        const instance = axios.create({ adapter: adapter as never });
        trackServerWake(instance);
        return instance;
    };
    const notice = /server is waking up/;

    it("tells the visitor when a request is slow, then clears the message", async () => {
        vi.useFakeTimers();
        const slow = client((config) => new Promise((resolve) => setTimeout(() => resolve({ data: "ok", status: 200, headers: {}, config }), 9000)));
        render(<ServerWakeNotice />);
        const request = slow.get("/x");
        await act(() => vi.advanceTimersByTimeAsync(3000));
        expect(screen.queryByText(notice)).toBeNull();
        await act(() => vi.advanceTimersByTimeAsync(2000));
        expect(screen.getByText(notice)).toBeInTheDocument();
        await act(() => vi.advanceTimersByTimeAsync(5000));
        expect((await request).data).toBe("ok");
        expect(screen.queryByText(notice)).toBeNull();
    });
    it("repeats refused reads until the server is up", async () => {
        vi.useFakeTimers();
        let calls = 0;
        const flaky = client(async (config) => { if (++calls < 3) throw refuse(config, 503); return { data: "ok", status: 200, headers: {}, config }; });
        render(<ServerWakeNotice />);
        const request = flaky.get("/x");
        await act(() => vi.advanceTimersByTimeAsync(1000));
        expect(screen.getByText(notice)).toBeInTheDocument();
        await act(() => vi.advanceTimersByTimeAsync(7000));
        expect((await request).data).toBe("ok");
        expect(calls).toBe(3);
        expect(screen.queryByText(notice)).toBeNull();
    });
    it("gives up after four repeats, and never repeats a change or a normal error", async () => {
        vi.useFakeTimers();
        let calls = 0;
        const down = client(async (config) => { calls += 1; throw refuse(config, config.url === "/bug" ? 500 : 503); });
        const read = down.get("/x").catch((error) => error.response.status);
        await vi.advanceTimersByTimeAsync(60_000);
        expect(await read).toBe(503);
        expect(calls).toBe(5);
        await expect(down.post("/x")).rejects.toThrow();
        await expect(down.get("/bug")).rejects.toThrow();
        expect(calls).toBe(7);
    });
});

describe("site pages", () => {
    it("shows a not-found page with a way back", async () => {
        openApp("/no-such-page");
        expect(await screen.findByRole("heading", { name: "This table doesn't exist" })).toBeInTheDocument();
        await waitFor(() => expect(document.title).toBe("Page not found | QuickDine"));
        expect(screen.getByRole("link", { name: "Browse restaurants" })).toHaveAttribute("href", "/search");
    });
    it.each([["About Us", "About QuickDine"], ["Partner with Us", "Partner with us"], ["Careers", "Careers"], ["Terms of Service", "Terms of service"], ["Privacy Policy", "Privacy policy"], ["Cookies", "Cookies"]])("footer link %s opens its page", async (link, heading) => {
        openApp();
        await userEvent.click(screen.getByRole("link", { name: link }));
        expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
        await waitFor(() => expect(document.title).toBe(`${heading} | QuickDine`));
    });
    it("copies the link when the browser has no share sheet", async () => {
        const user = userEvent.setup();
        openApp();
        await user.click(screen.getByRole("button", { name: "Share QuickDine" }));
        expect(await screen.findByText("Link copied")).toBeInTheDocument();
        expect(await navigator.clipboard.readText()).toBe(window.location.origin);
    });
    it("replaces a crashed page with a message instead of a blank screen", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const Broken = () => { throw new Error("boom"); };
        render(<ErrorBoundary><Broken /></ErrorBoundary>);
        expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    });
    it("skip link moves focus to the main content", async () => {
        openApp();
        await userEvent.click(screen.getByRole("button", { name: "Skip to content" }));
        expect(screen.getByRole("main")).toHaveFocus();
    });
});

describe("sign-in dialog and menus", () => {
    it("traps focus, closes on Escape and returns focus", async () => {
        openApp();
        const opener = screen.getByRole("button", { name: "Sign In" });
        await userEvent.click(opener);
        const dialog = screen.getByRole("dialog", { name: "Welcome to QuickDine" });
        expect(screen.getByLabelText("EMAIL ADDRESS")).toHaveFocus();
        for (let i = 0; i < 12; i++) {
            await userEvent.tab();
            expect(dialog).toContainElement(document.activeElement as HTMLElement);
        }
        await userEvent.tab({ shift: true });
        expect(dialog).toContainElement(document.activeElement as HTMLElement);
        await userEvent.keyboard("{Escape}");
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(opener).toHaveFocus();
    });
    it("mobile menu announces its state and closes on Escape", async () => {
        openApp();
        await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
        expect(screen.getByRole("button", { name: "Close menu" })).toHaveAttribute("aria-expanded", "true");
        await userEvent.keyboard("{Escape}");
        expect(screen.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
    });
});

describe("demo mode", () => {
    const demoUser = (role: string) => ({ _id: "d1", name: "Demo Person", email: "demo@example.test", role, isDemo: true });
    it.each([["diner", "user", "Upcoming Bookings"], ["owner", "owner", "Setup Restaurant Profile"], ["admin", "admin", "Admin Console"]])("opens the %s demo in one click", async (label, role, heading) => {
        let body: unknown;
        server.use(
            http.post(`${API}/auth/demo`, async ({ request }) => {
                body = await request.json();
                return request.headers.get("x-csrf-token") === "test-csrf" ? HttpResponse.json(demoUser(role)) : new HttpResponse(null, { status: 403 });
            }),
            http.get(`${API}/bookings/my`, () => HttpResponse.json([])),
            http.get(`${API}/waitlist/my`, () => HttpResponse.json([])),
            http.get(`${API}/owner/restaurant`, () => HttpResponse.json(null)),
            http.get(`${API}/admin/restaurants`, () => HttpResponse.json([])),
            http.get(`${API}/admin/stats`, () => HttpResponse.json({ latestBookings: [] })),
        );
        openApp();
        await userEvent.click(await screen.findByRole("button", { name: new RegExp(`Try as ${label}`, "i") }));
        expect(await screen.findByText(heading, {}, { timeout: 5000 })).toBeInTheDocument();
        expect(body).toEqual({ role });
        expect(screen.getByRole("complementary", { name: "Demo mode" })).toHaveTextContent(`You're trying the ${label} demo`);
    });
    it("leaving the demo signs out and returns home", async () => {
        server.use(
            http.get(`${API}/auth/me`, () => HttpResponse.json(demoUser("user"))),
            http.post(`${API}/auth/logout`, () => new HttpResponse(null, { status: 204 })),
        );
        openApp("/about");
        await userEvent.click(await screen.findByRole("button", { name: "Leave or switch role" }));
        expect(await screen.findByRole("button", { name: /Try as diner/i })).toBeInTheDocument();
        expect(screen.queryByRole("complementary", { name: "Demo mode" })).toBeNull();
    });
    it("stays on the page with a message when the demo cannot start", async () => {
        server.use(http.post(`${API}/auth/demo`, () => HttpResponse.json({ message: "Demo is busy" }, { status: 503 })));
        openApp();
        await userEvent.click(await screen.findByRole("button", { name: /Try as owner/i }));
        expect(await screen.findByText("Demo is busy")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Try as owner/i })).toBeEnabled();
    });
    it("is hidden when the API has no demo mode", async () => {
        server.use(http.get(`${API}/auth/demo`, () => HttpResponse.json({ message: "Endpoint not found" }, { status: 404 })));
        openApp();
        await screen.findByRole("heading", { name: "Test Table" });
        expect(screen.queryByRole("group", { name: "Try the demo" })).toBeNull();
    });
});
