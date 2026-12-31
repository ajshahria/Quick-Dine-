# 3. Keep sessions in a cookie, not in JavaScript

**Need.** Stay signed in, without leaving a token where a script on the page could copy it.

**Choice.** The session is a signed token in an HttpOnly cookie, and it is also stored in the database, so signing out really ends it. Sessions last one hour. The site and the API share one address through a rewrite, so the cookie is first-party.

Cookies are sent automatically, so every change also needs a CSRF token and a known origin.

**Other option.** The first version kept a token in `localStorage`. That is simpler, but any injected script could read it, and signing out could not cancel it.

**Cost.** Each signed-in request reads the session from the database. Clients other than the website need one extra call for the CSRF token.
