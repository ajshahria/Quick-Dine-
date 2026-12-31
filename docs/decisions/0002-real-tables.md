# 2. Give bookings real tables

**Need.** The first version gave each time its own pool of seats. A restaurant with 45 seats accepted 45 guests at 18:00 and 45 more at 18:30.

**Choice.** An owner can draw a floor plan. Each booking then takes specific tables for the length of a meal, and tables in the same group can be joined. The server chooses the fewest tables, then the fewest empty seats, so large tables stay free for large parties.

Groups are limited to 6 tables. Trying every combination is then at most 63 checks for each group, so no clever solver is needed.

**Restaurants without a floor plan keep the old rule.** Nothing changes for them until the owner adds tables, so no data had to be converted.

**Cost.**

- "Seats left" now means the largest party that still fits, because three free tables for two are not a table for six.
- The server does not move existing bookings to make room for a new one. A full evening can keep a gap that a reshuffle would close.
- Saving a new floor plan has to reseat every upcoming booking. If one does not fit, the change is refused.
