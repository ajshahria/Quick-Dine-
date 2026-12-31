# QuickDine portfolio upgrade plan

Baseline on 31 December 2026 (`main` at `24b3f49`): 50 API tests and 56 client tests pass, lint and build are clean.

## Goal

A visitor can open the site, try all three roles in one click, and see one feature that is hard to build: real table allocation that stays correct when people book at the same moment. The repository explains and proves that feature.

## What the scan found

| Area | Finding |
|---|---|
| Strong | Bookings run in transactions with a per-restaurant lock; HttpOnly sessions with CSRF; good test coverage |
| Weak model | Every slot has its own seat pool. A 45-seat restaurant accepts 45 guests at 18:00 and 45 more at 18:30 |
| Bug | Quick-reservation buttons use the visitor's clock and the UTC date, so they can offer the wrong day, and they skip the availability check |
| Bug | "Opening 5 PM - 11 PM" is hard-coded for every restaurant |
| Bug | Unknown URLs show a blank page |
| Bug | An oversized image upload returns a 500 error, and file type is not checked |
| Bug | `seed.ts` has a duplicate slug and does not clear reviews or sessions |
| Security | `seed.ts` publishes an admin password, and the live restaurants match the seed data |
| Security | Production dependencies have known high and critical advisories |
| Speed | Images are PNG/JPEG up to 4.7 MB, all pages ship in one 415 KB script, and the API sleeps when idle |
| Gaps | No demo access, rescheduling, waitlist, availability search, browser tests or API reference |

## Working rules

- Branches start from `origin/main`: thread 1 uses `feat/portfolio-core`, thread 2 uses `feat/portfolio-experience`.
- Put the worktree under `tmp/`, not `.claude/`. Jest finds no tests under a folder that starts with a dot.
- Edit only files you own. Ask the other thread for a change in its files.
- Add new test files. Edit an existing test only when your change alters what it checks.
- Nothing is merged to `main` without the owner's approval, because `main` feeds the live site.

## Thread 1: booking engine

Owns `server/**`, and in `client/src`: `pages/Search.tsx`, `pages/RestaurantDetail.tsx`, `pages/Dashboard.tsx`, `pages/owner/**`, `components/owner/**`, `components/restaurant/BookingWidget.tsx`, `lib/types.ts`.

1. Table engine: tables, meal duration, combined tables, and allocation inside the existing lock. Restaurants without tables keep today's seat pool.
2. Search by date, time and party size.
3. Reschedule a booking in one transaction.
4. Waitlist for full slots, offered in order when seats are released.
5. Owner floor plan with live updates.
6. Demo sign-in API with isolated data that resets.
7. Server hardening: dependency updates, upload checks, request ids and structured logs, safe seed.

## Thread 2: experience and proof

Owns everything else in `client/`, plus `README.md`, `docs/` (except this file), `.github/`, a new `e2e/`, and root files.

1. First visit: "waking up" state, retry, and cached restaurant data.
2. Responsive WebP images, page-level code splitting, lighter fonts. Live database records point at `/restaurant_N.png` and `/images/restaurants/*`, so those URLs must keep working.
3. 404 page, error boundary, page titles, link previews.
4. Fix quick-reservation dates and the hard-coded opening hours. Hide ratings that have no reviews behind them.
5. Demo buttons for diner, owner and admin.
6. Keyboard and screen-reader support for the sign-in dialog and menus. Real pages behind the footer links; keep the four-column layout, which the owner restored on purpose.
7. Calendar file (.ics) on the confirmation screen.
8. Playwright tests in CI: three roles, two people racing for the last table, accessibility checks.
9. OpenAPI reference, short decision records, one-command local setup, root licence notice that matches the existing terms.
10. README as a case study with screenshots, written last.

## API contract

All mutations need the CSRF header that `lib/api.ts` already adds. Errors are `{ message }`.

| Endpoint | Request | Response |
|---|---|---|
| `GET /api/auth/demo` | none | `{ enabled }` |
| `POST /api/auth/demo` | `{ role: "user" \| "owner" \| "admin" }` | User with `isDemo: true`, plus session cookie. 404 when disabled |
| `GET /api/restaurants` | adds `date`, `guests`, optional `time` | Each restaurant gains `availableTimes: string[]`; full ones are left out |
| `GET /api/restaurants/:id/availability` | `date`, optional `guests` | `[{ time, availableSeats, isAvailable }]` |
| `PUT /api/bookings/:id/reschedule` | `{ date, time, guests }` | Booking |
| `POST /api/waitlist` | `{ restaurantId, date, time, guests }` | Entry |
| `GET /api/waitlist/my` | none | Entry list with `status: "waiting" \| "offered"` |
| `DELETE /api/waitlist/:id` | none | 204 |
| `PUT /api/owner/tables` | `{ tables: [{ label, seats, x, y, group? }], diningMinutes }` | Restaurant |
| `GET /api/owner/floor` | `date`, `time` | `{ tables: [{ label, seats, x, y, group, booking }] }` |
| `GET /api/owner/events` | none | Server-sent events: `bookings` |

Demo mode is off unless `DEMO_MODE=true`. Demo accounts see and change demo data only, so real names, emails and phone numbers never reach a demo visitor.

## Order and finish

Both threads work at the same time. Thread 2's demo buttons and browser tests for new features wait for thread 1's API commit. Then the branches are combined, every check runs again, and the owner decides on release.

Done means: all API, client and browser tests pass on the combined branch, no accessibility violations rated serious or worse, and every item above is built or listed as not done.
