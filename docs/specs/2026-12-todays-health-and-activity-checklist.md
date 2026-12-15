# Today's Health line and the Day-to-Day notebook list

- **Status:** Built
- **Date:** 2026-12-15
- **Mockups and prototypes:** project files `waypoint/today-health/slim-line-v2/` and `waypoint/today-activities/multiline-entry/`

## Problem
1. Adding day-to-day activities one at a time (type, click Add, repeat) is slow. I want to write them like a list
   in my notebook: A, Enter, B, Enter, C, each with a number and a checkbox.
2. I want to track my water, wake-up time, sleep time, total calories, protein intake, total steps count (daily)
   and my weight (weekly), on the page I open every day.

## What the user can do when it is done
- I can type activities straight into the Day-to-Day card: every line is an activity with its number and checkbox.
  Enter opens the next line (or splits a line at the cursor), Backspace on an empty line removes it, ↑ ↓ move
  between lines, and a pasted list becomes one activity per line (bullets and numbers like "- " or "2." are dropped).
- I can still tick, drag (by the number), move to another day, make it a task, drop or delete each line (⋯ menu).
- I can see Today's Health as one slim line of chips under the top card, and click the water glasses right there:
  each glass I drink fills **sky blue**; clicking a full glass empties it back (a mis-tap).
- I can hover any chip to see what it is ("Total Calories: 1,650 of 1,800 kcal (at most)").
- I can click **✎ Edit** to type or fix the day's numbers; each box saves when I leave it.
- I can set my own targets (**⚙ Change My Targets**, also in Settings): glasses a day and glass size, wake-up and
  sleep times, calories (at most), protein and steps (at least), my weigh-in day and a goal weight, and hide items.
- I see my last weight (e.g. "62.4 kg · Sat") until I weigh myself again.
- A chip turns green with ✓ when its goal is met.

## Not in this version
- A Health page with month tables and charts, and a Dashboard section (next step).
- Speaking to add tasks (mic): parked; it must stay on the Mac (local Whisper), never a cloud speech service.
- Linking health numbers to routines (e.g. ticking "Walk 8,000 steps" when steps reach 8,000).

## Screens
```
+ Today's Health  💧▮▮▮▮▮▮▯▯▯▯ 6/10  ⏰ 6:40  🌙 23:10  🍽️ 1,650 kcal  🥚 72 g  👣 8,230 ✓  ⚖️ 62.4 kg · Sat  ✎ Edit +

Day-to-Day Activities                      2 of 7 done
 1. ☑ Laundry                                     ⋯
 2. ☐ Buy groceries                               ⋯
 3. ☐ |Type the next activity
```
Icons: 🍽️ Total Calories, 🥚 Protein Intake (chosen in the prototype). Labels in Title Case.

## Data
`V17__health_log.sql`:
- `health_day` (one row per day): water glasses, wake time, sleep time, calories, protein, steps, weight. Empty
  values are null. Checks catch typos (protein 0 to 1000 g, and so on).
- `health_targets` (one row per change): `from_day` plus every target. A day uses the newest row on or before it,
  so new targets start today and past days keep theirs. No row yet means the defaults (10 glasses of 250 ml,
  6:30, 23:00, 1,800 kcal, 90 g, 8,000 steps, Saturday).

Both are user data, so Undo and Redo cover them automatically (ADR 0007). Activities need no change: they are tasks.

## Modules touched
- New module **health** (`app.waypoint.health`), on its own: it needs nothing from another module, and nobody needs
  it yet, so it has no public API class. Layers: `HealthController` → `HealthService` → `HealthStore`, with
  `GoalCheck` (which goals are met) and the records `HealthLog` and `HealthTargets`.
- Planning: screen only (the Day-to-Day card); the server is unchanged.

## How we will know it works
- `HealthApiTests`: log, read, change and clear a day; goals met (a bedtime after midnight is late); last weight from an
  earlier day; new targets start today and leave past days alone; clear messages for typos.
- `ModularityTests` still pass.
- By hand: type A, Enter, B, Enter, C; Enter mid-line splits; Backspace on an empty line; paste a list; tick, drag,
  ⋯ menu; tap glasses; hover chips; Edit; Change My Targets; an empty day.

## Open questions
None.
