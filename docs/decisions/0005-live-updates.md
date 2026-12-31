# 5. Send live updates as "something changed"

**Need.** An owner's floor plan should change when a booking arrives, without a reload.

**Choice.** Server-sent events: an ordinary HTTP response that stays open. Each event says only that bookings changed. The page then loads the data again through the normal endpoint, which checks permission as usual.

**Other options.** WebSockets work in both directions, which is not needed here, and they need their own protocol and reconnect code. Asking every few seconds is simple, but slower to show changes and wasteful when nothing happens.

**Cost.** Events live inside one server process. More than one API instance would need a shared channel, such as a MongoDB change stream. Each open owner page holds a connection.
