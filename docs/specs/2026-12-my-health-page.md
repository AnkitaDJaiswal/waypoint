# My Health page

- **Status:** Built
- **Date:** 2026-12-17
- **Mockups and prototype:** kept privately by the owner (not in this repo). All examples below are made-up sample data.

## Problem
My health goals, habits and numbers are spread over Today, Daily Routines and Annual Goals. I can't see in one
place whether I'm on track this month and this year. Some habits are "3 times a week", not daily, and the app
only knows daily ticks. A few things happen once a month (weigh-in and measurements on the 1st, a review on the
last day), and the app has no place for them.

## What the user can do when it is done
- I can open **My Health** from the menu and see three tabs: **This Month**, **Health Goals**, **Year in Pixels**.
- **This Month** shows my health month at a glance:
  - 4 summary cards: habits done this month (ring), weight, waist (both from the monthly check-in), and one test result.
  - A **Habits** card with a **Week | Month** switch. Week shows Mon–Sun dots with ‹ › to look at past weeks and
    ↩ This Week to come back. Month shows week-by-week columns. Both show a thin vertical line, then the month
    total and a 🔥 streak. A habit can be **daily** or **x times a week / month** (e.g. "Strength workout 3× a week").
  - **Coming Up**: a list of dated items (monthly check-in on the 1st, monthly review on the last day, check-ups,
    "every N days" items like a salon visit) with a ✓ Done button that sets the next date by itself.
  - A **weight chart** (actual line drawn over a dashed plan line), a **steps chart**, a **Body Check-ins** table
    and **Daily Numbers** (water, sleep, calories, protein) for the month.
- I can do the **monthly check-in** in one small window: weight, waist, hips, arms, thighs (cm). It opens from
  Coming Up on the 1st.
- I can add a **test result** (name, value, unit, date), e.g. "Vitamin D 32 ng/mL", and see its history.
- On the last day of the month I can play my **monthly review**: 5 slides in a story ("Wrapped") style:
  habits, numbers, goals moved, best streak, then a small form to set next month's targets. Saving it counts
  one review for the review goal.
- **Health Goals** (read only) lists my yearly Health goals in the same order as Annual Goals. Each goal shows
  4 quarter "balls" that fill as milestones are met, its % and a status (On Track / Behind / Ahead). Clicking a goal
  opens it on Annual Goals, where all editing happens.
- **Year in Pixels** (read only) shows 365 small squares, one per day, coloured by how many habits I did,
  with filter chips per habit and a day pop-up.
- I can **reorder habits and goals by dragging the number** (no grip icon). The order is the same everywhere
  (Today, Daily Routines, Annual Goals, My Health).

### Where the data comes from
```
 Today page ─┬─ daily ticks (routines) ───────┐
             └─ Today's Health numbers ───────┤
 Daily Routines page ─ ticks ─────────────────┼──►  My Health (This Month: shows, never re-types daily data)
 This Month itself ─ monthly check-in, test results, Coming Up ✓ Done, monthly review
 Annual Goals ─ goals and milestones ─────────►  Health Goals tab (read only)
```
On screen, daily data has a blue "⟵ from Today" label; things typed on this page have an orange "✏️" label.

### Goal progress by quarterly milestones
A goal can count progress by its 4 milestones (one per quarter: Jan–Mar, Apr–Jun, Jul–Sep, Oct–Dec), each worth 25%.
- A milestone met = its full 25%.
- A milestone not met counts the part done (e.g. 30 of 39 workouts = 30/39 × 25% ≈ 19%). It is **not** marked done.
- Count goals ("156 workouts in the year") fill themselves from routine ticks; number goals ("reach 72 kg from 80")
  fill from the monthly check-in. Status compares the % with how far through the year we are.

Sample goals used in tests and screenshots: "Do 156 strength workouts" (39 / 78 / 117 / 156),
"Walk on 260 days", "Play an outdoor game 12 times", "Reach 72 kg" (from 80), "Do 12 monthly health reviews".

## Not in this version
- Applying the new colour theme to the other pages (a follow-up, one page at a time).
- Phone layout, reminders/notifications outside the app, charts on the Dashboard.
- Linking a Today's Health number to a goal (e.g. steps ≥ 2,000 ticks "Walk"): only routine ticks count for now.

## Screens
New page `frontend/src/pages/health/`. Sketch:
```
 Health for February 2027                    [ This Month | Health Goals | Year in Pixels ]
 ┌ 🎬 January review is ready  ▶ Play ┐
 [ Habits 64% ◔ ] [ Weight 77.5 kg ▼ ] [ Waist 88 cm ▼ ] [ Vitamin D 32 ]
 Habits            [Week|Month]  ‹ Week 3 ›      │ Feb  🔥
 1 Walk            ● ● ● ○ ● · ·   4/5          │ 12   5
 2 Strength (3×/wk)● ○ ● ○ ○ · ·   2/3          │  7   –
 Coming Up: Monthly review · 28 Feb [✓ Done]   Salon visit · in 6 days [✓ Done]
 [weight chart] [steps chart] [Body Check-ins table] [Daily Numbers]
```
Animations: numbers count up, dots pop (confetti when a weekly target is met), the chart line draws itself,
pixels fill as a wave. All are switched off when the system asks for reduced motion.

## Data
New Flyway migration `V19__my_health.sql` (all user data, so all get undo triggers):
- `routine`: add `on_health` (shown on My Health), `per_period TEXT NOT NULL DEFAULT 'DAY'` (`DAY` / `WEEK` / `MONTH`) and `times INTEGER NOT NULL DEFAULT 1`.
- `goal`: add `progress_by` (`VALUE` = today's rule, `MILESTONES` = quarterly rule), `source` (`ENTRIES`, `ROUTINE`,
  `WEIGHT`, `WAIST`, `REVIEWS`: where the goal's number comes from) and `source_routine_id` (for `ROUTINE`).
- `milestone`: add `target_value REAL` (cumulative target for that quarter, used for partial credit).
- `body_checkin (day PK, weight_kg, waist_cm, hips_cm, arms_cm, thighs_cm, note)`.
- `test_result (id, day, name, value REAL, unit, note)`.
- `coming_up (id, title, due_day, repeat_kind NONE|DAYS|MONTH_DAY|MONTH_END|YEARS, repeat_n, kind, last_done, finished)`,
  starting with two items: the monthly check-in (1st) and the monthly review (last day).
- `health_review (month PK, saved_on, notes, next_targets TEXT)`.

All counts, %, streaks, statuses and pixel levels are worked out in the backend (`HealthService`, `GoalsApi`);
screens only draw what the server sends.

## Modules touched
- **health**: new `HealthMonthController` (`GET /api/health/month/{yyyy-MM}`), check-ins, test results,
  Coming Up, reviews, pixels (`GET /api/health/pixels/{year}`).
- **routines**: per-week / per-month targets; `RoutinesApi` gains week/month counts and streaks for a list of routines.
- **goals**: milestone-based progress with partial credit; `GoalsApi` gains `progressFor(goalIds)`; listens for
  routine tick events to refresh count goals. Health reads goals and routines only through these public APIs.

## How we will know it works
- API tests: partial credit (30/39 → 19.2%), a missed milestone stays not done, x-per-week counts and streaks,
  ✓ Done moves "every 30 days" and "last day of month" items, check-in saves and feeds a number goal,
  review save adds one to the review goal, pixels for a year with no data are all empty.
- `ModularityTests` still pass (health uses only `GoalsApi` / `RoutinesApi`).
- By hand: tick a habit on Today → My Health updates; switch Week | Month; drag a habit and see the same order
  on Today; play the review on a phone-sized window; check the empty month (no data yet) screen.

## Open questions
- None. Agreed with the owner through the prototype on 17 Dec 2026.
