# Daily Routines page

- **Status:** Agreed 15 Dec 2026 ("yes go with ur suggestion, build & raise PR"); built on branch `claude/project-thread-ipwayt`
- **Date:** 2026-12-15
- **Mockups** (project files, `waypoint/routines-design/`), round 1:
  - `routines-v1-1-normal.png`: a normal month, 32 routines, today = 15 Dec
  - `routines-v2-2-rest-days-menu.png`: a routine's Rest Days menu open; no switch, right-click only
    (replaces `routines-v1-2-rest-days-menu.png`)
  - `routines-v1-3-column-wider.png`: Routine Activities column dragged wider, list scrolled down (header stays)
  - `routines-v1-4-empty-month.png`: a month with no routines
  - `routines-today-as-built.png`: the page as it is now, for comparison

## 1. Problem
The Routines page is one big tick grid that does not match the rest of the app. It shows a percentage
where a count is easier to read, long routine names get cut off, and a routine that does not apply on
some days (for example a work-only routine at the weekend) counts as "missed", which makes the numbers
look worse than they really are. With 30 or more routines the page also needs to stay easy to scan.

## 2. How the page is used
- I tick routines mostly on the **Today** page. This page shows the same ticks, and I can tick here too.
- I open it at the end of a day, or every 2 or 3 days, to catch up.
- At the end of the month I look at the whole month here.
- I will have **30 or more** routines.

## 3. What I can do when it is done

### 3.1 Names and header
1. The menu item and the page are called **Daily Routines** (today: "Routines").
2. The page title reads **"Daily Routines for December 2026"**, big and bold, the same size and weight as
   the Month Planner title.
3. Top right: the same **‹ 📅 ›** month switcher as the Month Planner. ‹ and › go to the previous and next
   month; 📅 opens the small 12-month grid to jump to any month.

### 3.2 Summary at the top
4. A row of small cards above the grid shows what matters most, at a glance:
   - **Today's ticks:** a small green ring and "12 of 30 done today".
   - **This month:** "180/420 done · 43%" (count first, then the percentage).
   - **Compared with last month:** "▲ 6% better than November" (green) or "▼ 3% lower than November" (grey).
   - **Best streaks right now:** the three longest current streaks, like "🔥 12 Walk 8,000 steps".
5. On a past month, "Today's ticks" is replaced by the month's final result.

### 3.3 The grid
6. One plain list, one routine per row, top to bottom. **No grouping** by life area, and no life-area
   colour bar.
7. Each routine is **numbered** 1, 2, 3 … in small grey, like the Backlog Tasks List.
8. The first column is called **Routine Activities**. I can **drag its right edge** to make it wider or
   narrower so I can read long names. The width is remembered in the browser.
9. With 30+ routines the day header row (M T W … with the dates) and the Routine Activities column **stay
   in place while I scroll**, so I always know which day and which routine a box belongs to.
10. Today's column is light blue, as now. Weekend columns are a light grey, as now.
11. The last columns show, per routine:
    - **Done:** a count first, then the percentage, for example **"10/28 · 36%"**.
    - **Streak:** "🔥 5" for days in a row, the same chip as on Today.
12. **Missed days stay quiet:** an empty box, no red, no warning.
13. Hover buttons on a routine row (each with hover text): ✎ edit name, ⬛ rest days, 🗑 remove from this
    month. Rows can be **dragged** up and down to change the order (instead of the ↑ ↓ buttons).

### 3.4 Rest days (blacking out a box)
14. I can mark a day as **not eligible** for a routine. That box turns **dark grey** (blacked out),
    and is **left out of every count**: the Done column, the summary, the streak and the Dashboard.
    A streak simply jumps over a blacked-out day.
14a. *(Added 15 Dec)* **Done on a rest day anyway?** Click the dark box to tick it. A ticked rest day
    **counts as a done day** (in Done, the summary, the streak and the Dashboard) and shows as a tick with a
    dark ring. Untick it and it is a plain rest day again.
14b. *(Added 15 Dec)* **Every day from the 1st of the month counts and can be ticked**, even for a routine
    added mid-month, because ticks are often filled in later (like a notebook).
15. **One day at a time:** **right-click** a box to black it out; right-click it again to bring it back.
    There is no separate switch for this.
16. **Weekly rest days:** in a routine's ⬛ menu I pick weekdays, for example "Saturday, Sunday". Every
    Saturday and Sunday of that routine is blacked out for this month, and next month starts with the
    same rest days (like the list itself carries over).
17. A blacked-out routine is folded on the Today page into one quiet line, "🌙 2 resting today ▸" *(changed 15 Dec)*;
    open it to tick one done anyway (it then counts).

### 3.4b My Streaks (added 15 Dec)
17a. The streaks card has a "✎ Choose" link. I tick up to **3** routines that matter to me; the card is then
    called **My Streaks** and shows those three, even when a streak is 0. If I choose none, it shows the three
    longest streaks (Best Streaks Now), as before. The choice stays in later months until I change it.
    Stored as `routine.streak_pick` (V15).

### 3.5 Adding and editing
18. The add row is just a box "Add a daily routine" and an **Add** button. The **"No area" drop-down is
    removed** (here and in edit).
19. Next month still starts with this month's list automatically; changes only affect the month shown;
    past ticks are always kept (unchanged rule).

### 3.6 Dashboard
20. The Dashboard shows a **month-by-month analysis** of daily routines: the month's done count and %,
    month after month, and per routine this month against last month, so I can see whether I am improving.
    Blacked-out days are not counted there either.
21. The Dashboard's "Routines by Life Area" chart goes, because routines no longer use life areas.

## 4. Screen sketch

```
Daily Routines for December 2026                              [‹] [📅 Tue 15 Dec 2026] [›]

+--------------------+ +--------------------+ +---------------------+ +---------------------+
| Today              | | This Month         | | Vs November         | | Best Streaks        |
|  (ring) 12 of 30   | | 180/420 done · 43% | | ▲ 6% better         | | 🔥 12 Walk 8,000... |
+--------------------+ +--------------------+ +---------------------+ +---------------------+

+------------------------------------------------------------------------------------------+
| Daily Routines                                                         180/420 done · 43% |
| Routine Activities   ⇔ | T W T F S S M ... T(15) ... 31 |  Done        | Streak         |
| 1. Walk 8,000 steps    | ☑ ☑ ☐ ☑ ☑ ☑ ☐ ... ☐         | 10/31 · 32%  | 🔥 3           |
| 2. Office laptop login | ☑ ☑ ☑ ☑ ■ ■ ☑ ... ☐         | 11/23 · 48%  | 🔥 5           |
|   ... 30+ rows, header and first column stay in place while scrolling ...                |
| [Add a daily routine ...........................................] [Add]                   |
+------------------------------------------------------------------------------------------+
■ = blacked out (rest day), not counted
```

## 5. Look and feel (same theme as every page)
- Blue + white cards, 12px corners, 20px gaps, **3px blue top line** on every card.
- Progress in **teal**; the routines ring stays **green** like on Today and the Month Planner.
- Title Case for headings and buttons, counts right-aligned in card headings ("x/y done · z%").
- Hover text on every icon button.

## 6. Not in this version
- Typing amounts (steps, pages): a tick is enough.
- Grouping, life areas, colours per routine.
- Showing missed days in red, reminders or notifications.
- Un-blacking just one day of a weekly rest day (switch the weekly rest day off instead).

## 7. Data
- New migration **V14**:
  - `routine_month.rest_weekdays` (text, e.g. `SAT,SUN`): weekly rest days for that routine in that month;
    copied when the month carries over.
  - New table `routine_rest_day (routine_id, day)`: single blacked-out days.
  - Both are user data, so undo works on them automatically (no `SKIP` entry).
- `routine.life_area_id` stays in the database (old data is kept) but the screens stop using it.

## 8. Modules touched
- **routines**: rest days, counts (done / eligible days), streaks that jump rest days, carry-over of rest days.
- **planning** (Today page): hide a routine on its rest day. Reads it through `RoutinesApi`.
- **insights** (Dashboard): month-by-month routine analysis that skips rest days; remove the per-area chart.
- **frontend**: `RoutinesPage` split into small parts (summary cards, grid, row, rest-day menu), reusing
  `MonthPicker`, `ProgressRing` and the streak chip.

## 9. How we will know it works
- API tests: an unticked rest day is left out of Done, the month total, the streak and the
  Dashboard, and a ticked rest day counts as done; weekly rest days carry over to next month; Done shows count over eligible days.
- By hand: drag the column wider and reload (width kept); scroll 30+ routines (header and names stay);
  black out a Saturday and see the count change; Today hides that routine on that day.

## 10. Open questions for Ankita
1. ~~Done count~~ Answered: each row counts over the **whole month's** days that count ("10/28"); the
   This Month card also shows "x% of the days so far", and Vs Last Month compares the so-far %.
2. ~~Summary row~~ Answered: keep all 4 cards (Today, This Month, Vs Last Month, Best Streaks).
3. ~~How to black out~~ Answered: right-click only, no switch.
4. ~~Dashboard timing~~ Answered: same pull request as the page.
