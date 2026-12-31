import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { Toaster } from "react-hot-toast";
import { AppContextProvider } from "../src/context/AppContext";
import FloorPlan from "../src/components/owner/FloorPlan";
import Dashboard from "../src/pages/Dashboard";
import OwnerDashboard from "../src/pages/owner/OwnerDashboard";
import RestaurantDetail from "../src/pages/RestaurantDetail";
import Search from "../src/pages/Search";
import { diningToday } from "../src/lib/diningDate";
import api from "../src/lib/api";

api.defaults.baseURL = "http://localhost/api";
api.defaults.adapter = "fetch";
const base = "http://localhost/api";
const day = (n: number) => { const d = new Date(`${diningToday()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const tables = [{ label:"T1", seats:2, x:20, y:30 }, { label:"T2", seats:4, x:50, y:30, group:"mid" }];
const restaurant = { _id:"r1", slug:"table-house", name:"Table House", cuisine:"Italian", location:"Sylhet", address:"Road 1", description:"x", chef:"c", availableSlots:["18:00", "19:00"], totalSeats:6, rating:0, reviewCount:0, priceRange:"$$", tags:[], tables, diningMinutes:90, status:"approved", image:"/restaurant_1.png" };
const booking = { _id:"b1", bookingId:"GR-1", date:`${day(3)}T00:00:00.000Z`, time:"18:00", guests:2, status:"confirmed", restaurant };
let user: Record<string, unknown> | null = null;
const server = setupServer(
  http.get(`${base}/auth/csrf`, () => HttpResponse.json({ csrfToken:"t" })),
  http.get(`${base}/auth/demo`, () => HttpResponse.json({ enabled:false })),
  http.get(`${base}/auth/me`, () => user ? HttpResponse.json(user) : HttpResponse.json({}, { status:401 })),
  http.get(`${base}/restaurants/featured`, () => HttpResponse.json([])),
  http.get(`${base}/restaurants/table-house`, () => HttpResponse.json(restaurant)),
  http.get(`${base}/restaurants/r1/reviews`, () => HttpResponse.json({ items:[], total:0, page:1 })),
  http.get(`${base}/restaurants/r1/availability`, () => HttpResponse.json([{ time:"18:00", availableSeats:0, isAvailable:false }, { time:"19:00", availableSeats:4, isAvailable:true }])),
  http.get(`${base}/bookings/my`, () => HttpResponse.json([booking])),
  http.get(`${base}/waitlist/my`, () => HttpResponse.json([])),
  http.get(`${base}/owner/restaurant`, () => HttpResponse.json(restaurant)),
  http.get(`${base}/owner/bookings`, () => HttpResponse.json([])),
);
beforeAll(() => server.listen({ onUnhandledRequest:"error" }));
afterAll(() => server.close());
afterEach(() => { server.resetHandlers(); user = null; vi.unstubAllGlobals(); });
const signIn = (role = "user") => { user = { _id:"u1", name:"Nadia Rahman", email:"n@example.test", role }; };
function Path() { const l = useLocation(); return <output data-testid="path">{l.pathname + l.search}</output>; }
const show = (path: string, route: string, element: React.ReactNode) => render(
  <MemoryRouter initialEntries={[path]}><AppContextProvider><Toaster /><Routes><Route path={route} element={element} /><Route path="*" element={null} /></Routes><Path /></AppContextProvider></MemoryRouter>);

describe("bookable search", () => {
  it("sends date, time and party size and links straight to booking", async () => {
    const seen: string[] = [];
    server.use(http.get(`${base}/restaurants`, ({ request }) => { seen.push(new URL(request.url).search); return HttpResponse.json({ items:[{ ...restaurant, availableTimes:["19:00"] }], total:1, page:1 }); }));
    show("/search", "/search", <Search />);
    await screen.findByText("Table House");
    fireEvent.change(screen.getByLabelText("Date"), { target:{ value:day(2) } });
    fireEvent.change(screen.getByLabelText("Time"), { target:{ value:"19:00" } });
    fireEvent.change(screen.getByLabelText("Guests"), { target:{ value:"4" } });
    await userEvent.click(screen.getByRole("button", { name:"UPDATE" }));
    await screen.findByText("1 Restaurant with a table for 4");
    expect(seen.at(-1)).toContain(`date=${day(2)}&guests=4&time=19%3A00`);
    expect(screen.getByRole("link", { name:"19:00 at Table House" })).toHaveAttribute("href", `/booking/table-house?slot=19%3A00&date=${day(2)}&guests=4`);
    fireEvent.change(screen.getByLabelText("Date"), { target:{ value:"" } });
    await userEvent.click(screen.getByRole("button", { name:"UPDATE" }));
    await screen.findByText("1 Restaurant Available");
    expect(screen.getByTestId("path")).toHaveTextContent(/^\/search\??$/);
  });
  it("ignores a slow answer to an older search", async () => {
    server.use(http.get(`${base}/restaurants`, async ({ request }) => {
      const italian = new URL(request.url).searchParams.has("cuisine");
      if (!italian) await new Promise((r) => setTimeout(r, 150));
      return HttpResponse.json({ items:[{ ...restaurant, name:italian ? "New answer" : "Old answer" }], total:1, page:1 });
    }));
    show("/search", "/search", <Search />);
    await userEvent.click(screen.getByRole("button", { name:"Italian" }));
    await screen.findByText("New answer");
    await new Promise((r) => setTimeout(r, 250));
    expect(screen.queryByText("Old answer")).not.toBeInTheDocument();
  });
});

describe("restaurant page", () => {
  it("preselects a linked time only when it is free", async () => {
    show(`/restaurant/table-house?date=${day(2)}&slot=19:00&guests=4`, "/restaurant/:slug", <RestaurantDetail />);
    await waitFor(() => expect(screen.getByRole("button", { name:/^19:00/ })).toHaveAttribute("aria-pressed", "true"));
    expect(screen.getByLabelText("Party size")).toHaveValue(4);
  });
  it("does not preselect a full time, and joins its waitlist", async () => {
    signIn();let sent: unknown;
    server.use(http.post(`${base}/waitlist`, async ({ request }) => { sent = await request.json(); return HttpResponse.json({}, { status:201 }); }));
    show(`/restaurant/table-house?date=${day(2)}&slot=18:00`, "/restaurant/:slug", <RestaurantDetail />);
    await userEvent.click(await screen.findByRole("button", { name:"Join the waitlist" }));
    await screen.findByText(/You are on the waitlist/);
    expect(sent).toEqual({ restaurantId:"r1", date:day(2), time:"18:00", guests:2 });
    expect(screen.getByRole("button", { name:/^18:00/ })).toHaveAttribute("aria-pressed", "false");
  });
});

describe("diner dashboard", () => {
  it("moves a booking to another day and time", async () => {
    signIn();let sent: unknown;
    server.use(http.put(`${base}/bookings/b1/reschedule`, async ({ request }) => { sent = await request.json(); return HttpResponse.json({ ...booking, date:`${day(5)}T00:00:00.000Z`, time:"19:00", guests:3 }); }));
    show("/dashboard", "/dashboard", <Dashboard />);
    await userEvent.click(await screen.findByRole("button", { name:"Change" }));
    const form = within(screen.getByRole("form", { name:"Change reservation" }));
    fireEvent.change(form.getByLabelText("New date"), { target:{ value:day(5) } });
    fireEvent.change(form.getByLabelText("New party size"), { target:{ value:"3" } });
    await form.findByRole("option", { name:"19:00" });
    expect(form.getByRole("button", { name:"Save changes" })).toBeDisabled();
    await userEvent.selectOptions(form.getByLabelText("New time"), "19:00");
    await userEvent.click(form.getByRole("button", { name:"Save changes" }));
    await screen.findByText("Reservation updated");
    expect(sent).toEqual({ date:day(5), time:"19:00", guests:3 });
    expect(screen.getByText("3 Guests")).toBeInTheDocument();
  });
  it("keeps the form open when the new time is taken", async () => {
    signIn();server.use(http.put(`${base}/bookings/b1/reschedule`, () => HttpResponse.json({ message:"All tables are taken at this time" }, { status:409 })));
    show("/dashboard", "/dashboard", <Dashboard />);
    await userEvent.click(await screen.findByRole("button", { name:"Change" }));
    await waitFor(() => expect(screen.getByRole("button", { name:"Save changes" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name:"Save changes" }));
    await screen.findByText("All tables are taken at this time");
    await userEvent.click(screen.getByRole("button", { name:"Keep as it is" }));
    expect(screen.queryByRole("form", { name:"Change reservation" })).not.toBeInTheDocument();
  });
  it("shows an offered table with a booking link and lets the diner leave", async () => {
    signIn();const entry = { _id:"w1", date:`${day(2)}T00:00:00.000Z`, time:"18:00", guests:2, restaurant };
    server.use(http.get(`${base}/waitlist/my`, () => HttpResponse.json([{ ...entry, status:"offered", expiresAt:new Date(Date.now() + 6e5).toISOString() }, { ...entry, _id:"w2", time:"19:00", status:"waiting" }])),
      http.delete(`${base}/waitlist/w2`, () => new HttpResponse(null, { status:204 })));
    show("/dashboard", "/dashboard", <Dashboard />);
    expect(await screen.findByRole("link", { name:"Book this table" })).toHaveAttribute("href", `/booking/table-house?slot=18%3A00&date=${day(2)}&guests=2`);
    await userEvent.click(screen.getAllByRole("button", { name:"Leave waitlist" })[1]);
    await screen.findByText("You left the waitlist");
    expect(screen.getAllByRole("button", { name:"Leave waitlist" })).toHaveLength(1);
  });
});

describe("owner floor plan", () => {
  function Host({ initial = restaurant }: { initial?: typeof restaurant }) {
    const [value, setValue] = useState(initial);
    return <><Toaster /><FloorPlan restaurant={value} setRestaurant={setValue} revision={0} /></>;
  }
  it("shows seated parties once, even across joined tables", async () => {
    const party = { _id:"b9", name:"Nadia", time:"19:00", guests:6, tables:["T1", "T2"] };
    server.use(http.get(`${base}/owner/floor`, () => HttpResponse.json({ tables:tables.map((t) => ({ ...t, booking:party })) })));
    render(<Host />);
    await screen.findByText("2 of 2 tables taken");
    expect(screen.getAllByText("Party of 6")).toHaveLength(2);expect(screen.getAllByText("Nadia, 6 guests")).toHaveLength(1);
  });
  it("edits tables with the keyboard and saves them", async () => {
    let sent: { tables: typeof tables; diningMinutes: number } | undefined;
    server.use(http.get(`${base}/owner/floor`, () => HttpResponse.json({ tables:[] })), http.put(`${base}/owner/tables`, async ({ request }) => { sent = await request.json() as typeof sent; return HttpResponse.json({ ...restaurant, ...sent }); }));
    render(<Host />);
    await userEvent.click(screen.getByRole("button", { name:"Edit tables" }));
    screen.getByRole("button", { name:"Table T1, 2 seats" }).focus();
    await userEvent.keyboard("{ArrowRight}{ArrowDown}");
    fireEvent.change(screen.getByLabelText("Seats"), { target:{ value:"3" } });
    await userEvent.click(screen.getByRole("button", { name:"Add table" }));
    await userEvent.type(screen.getByLabelText("Join group (optional)"), "mid");
    await userEvent.click(screen.getByRole("button", { name:"Save floor plan" }));
    await screen.findByText("Floor plan saved");
    expect(sent).toEqual({ diningMinutes:90, tables:[{ label:"T1", seats:3, x:22, y:32 }, tables[1], { label:"T3", seats:2, x:50, y:50, group:"mid" }] });
  });
  it("starts from an empty plan, and a refused save keeps the draft", async () => {
    server.use(http.put(`${base}/owner/tables`, () => HttpResponse.json({ message:"This floor plan cannot seat every confirmed booking" }, { status:409 })));
    render(<Host initial={{ ...restaurant, tables:[] }} />);
    await userEvent.click(screen.getByRole("button", { name:"Create floor plan" }));
    await userEvent.click(screen.getByRole("button", { name:"Remove table" }));
    await userEvent.click(screen.getByRole("button", { name:"Save floor plan" }));
    await screen.findByText(/cannot seat every confirmed booking/);
    expect(screen.getByText("2 tables, 8 seats")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name:"Discard" }));
    expect(screen.getByRole("button", { name:"Create floor plan" })).toBeInTheDocument();
  });
  it("reloads bookings when the server announces a change", async () => {
    signIn("owner");const listeners: Record<string, () => void> = {};const close = vi.fn();
    vi.stubGlobal("EventSource", class { onopen = null; close = close; addEventListener(name: string, fn: () => void) { listeners[name] = fn; } });
    const view = show("/owner/dashboard", "/owner/dashboard", <OwnerDashboard />);
    await screen.findByText("No booking records found.");
    server.use(http.get(`${base}/owner/bookings`, () => HttpResponse.json([{ ...booking, tables:["T1"], contact:{ name:"Walk In", email:"w@example.test", phone:"1" } }])));
    await waitFor(() => expect(listeners.bookings).toBeDefined());
    listeners.bookings();
    await screen.findByText("Walk In");expect(screen.getByText("Table T1")).toBeInTheDocument();
    view.unmount();expect(close).toHaveBeenCalled();
  });
});
