# Implementation and evidence

Updated 31 December 2026. The sections below this one are earlier records and describe the project as it was then.

## Portfolio upgrade, 31 December 2026

Baseline: `main` at `24b3f49`, 50 API tests and 56 client tests.

- **Booking engine:** real tables with meal durations and joined tables, search by date and party size, rescheduling, a waitlist with 30-minute offers, and an owner floor plan that updates live.
- **Visitor experience:** one-click demo accounts, a notice and saved list while the server wakes up, WebP images, page-level code loading, a page for unknown addresses, an error screen, real pages behind the footer links, and a calendar file for bookings.
- **Corrections:** quick-booking buttons use the dining day in Asia/Dhaka, opening times come from the restaurant, and ratings come only from stored reviews. The rating caveat further down no longer applies.
- **Proof:** browser tests with accessibility checks, an [API reference](openapi.yaml) checked against the routes in CI, and [decision records](decisions/README.md).

Not done: emails, link previews for each restaurant, and always-on hosting. These need outside services or a paid plan.

## December 2026 update

Merged into `main` through PRs #16–#21:

- **Placeholder content removed.** The newsletter form, the "premium club membership" section, the pre-ticked tasting-menu checkbox, and the hero date/guest fields that search ignored are gone. The original four-column footer was kept; its Company, Legal and social links are placeholders (`#`). The page title no longer mentions a dining club.
- **Real reviews.** `Review` model with one review per **completed** booking, owned by the reviewing diner. `POST /api/restaurants/:id/reviews` (signed in, CSRF-protected) and public, paginated `GET /api/restaurants/:id/reviews`. The restaurant's `rating` and `reviewCount` are recalculated inside the same restaurant-locked transaction used for reservations. Hard-coded sample reviews and the fixed 4.8 rating were removed; a restaurant without reviews shows "New".
- **Duplicate-booking guard.** Inside the booking transaction, a diner who already holds a confirmed booking for the same restaurant, date and time receives 409. Concurrent double-submits store one booking.
- **Accessibility.** Sign-in, hero search, search, location and sort fields have programmatic labels; tests locate them by label.
- **Owner Insights.** `GET /api/owner/analytics` summarises the last 30 Asia/Dhaka dining days: bookings, guests (cancelled excluded), completed visits, cancellation rate, guests per day and occupancy per slot (guests ÷ seats × 30 days). The owner dashboard shows tiles, a CSS bar chart and an occupancy table.
- **Pagination.** `GET /api/restaurants` pages when `page` or `limit` is supplied (default 12, maximum 50, stable `_id` tiebreak) and otherwise still returns the plain array. Search shows the total and a "Load more" button.
- **Usability study kit** in `docs/usability/` (protocol, consent script, SUS questionnaire, anonymous results template, `server/scripts/usability-summary.mjs`).

### Local results on 1 December 2026 (main plus the footer fix)

| Suite | Passed / total | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|---:|
| Jest + Supertest API | 50 / 50 | 98.10% | 94.87% | 98.30% | 98.10% |
| Vitest + React Testing Library | 56 / 56 | 90.81% | 79.00% | 87.70% | 92.48% |

106/106 tests pass (100%); frontend lint and both builds pass. New features were also exercised in a browser against the disposable demo API (`server/scripts/dev-test-server.mjs`): a review on a completed visit updated the restaurant to 4.0 from 1 review, a duplicate booking showed the 409 message, and Insights matched the API (3 bookings, 33.3% cancelled, 0.8% and 1.7% slot occupancy). "Load more" was verified by automated tests only, because the demo data has one restaurant.

### Known data caveat

Restaurants stored before this update keep their seed/demo `rating` and `reviewCount` (for example 4.9 from 88 reviews) although no `Review` documents back them. They are corrected when a restaurant receives its first real review, or by resetting the two fields. Until then, report those values as demo data.

## Earlier record (18 October 2026)
The backend, cookie authentication, and automated suites are implemented. The frontend and backend are deployed. Diner and owner/admin production browser checks now pass for the recorded flows. See the [18 October deployment/evaluation supplement](VERIFICATION_RESULTS_2026-10-18.md) for the latest read-only Atlas capacity comparisons, sustained hosted timings, fixture exclusions, and evidence limits. Genuine customer provenance remains unknown.

## Current main CI evidence

[Run 39046386549](https://github.com/ajshahria/Quick-Dine-/actions/runs/39046386549) passed both jobs and published two coverage artifacts on application commit `e60f030a78851bdbfd0891c62a533e4aafe1100a`. Its logs show 42/42 API tests and 47/47 frontend tests passing (89/89; 100%). API coverage: 97.78% statements/lines, 93.91% branches, 98.11% functions. Frontend: 89.69% statements, 77.68% branches, 85.06% functions, 91.14% lines. The table below preserves the older local run; it is not the current CI count.

## Historical local results — 17 October

| Suite | Passed / total | Failed / skipped | Pass rate | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|---:|---:|---:|
| Jest + Supertest API | 41 / 41 | 0 / 0 | 100% | 97.76% | 93.91% | 98.11% | 97.76% |
| Vitest + React Testing Library | 47 / 47 | 0 / 0 | 100% | 89.55% | 77.68% | 84.61% | 90.99% |

Both builds and frontend lint pass. Reports: [counts](evidence/tests/results-summary.json), [API coverage](evidence/tests/api-coverage.json), [frontend coverage](evidence/tests/frontend-coverage.json). Full HTML reports are generated under each application's `coverage/` directory. [GitHub Actions run 39037579672](https://github.com/ajshahria/Quick-Dine-/actions/runs/39037579672) passed both jobs on commit `1f494ee58079e798c8f1d99534cabef0920098c9`, publishing [API artifacts](https://github.com/ajshahria/Quick-Dine-/actions/runs/39037579672/artifacts/12102359024) and [frontend artifacts](https://github.com/ajshahria/Quick-Dine-/actions/runs/39037579672/artifacts/12103090534). Local percentages above come from the saved local reports; hosted artifacts are the authoritative CI results.

The first CI attempt failed during `npm ci` because of missing platform-specific lockfile entries with the runner's newer npm. The frontend lockfile was repaired in a clean directory, and Node was pinned to the tested 24.12.0 runtime on Ubuntu 24.04. The subsequent clean CI installation, builds, lint and suites passed.

API tests use a disposable MongoDB 7.0.14 replica set, never the developer's Atlas database. The Windows sandbox blocks its local socket: running the same command with permitted local networking succeeds. Frontend journeys use MSW and the Axios fetch adapter in tests; the real browser retains Axios's normal adapter. Coverage is evidence of exercised code, not proof of every possible input or attack.

## Implemented behavior

- `GET /api/restaurants?cuisine=Italian` supports exact, case-insensitive cuisine selection and repeated cuisine parameters, combined with existing filters.
- Dates use YYYY-MM-DD and Asia/Dhaka business time. New bookings must be in the next 90 days, in a configured future slot, with an integer party size from 1 to 10,000 and sufficient remaining seats.
- Each new booking persists a name/email/phone snapshot independently of the account. Legacy bookings remain readable without invented contact details.
- Capacity uses confirmed bookings only. All capacity-affecting operations write the restaurant's revision inside a MongoDB transaction before reading allocations. Competing writes conflict and retry. Cancellation is idempotent; cancelled/completed bookings cannot be re-confirmed. Owner capacity/slot edits cannot invalidate active allocations.
- A one-hour JWT is held in an HttpOnly, production-Secure, SameSite=Lax cookie. Server-side session records support logout revocation; middleware verifies signature, issuer, audience, expiry, session and current role. No JWT is returned to JavaScript or saved in localStorage.
- Signed CSRF cookies and request headers protect mutations, including login/logout; configured origins are checked. API responses use `Cache-Control: no-store`. Production frontend must use its same-origin `/api` proxy.
- Health endpoints separate liveness (`/health/live`) from database readiness (`/health/ready`).

The transaction design uses existing bookings rather than introducing a separate seat-inventory collection, avoiding a second source of truth and an inventory backfill. A heavily used restaurant can become a write bottleneck; measure before choosing finer-grained locking. HttpOnly prevents direct token reads but does not eliminate XSS-driven actions; output handling, dependencies and CSP still matter.

## Browser and data evidence

Chrome against disposable local services successfully signed in, booked two seats, and displayed the saved booking contact. Reload restored the signed-in user and reservation. The restaurant then displayed six remaining seats from its original capacity of eight. Cancellation reached a confirmation dialog, but browser control was interrupted before its result could be verified; cancellation is covered by API and frontend tests but is not marked browser-verified here. This is local smoke evidence, not a hosted deployment smoke test.

The [read-only Atlas audit](evidence/evaluation/database-summary.json) found 11 users, 10 restaurants and 5 bookings (2 confirmed, 3 cancelled). Stored booking creation timestamps span 10–28 August 2026. No confirmed slot exceeded its restaurant's current capacity. These records have not been established as genuine pilot activity; they must not be reported as 11 pilot participants.

The [synthetic benchmark](evidence/evaluation/local-benchmark.json) uses 100 restaurants and 1,000 bookings. API availability matched an independent database aggregation for 200/200 slots. Across 2,400 measured HTTP requests at concurrency 1/5/10/20, all responses succeeded. Each level has three short 200-request runs following 20 warm-up requests. It is not the planned five-minute staging test. Run-level p95 ranged from 18.50 to 302.93 ms; raw p50/p95/p99 and throughput are preserved. Shared-laptop load, short duration, fixed request mix and a local database limit generalization.

## Reproduce

From `server`: `npm ci`, `npm run test:coverage`, `node scripts/benchmark.mjs`.
From `client`: `npm ci`, `npm run lint`, `npm run build`, `npm run test:coverage`.
The benchmark requires the server build produced by the API test command. `node scripts/audit-data.mjs` is an optional read-only aggregate audit of the database selected by local `.env`; it exports no personal fields or connection string.

## Deployment history and current limits

The frontend is live at https://quick-dine-jade.vercel.app/ and the API at https://quickdine-api-d604.onrender.com/. The inspected 18 October Vercel production deployment is `dpl_DJSJyBqtsK5oCdJgMmV193r2anV5`, READY on main commit `e60f030a78851bdbfd0891c62a533e4aafe1100a`. The older 17 October deployment was `dpl_3NZtfTc7xTm9apqWRYRhjnj5SEnJ` at `2bf11c31f9b322ac91a88c3c67d933cb384eb1e1`. Render service `srv-db9nurfavr4c73epap90` was configured with root `server`, build `npm ci --include=dev && npm run build`, start `npm start`, and health `/health/ready`; the backend Git revision was not independently re-inspected in the 18 October evaluation.

Vercel uses Config variable `VITE_PUBLIC_API_URL=/api` in Production and Preview. It takes precedence over the legacy `VITE_API_URL` secret-typed variable, which Vercel would not allow converting to Config. The committed rewrite routes `/api/:path*` to Render before the SPA fallback. The improvements have since been merged into main, and the inspected current frontend deployment builds main rather than the earlier manual branch promotion.

[Deployment smoke evidence](evidence/evaluation/deployment-smoke.json) records HTTP 200 for the frontend, nested search route, direct liveness/readiness and cuisine-filtered frontend API proxy. API responses have `Cache-Control: no-store`. The preview visibly loaded Atlas restaurants. The live diner journey passed registration, login, reload/session restoration, booking with separate persisted contacts, cancellation and logout through the same-origin proxy. Rain Terrace availability changed 25 -> 23 -> 25 for a two-person test reservation. Its cancelled history persisted after a fresh login. Native browser-popup automation could not reliably confirm cancellation; an in-page confirmation was implemented, covered by the 47 passing frontend tests, deployed, and used successfully. One labelled synthetic account and one cancelled booking remain; exclude them from pilot counts. The 18 October supplement now records owner/admin live checks and paced sustained hosted measurements. Genuine customer provenance and the larger repeated staging matrix remain open.

The existing Google Docs report contains literature, implementation, evaluation and verified URLs; its eight-page export was reviewed on 17 October. The new 18 October quantitative results are supplied as a repository report supplement; that external Google Doc and its old PDF export have not been rewritten in this verification branch. Genuine pilot provenance and the larger repeated staging matrix remain open. The stored Atlas counts predate any subsequent smoke records and must not be treated as verified pilot recruitment.

Dependency audit at implementation time: frontend 0 vulnerabilities; server production dependencies 0. The server's full developer dependency tree reported 19 moderate advisories through Jest's transitive dependencies. An incompatible automatic downgrade was not applied.
