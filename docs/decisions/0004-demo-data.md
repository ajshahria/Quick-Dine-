# 4. Separate demo data with one flag

**Need.** Let anyone try the diner, owner and admin screens in one click, without showing real names, emails or phone numbers.

**Choice.** Demo accounts and demo restaurants carry `isDemo`. The API matches that flag to the person asking, so each side sees only its own data. Sample data resets at the first demo sign-in more than an hour after the last reset, and only demo records are deleted. The feature is off unless `DEMO_MODE=true`.

The website follows the same rule. It keeps a saved restaurant list for fast first visits, never writes demo restaurants to it, and clears it when a demo starts.

**Other options.** A second database is a cleaner separation, but it means a second deployment to keep in step. Published passwords for normal accounts would expose real bookings.

**Cost.** Every new query over restaurants or users must apply the flag. Visitors share the demo accounts, so they can see each other's changes until the next reset.
