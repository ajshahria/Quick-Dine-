# Running and deploying

For a quick look, `npm run demo` in the project root is enough. This page covers your own database, the settings and the live site.

## Run with your own database

MongoDB must be a replica set, because bookings use transactions. Atlas already is one. For a local server, start `mongod --replSet rs0` and run `rs.initiate()` once.

1. Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`, then fill in the values.
2. In `server/`, run `npm ci`, then `npm run dev`. The API listens on `http://localhost:5000`.
3. In `client/`, run `npm ci`, then `npm run dev`. Open the address Vite prints.

If Vite reports `EACCES` on port 5173, Windows has reserved that port. Run `npm run dev -- --port 4173`, and set `FRONTEND_ORIGINS=http://localhost:4173` in `server/.env`.

## Settings

| Server variable | Needed | Purpose |
|---|---|---|
| `MONGODB_URI` | Yes | Database address |
| `JWT_SECRET` | Yes | At least 32 random characters |
| `FRONTEND_ORIGINS` | Yes in production | Addresses allowed to make changes, separated by commas |
| `CLOUDINARY_URL` | For uploads | Image storage |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | For sign-up and password resets | Mail service login and verified sender; the links use the first `FRONTEND_ORIGINS` address |
| `DEMO_MODE` | No | `true` turns on one-click demo accounts |
| `PORT` | No | Defaults to 5000 |

The client has one setting, `VITE_PUBLIC_API_URL`. Keep it at `/api`, so the session cookie stays first-party.

## Live site

A merge to `main` publishes both parts. Vercel serves `client/` and forwards `/api` to Render, as set in `client/vercel.json`. Render runs `server/`, as described in `render.yaml`. `/health/ready` answers only when the database can be reached.

Demo buttons appear only when `DEMO_MODE` is `true` on Render.

## Sample data

`npx tsx seed.ts` in `server/` **deletes all data** and inserts sample restaurants. It refuses a database that is not local unless `SEED_ALLOW_REMOTE=true`.

## Restaurant pictures

Pictures in `client/public/` are served to the site as smaller WebP copies. After adding one, run `python client/scripts/optimize_images.py`.

The indoor views of Cupstory and Madgrill are generated illustrations, not photographs. `node scripts/update-restaurant-images.mjs` in `server/` previews the change that points the two records at them. Add `--apply --local` to save it, or `--apply` alone to upload to Cloudinary instead. It changes only the image fields of those two restaurants and records the old values under `docs/evidence/restaurant-images/`.

## Browser tests without a download

`npm run e2e` uses Playwright's Chromium. To use an installed browser instead, set `E2E_CHANNEL` to `msedge` or `chrome`. The tests and `npm run demo` use ports 4173 and 4180.
