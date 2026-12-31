# 6. Make the first visit work on free hosting

**Need.** The API runs on a free plan that sleeps after 15 minutes without traffic and takes about a minute to wake. A first-time visitor should not see an empty page or an error.

**Choice.**

- A notice explains that the server is starting when a request takes unusually long, and reading requests are tried again. Changes such as bookings are never repeated automatically.
- The home page shows the restaurants saved on the last visit, then replaces them with fresh data.
- Images are served as WebP in three sizes, fonts come from the site itself, and each page loads its own code.

**Other options.** Paid hosting removes the wait and is the real fix. A scheduled ping would keep the server awake, but it works around the plan's purpose.

**Cost.** The first visitor after a quiet period still waits for live data. They are told why.
