# Server architecture

An Express 5 and TypeScript API over MongoDB. The full endpoint contract is in the project's API reference; this page explains how the parts fit and why.

## Layers

| Folder | Responsibility |
|---|---|
| `routes/` | URLs, role guards and rate limits |
| `controllers/` | Read and validate the request, call a service, shape the response |
| `services/` | Business rules. `tables.ts` is pure; `reservations.ts` owns every write that affects seating |
| `models/` | Mongoose schemas and indexes |
| `middlewares/` | Sessions, CSRF, request logging |
| `lib/` | Validation, sessions, errors |

## Seating

`services/tables.ts` decides who sits where, without touching the database.

- A booking occupies its tables from its start until `durationMinutes` later. Times are compared as absolute minutes, so a late sitting still blocks its table after midnight.
- Tables that share a `group` can be joined. A group has at most 6 tables, so checking every combination means at most 63 per group.
- The allocator picks the fewest tables, then the fewest empty seats. This keeps large tables free for large parties.
- `availableSeats` is the largest party that can still be seated. Three free tables for two are not a table for six.
- A restaurant without a floor plan keeps the older rule: `totalSeats` is a separate pool for each time. Existing restaurants therefore behave as before until the owner adds tables.

Saving a new floor plan reseats every upcoming booking. If any booking cannot be seated, nothing is saved.

## Preventing double bookings

Every write that affects seating runs in a transaction that first increments `bookingRevision` on the restaurant:

```mermaid
sequenceDiagram
    participant A as Diner A
    participant B as Diner B
    participant DB as MongoDB
    A->>DB: begin, increment bookingRevision
    B->>DB: begin, increment bookingRevision
    DB-->>B: write conflict, retry
    A->>DB: read bookings, choose table, insert, commit
    B->>DB: retry on fresh data
    DB-->>B: no table left, 409
```

Reading alone would not be enough: two transactions could each see the last table free and insert different booking documents without a conflict. Writing to the shared restaurant record forces one to wait and look again. The cost is that bookings for one restaurant are processed one at a time; different restaurants do not affect each other.

This needs a MongoDB replica set, because standalone servers do not support transactions.

## Waitlist

1. A diner can join only when the time is full and the restaurant could seat that party when empty.
2. Any change that releases seats offers them, in the same transaction, to the longest-waiting party that fits. A large party does not block smaller ones behind it.
3. An offer holds real tables for 30 minutes. Availability and booking treat it as taken for everyone else.
4. A job runs every minute, expires unused offers and passes them on. Each restaurant is handled under its own lock, so several API instances can run the job safely.

Diners see offers in My Bookings. Email is used only for sign-up confirmation and password resets.

## Live updates

`GET /api/owner/events` is a server-sent event stream. It says only that bookings changed; the page then reloads through the normal, authorised endpoint, so the stream never carries personal data. It closes every 10 minutes, and the browser reconnects with a fresh session check.

Events live in one process. With several API instances, `services/events.ts` would need a shared channel such as a MongoDB change stream.

## Sessions and requests

- The session is a signed JWT in an HttpOnly cookie, backed by a stored `AuthSession` that logout deletes. Sessions last one hour.
- Mutations need a CSRF token and a trusted origin.
- Uploads are limited to 5 MB and checked by file signature, not by the name or type the browser sends.
- Each request logs one JSON line with an id that is also returned as `X-Request-Id`. Query strings are not logged. Unexpected errors log their stack under the same id, while the client sees a general message.

## Demo mode

Off unless `DEMO_MODE=true`. `POST /api/auth/demo` signs the visitor in as a shared diner, owner or admin.

- Demo accounts and demo restaurants carry `isDemo`. Every query matches that flag to the viewer, so demo visitors never see real people, and real visitors never see sample restaurants.
- Sample data resets at the first demo sign-in more than an hour after the last reset. Only demo records are deleted.
- Visitors share the accounts, so they can see each other's changes until the next reset. Image upload is turned off.

## Dates

Restaurants run on Asia/Dhaka time. A dining date is a calendar day stored as midnight UTC, and a time is an `HH:mm` string. Bookings open 90 days ahead.

## Seed script

`npx tsx seed.ts` deletes all data and inserts sample restaurants. It refuses to run against a database that is not local unless `SEED_ALLOW_REMOTE=true`. Passwords come from `SEED_*_PASSWORD` or are random and printed once.

## Known limits

- Search by date loads every matching restaurant and checks it in memory. This suits hundreds of restaurants, not many thousands.
- Existing bookings move to other tables only when the floor plan changes, so a full evening can keep a gap that a reshuffle would close.
- Rate limits are counted per process and rely on the hosting proxy to report the visitor's address.
