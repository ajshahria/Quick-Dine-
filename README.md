<p align="center">
  <img src="client/public/logo.svg" alt="QuickDine" width="360" />
</p>

<p align="center">
  Restaurant booking that never gives the same table to two people.
</p>

<p align="center">
  <a href="https://quick-dine-jade.vercel.app/"><strong>Open the live site</strong></a> ·
  <a href="docs/openapi.yaml">API reference</a> ·
  <a href="docs/decisions/README.md">Decision records</a>
</p>

<p align="center">
  <a href="https://github.com/ajshahria/Quick-Dine-/actions/workflows/quality.yml"><img src="https://github.com/ajshahria/Quick-Dine-/actions/workflows/quality.yml/badge.svg?branch=main" alt="Quality checks" /></a>
</p>

![Owner floor plan for one evening, with three of seven tables taken](docs/images/floor-plan.webp)

QuickDine is a full-stack web application for three kinds of people. Diners search for a table and book it. Owners draw their floor plan and watch it fill. Administrators approve restaurants.

**Try it without an account.** [Run it on your computer](#run-it) with one command, then choose Diner, Owner or Admin on the home page. You get sample data that resets. These demo buttons are turned off on the live site, where you need an account to book. The live API sleeps when nobody uses it, so the first visit can take up to a minute.

## The hard part

The first version gave each time its own pool of seats. That was wrong in two ways:

- A restaurant with 45 seats accepted 45 guests at 18:00 and another 45 at 18:30, while the first group was still eating.
- Three free tables for two were counted as room for a party of six.

Now each booking takes real tables for the length of a meal. The server picks the fewest tables, then the fewest empty seats, and can join tables that stand together.

That made the next problem sharper: **two people asking for the last table at the same moment.** A database transaction alone does not solve it. Both requests can see one free table, then each save their own booking, and the database finds no conflict.

So every change that affects seating first writes to the same restaurant record:

```mermaid
sequenceDiagram
    participant A as Diner A
    participant B as Diner B
    participant DB as MongoDB
    A->>DB: Start, mark restaurant as changed
    B->>DB: Start, mark restaurant as changed
    DB-->>B: Conflict, try again
    A->>DB: Table T1 is free, save booking
    B->>DB: Look again: no table left
    DB-->>B: Refused, offer the waitlist
```

The same lock covers booking, moving, cancelling, the waitlist and floor plan changes. The cost is that one restaurant's bookings are handled one at a time. [Why this and not something else](docs/decisions/0001-lock-per-restaurant.md).

It is tested, not assumed: API tests send competing requests, and a [browser test](e2e/diner.spec.ts) has two people press the button at once and checks that exactly one gets the table.

## What you can do

| Diner | Owner | Admin |
|---|---|---|
| Search by date, time and party size | Draw the floor plan and join tables | Approve, reject or suspend restaurants |
| Book, move or cancel | See bookings arrive without reloading | See totals and recent activity |
| Join a waitlist and get the next free table | Complete or cancel bookings | |
| Save a booking to a calendar | See 30 days of guests and occupancy | |
| Review a visit after it happened | | |

![Search results showing only restaurants with a table for four](docs/images/search.webp)

## How it is built

```mermaid
flowchart LR
    Browser["React 19, Vite, Tailwind<br/>(Vercel)"] -->|"/api, session cookie"| API["Express 5, TypeScript<br/>(Render)"]
    API -->|transactions| DB[("MongoDB Atlas")]
    API -->|"bookings changed"| Browser
    API --> Images["Cloudinary"]
```

- **Accounts** need a Gmail address, confirmed by an emailed link. A forgotten password is reset the same way, and an eye button on every password field shows what was typed. [More](docs/decisions/0007-account-emails.md)
- **Sessions** live in an HttpOnly cookie and can be revoked. Changes need a CSRF token. [More](docs/decisions/0003-cookie-sessions.md)
- **Demo data** is separated from real data in every query. [More](docs/decisions/0004-demo-data.md)
- **Live updates** say only that something changed, so they carry no personal data. [More](docs/decisions/0005-live-updates.md)
- **First visits** show the last known restaurants and a clear message while the server wakes up. [More](docs/decisions/0006-first-visit.md)
- **Images** went from a 2.3 MB main picture to between 40 and 122 KB, depending on the screen.

Read more about the [server](server/ARCHITECTURE.md) and the [client](client/ARCHITECTURE.md).

## Run it

You need [Node.js](https://nodejs.org/) 22 or newer. No database, account or settings file is needed.

```bash
git clone https://github.com/ajshahria/Quick-Dine-.git
cd Quick-Dine-
npm run demo
```

Open `http://localhost:4173`. The first start installs packages and downloads a temporary MongoDB. Everything you change disappears when you stop it with Ctrl+C.

To use your own database, or to deploy, see [running and deploying](docs/OPERATIONS.md).

## Tests

| Suite | What it checks | Tests |
|---|---|---:|
| API | Real HTTP requests against a temporary MongoDB, including competing bookings | 99 |
| Client | Screens and forms with a mocked API | 119 |
| Browser | Complete journeys in all three roles, the last-table race, phone width and accessibility | 24 |

```bash
npm ci
npm test
npx playwright install chromium
npm run e2e
```

The first two suites need `npm ci` in `server/` and `client/`, which `npm run demo` already does. All three run on every push. The browser tests fail on any accessibility problem that axe rates serious or critical on the pages they visit.

## Known limits

- The API runs on a free plan that sleeps, so a first visit can be slow. Paid hosting is the real fix.
- Waitlist offers appear in My Bookings. Email is used only to confirm sign-ups and reset passwords.
- Search by date checks every matching restaurant. It suits hundreds of restaurants, not many thousands.
- Live updates work with one API instance. More would need a shared channel.
- Shared links show the same preview for every restaurant.
- Restaurants without a floor plan still use one pool of seats for each time.
- Cupstory and Madgrill use generated pictures, not photographs of the venues.

## Background

QuickDine began as coursework for the Web Programming Lab at Metropolitan University. The [literature review](docs/LITERATURE_REVIEW.md) and [measured results](docs/IMPLEMENTATION_STATUS.md) are kept as a record of that work.

Contributions: branch, run the tests, and open a pull request that says what changed and how you checked it. Never commit `.env` files.

[MIT licence](LICENSE)
