# Client architecture

A React 19 single-page application built with Vite, TypeScript and Tailwind CSS 4. The server is the authority for every rule; the client only makes them pleasant to use. Endpoints are listed in the [API reference](../docs/openapi.yaml).

## Folders in `src/`

| Folder | Responsibility |
|---|---|
| `pages/` | One component for each route. Loads data and holds page state |
| `components/` | Screen parts, grouped by feature: `home`, `restaurant`, `booking`, `owner`, `admin` |
| `context/AppContext.tsx` | The signed-in user, demo sign-in and the sign-in dialog |
| `lib/` | Code without a screen: API client, dates, images, calendar file, saved list, wake-up tracking |
| `assets/` | Text for the information pages and other fixed content |

Every page is loaded on demand from `App.tsx`, so visitors download only what they open. `ErrorBoundary` shows a message instead of a blank page if a screen fails.

## Routes

| Route | Access |
|---|---|
| `/`, `/search`, `/restaurant/:slug` | Everyone |
| `/about`, `/partners`, `/careers`, `/terms`, `/privacy`, `/cookies` | Everyone |
| `/booking/:slug`, `/dashboard` | Signed in |
| `/owner/dashboard` | Owners |
| `/admin/dashboard` | Admins |
| anything else | Page not found |

`ProtectedRoute` hides pages from the wrong role. It is a convenience, not security: the API checks the role again on every request.

Search filters and the chosen booking slot live in the URL, so a link or the back button restores them.

## Talking to the API

`lib/api.ts` is the only place that knows the address of the API. It sends the session cookie and adds a CSRF token to changes. No session token is available to JavaScript.

`lib/serverWake.ts` watches every request. After 4 seconds, a notice explains that the server is waking up. Reads refused by the host while it starts are repeated up to four times. Changes are never repeated.

There is no shared data cache. Pages load what they need when they open, except for the home page's saved restaurant list in `lib/savedList.ts`. Demo restaurants are never saved, and starting a demo clears the list.

## Dates

A dining day is a calendar day in Asia/Dhaka, whatever the visitor's own time zone. Use `lib/diningDate.ts`; do not use the browser's local date.

## Images

`RestaurantImage` turns a known path such as `/restaurant_1.png` into WebP files at three widths under `public/img/`. Uploaded images are shown from their own address. Stored records still point at the original paths, so those files stay in `public/`. After adding a picture there, run `python client/scripts/optimize_images.py`.

## Accessibility

- `useDialog` moves focus into a dialog, keeps it there, closes on Escape, and returns focus afterwards.
- A skip link, visible focus, page titles and reduced motion are handled globally.
- Browser tests fail on any axe finding rated serious or critical on the tested pages.

## Tests

Component tests use Vitest, Testing Library and a mocked API (`client/tests`). Browser tests use Playwright against the real API and a temporary database (`e2e/`).

## Known limits

- Some components still use `any` for API data. `lib/types.ts` covers the newer screens.
- Link previews are the same for every page, because the HTML is served as a static file.
