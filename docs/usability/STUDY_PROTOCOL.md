# QuickDine usability study: protocol

A small, consented usability study of the **live** site. It is not a pilot with
real customers, and it must be reported as "a small usability study with N
student participants", not as adoption or customer data.

## At a glance

| Item | Plan |
|---|---|
| Participants | 5–8 classmates or friends, aged 18+, who have not worked on QuickDine |
| Length | About 20 minutes per person |
| Where | https://quick-dine-jade.vercel.app/ on the participant's own laptop or phone |
| Roles | You are the facilitator; you also use an owner account to complete the visit in task 3 |
| What you record | Task success, time per task, notes and a SUS questionnaire, with **no names** (P1, P2, …) |

## Before the sessions

1. Run every task yourself once on the live site and fix anything broken.
2. Make sure the study restaurant is approved and has free slots for the next few days.
3. Wake the Render API a minute before each session (open the site once), because the free plan sleeps.
4. Print or open [RESULTS_TEMPLATE.csv](RESULTS_TEMPLATE.csv) and [SUS_QUESTIONNAIRE.md](SUS_QUESTIONNAIRE.md).
5. Each participant creates their own diner account with a throwaway email address such as `p3.quickdine@example.com`. Never ask them to reuse a real password.

## Consent (read aloud, record "yes")

> This is a usability test of QuickDine, a university project. We are testing the
> website, not you. It takes about 20 minutes. I will note whether each task
> worked and how long it took, and you will fill in a 10-question survey. I will
> not record your name, voice, face or screen. Your answers are stored as
> "P1", "P2" and so on. You can stop at any time without giving a reason.
> Is that OK?

Only continue on a clear yes. Write `consent=yes` in the notes column.

## Tasks

Read each task aloud and start a timer. Don't help unless the participant is
stuck for 2 minutes; if you help, mark the task **partial**. Stop the timer when
the success condition is visible.

| # | Task (read aloud) | Success when |
|---|---|---|
| T1 | "Create an account and sign in." | The navbar shows their name |
| T2 | "Find an Italian restaurant and book a table for 2 people for tomorrow evening." | The booking confirmation page appears |
| T3 | "That visit has now happened. Leave the restaurant a review." | *Before reading this task, sign in to the owner dashboard and mark their booking **Completed**.* Success: the dashboard row shows "Reviewed" |
| T4 | "Make a second booking at any restaurant, then cancel it." | The booking shows as cancelled in Dining History |
| T5 (optional) | "Find how many guests this restaurant had today." (owner account, on your device) | They open Insights and read the guest count |

Outcome codes: `1` = success without help, `0.5` = partial (needed a hint), `0` = failed or gave up.

## After the tasks

1. The participant fills in the [SUS questionnaire](SUS_QUESTIONNAIRE.md).
2. Ask: "What was the most confusing part?" and "What one thing would you change?" Write short notes in your own words.
3. Cancel any remaining confirmed booking of theirs from the owner dashboard, so test bookings don't take real seats.

## Analysis

- **Completion rate** per task: mean of the outcome codes.
- **Time per task**: median and range (seconds), successful attempts only.
- **SUS score** per person (see the questionnaire for scoring), then mean and range. 68 is the commonly cited average; above it is better than average.
- **Problems**: group the notes into issues, and count how many participants hit each one.

Save the filled-in CSV as `docs/evidence/usability/results.csv`. It must contain no names, emails or phone numbers, and the free-text answers must not contain commas. Delete the `EXAMPLE` row, or leave it: the script ignores it. Then compute everything above (except the grouped problems) with:

```
cd server
node scripts/usability-summary.mjs ../docs/evidence/usability/results.csv
```

## Limits to state in the report

Small sample (5–8), students rather than diners recruited from the public, a
facilitator who built the system, one session each, and test bookings rather
than real meals. The study measures ease of use, not business impact.
