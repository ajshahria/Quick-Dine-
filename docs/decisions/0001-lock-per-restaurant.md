# 1. Prevent double bookings with a lock per restaurant

**Need.** Two people can ask for the last table at the same moment. Exactly one may get it.

**Problem.** A transaction alone is not enough. Both requests can read "one table free" and then insert different booking documents. MongoDB sees no conflict, because they never write to the same document.

**Choice.** Every change that affects seating first increments `bookingRevision` on the restaurant, inside the transaction. The second request then conflicts, retries, and reads the seating again after the first has finished. The same lock covers booking, moving, cancelling, waitlist offers, floor plan changes and approval.

**Other options.**

- *A unique index on restaurant, time and table.* It is faster, but it cannot express meal durations that overlap, or restaurants that count seats instead of tables.
- *A stored seat count for each time.* It is a second copy of the truth that can drift from the bookings.
- *A lock in Redis.* It is one more service to run, and it needs careful handling when a lock expires early.

**Cost.** Bookings for one restaurant are handled one at a time. Different restaurants do not slow each other down. A very popular restaurant could need a finer lock, for example one per day. MongoDB must run as a replica set.

**Proof.** `server/tests` sends competing requests to the API, and `e2e/diner.spec.ts` races two real browsers for the last table.
