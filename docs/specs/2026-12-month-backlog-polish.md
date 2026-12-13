# Month Backlog page: redesign

- **Replaced by:** [2026-12-month-planner.md](2026-12-month-planner.md) (two tabs, new names). This page records what PR #14 built.
- **Status:** Agreed 12 Dec 2026 ("All good, go ahead"); built on branch `claude/project-thread-vbwjm1`
- **Started:** 2026-12-11 · **Last change:** 2026-12-12
- **Mockups** (project files, `waypoint/month-backlog-plan/`; older rounds in `earlier-rounds/`):
  - `backlog-v7-normal-month.png`: the whole page, December, with tasks
  - `backlog-v7-goal-open.png`: a monthly goal clicked open, showing its steps
  - `backlog-v7-month-picker.png`: the 📅 month calendar, open
  - `backlog-v7-empty-month.png`: January, a future month with nothing in it yet
  - `backlog-v7-leftover-show.png`: the Unfinished Priorities card after clicking Show
  - `backlog-v7-after-bring-all.png`: the page right after Bring All into December
  - `backlog-v5-month-at-a-glance.png`: the Month at a Glance calendar, open

## 1. Problem
The Month Backlog page works, but it is hard to read at a glance. Weeks are called "Week 49" or
"Week 53", nothing shows which week is this week, the month has no progress, and finished weeks take
as much room as the others. Old tasks fill the top of the page and have to be moved one at a time.
There is no place to set goals for the month. The page also looks different from the Today page.

## 2. The page, top to bottom

```
+--------------------------------------------------------------------------------+
| December 2026 (big, bold)          [🗓 Month at a Glance] [‹] [📅 Fri 11 Dec] [›] |
| Month Backlog (small, grey)                                                    |
+--------------------------------------------------------------------------------+
| How was your month? ★★★★☆ Good month  |  ( 4/15 )  Month Progress      27% done |
| "Career moved well; health slipped."  |  ( ring )  [6 Not Planned Yet]         |
|                                       |            [2 Unfinished Priorities]   |
|                                       |            [21 days left in December]  |
+--------------------------------------------------------------------------------+
[All] [To Do] [In Progress] [Done]  [Find a task]
+------------------------------------------------------+  +----------------------+
| Top 3 Goals This Month              4 of 11 tasks    |  | Routines This Month  |
| (1) Interview-ready by March 🔗   3 of 6 · 50%  ▸    |  | ● ● ● ○ ● ● ...      |
| (2) Get fit                       1 of 3 · 33%  ▸    |  |            68% kept  |
| (3) Secure the family             0 of 2 ·  0%  ▸    |  |                      |
| [+ Write a Goal] [+ From an Annual Goal]             |  |                      |
+------------------------------------------------------+  +----------------------+
+--------------------------------------------------------------------------------+
| 2 Unfinished Priorities from November · ...      [Show] [Bring All into December]|
+--------------------------------------------------------------------------------+
+--------------------------------------+  +--------------------------------------+
| Backlog Tasks List (Not Yet Planned) |  | ▸ Dec-Week-1 (#W49) 30 Nov to 6 Dec  |
|   task      (hover: → This Week,     |  |                       ✓ All Done 🎉  |
|              → Next Week, 🏷, ✎, 🗑) |  | ▾ Dec-Week-2 (#W50) 7 to 13 Dec      |
|   [Add a task to the backlog] [Add]  |  |   [This Week]  teal bar   2 of 4 done|
+--------------------------------------+  | ▾ Dec-Week-3 ...                     |
                                          +--------------------------------------+
```

## 3. What each part does

### 3.1 Header and month picker
- The month is the page title, **big and bold**: "December 2026". Under it, small and grey: "Month Backlog".
- Top right, from left to right: **🗓 Month at a Glance** (see 3.9), then **‹ 📅 Fri 11 Dec 2026 ›**,
  the same controls as Today's date picker.
  - ‹ and › go to the previous and next month.
  - In the current month the 📅 button shows **today's date**. In other months it shows only the month ("📅 Jan 2027").
  - Clicking 📅 opens a small calendar of 12 months, with ‹ 2026 › to change the year. Click a month to
    jump to it. Under the months: "Today: **Fri 11 Dec 2026**".
  - The old "This Month" button goes away.

### 3.2 Top card: rating and progress
One card across the top, split in two by a thin line, the same layout as Today's top card.
- **Left: "How was your month?"** with 5 stars, exactly like "How was your day?":
  Rough month, Meh month, Normal month, Good month, **Great month**. Click a star to rate; click it
  again to clear.
  - Under the stars: **✎ Add One Line About This Month**, hidden until clicked. Once saved, the line
    shows in quotes; click it to edit.
  - A future month shows "How will this month go? You can rate this month once it has started."
  - Past months can still be rated.
- **Right: Month Progress.**
  - A **big teal ring** (about 110px). Inside, large and bold: **"4/15"**, with "tasks done" small underneath.
  - On the far right of the heading, in a large bold teal font: **"27% done"**.
  - Three chips under the heading: **"6 Not Planned Yet"**, **"2 Unfinished Priorities"** and
    **"21 days left in December"**. A future month shows "31 days in January".
  - An empty month shows "Nothing planned yet. Progress shows here once you add tasks."

### 3.3 Status filter
Chips **All, To Do, In Progress, Done** and a **Find a task** box, the same as the Week page.
They filter the Backlog Tasks List and the weeks. No life-area chips.

### 3.4 Top 3 Goals This Month
Monthly goals are their own thing. A monthly goal can be **one of two kinds**:

```
1. My own goal                    2. Linked to an annual goal's milestone
   Monthly goal                      Annual goal: Become a senior engineer
     └─ Steps                          └─ Milestone: Interview-ready   <== Monthly goal
                                             └─ Steps  (the SAME tasks, no copies)
```

- The card sits under the top card, on the left (two thirds of the width).
  The count on the right: "4 of 11 tasks done". At most **3 goals** a month, of either kind.
- Two buttons at the bottom of the card (greyed out when there are already 3 goals):
  - **+ Write a Goal**: a one-line box for my own goal, ideally SMART
    ("Do 10 system design questions by 31 Dec"). It has steps only, no milestones.
  - **+ From an Annual Goal**: a list of this year's annual goals with their unfinished milestones.
    Pick one; that milestone becomes a monthly goal.
- Each goal shows a blue number circle **1, 2, 3**, its name, **"3 of 6 tasks · 50%"** (12 Dec: the owner chose "tasks" over "steps" on screen) and a small
  teal bar. Drag to change the order. A linked goal shows a small 🔗; its hover text says
  "From annual goal: Become a senior engineer".
- Hover a goal for ✎ (edit) and 🗑 (remove, with a 6-second Undo toast). Removing a linked goal takes it
  off this month, and all its tasks in that month leave it (backlog, weeks, days and Top 3, done ones too;
  12 Dec, owner's ask). They stay under the milestone on the Annual Goals page; linking it again brings them back.
- **Click a goal** to open it: its **steps in order**, numbered 1, 2, 3..., each with a checkbox and
  where it is now (Backlog, Dec-Week-2, ...). Done steps are crossed out.
  - **Add the next task for this goal** adds a step at the end. It also goes into December's
    Backlog Tasks List, so it can be planned into a week like any other task.
  - Drag a step to change the order. Click the goal again to close it.
- **Linked goals share their steps with the milestone.** Ticking a step here ticks it on the Annual
  Goals page too, so the annual goal's progress moves. A step added here is added to the milestone.
  When every step is done, Waypoint asks **"Mark this milestone as done?"**. It never does this by itself.
- A goal with all steps done shows "✓ Done" in green.
- An unfinished goal stays in its month. It does not move to the next month by itself.
- An empty month says "Write up to three goals for January, or pick a milestone from an annual goal.
  The steps go into the Backlog Tasks List.", with both buttons.

### 3.5 Routines This Month
A small card on the right of Top 3 Goals: **one dot per day** of the month. Green when every routine
was done that day, light green when some were, grey when none or not yet. Today has a blue ring.
The count on the right: "68% kept". Hover a dot to see the date.

### 3.6 Unfinished Priorities from earlier months
- **Only unfinished Top 3 priorities** show here: tasks that were in a day's Top 3 in an earlier month
  and are still To Do or In Progress. Other unfinished tasks stay where they are (tasks never move by
  themselves) and can be found in their own month.
- The card is one line: "**2 Unfinished Priorities from November** · Renew passport, ...", with a
  **red** top line, like the unfinished Top 3 card on the Week page. With none, the card is hidden.
- **Show** opens the list. Each task shows where it came from ("Top 3 on Fri 28 Nov") and three buttons:
  **→ This Week**, **→ Backlog** (into this month's Backlog Tasks List) and **⊘ Drop**. The button then
  says **Hide**.
- **Bring All into December** moves every task on the card to the top of the Backlog Tasks List, with a
  soft amber background for a few seconds and the small text "From November · Top 3 on Fri 28 Nov".
  The card disappears, the chip goes to zero, and a toast says
  "2 tasks brought into December's Backlog Tasks List · **Undo**". Their status stays the same.
  One Undo puts them all back.

### 3.7 Backlog Tasks List
- Title: **Backlog Tasks List**, with **(Not Yet Planned)** after it in small grey text. Count on the right: "6 tasks".
- Add row: **[Add a task to the backlog] [Add]**. No life-area drop-down.
- **Hover buttons** appear only when the mouse is over a task: **→ This Week**, **→ Next Week**,
  🏷 (tag), ✎ (edit) and 🗑 (delete). Each has hover text, e.g. "Plan into Dec-Week-2 (#W50), 7 to 13 Dec".
  For any other week, drag the task onto it. In a future month the two buttons become
  **→ Week 1** and **→ Week 2**; in a past month they don't show.
- **Tags are never shown on the page.** A task's tag (its life area) shows only in its hover text:
  "Book annual health check-up · Tag: Health". 🏷 opens a short list of areas, plus "No Tag".
- No coloured line on the left of any task on this page.
- **The ⋯ menu** keeps only **Back to Backlog** (for planned tasks) and **Drop This Task**.
  The "Plan into week ..." items are removed.
- **Drop vs Delete:**
  - **Drop** = "I decided not to do this". Hidden from lists but kept, so the Dashboard still counts it.
  - **Delete** = "this should never have been here" (a typo or a duplicate). Gone for good after the
    6-second Undo toast.

### 3.8 Weeks
- Each week is named **`<Mon>-Week-<n> (#W<number>)`**, with its dates right after, on the left.
  The right side shows only "x of y done". Examples: **Dec-Week-1 (#W49)** 30 Nov to 6 Dec,
  **Jan-Week-1 (#W1)** 4 to 10 Jan, **Feb-Week-1 (#W5)** 1 to 7 Feb.
- A week belongs to the month that holds its **Thursday** (the usual calendar rule, already used by the
  app). So 28 Dec to 3 Jan is Dec-Week-5 (#W53).
- **This week** has a blue border and a **This Week** badge.
- Each week has a small **teal** progress bar.
- **Every week has an arrow**: ▾ open, ▸ hidden. A hidden week is one line. Past weeks start hidden.
  The page remembers what was hidden.
- When every task in a week is done, it shows **"✓ All Done 🎉"** in green.
- Drag a task onto a week to plan it there.

### 3.9 Month at a Glance
- The **🗓 Month at a Glance** button (hover text "See the whole month as a calendar") opens a large
  calendar over the page, titled "December 2026 at a Glance". ‹ › change the month; ✕ or Esc closes it.
- One row per week, Mon to Sun, with the week's name and number on the left. Days of the next or
  previous month are greyed out.
- Each day shows its date, "x/y" done, and up to 3 tasks: ✓ Done (blue, crossed out),
  ◐ In Progress (green), ○ To Do (grey), then "+2 more". Hover a task for its full name.
- **Today** has a blue border, a light blue background and a **Today** badge.
- Tasks planned into a week without a day show as an amber chip under the week name ("1 no day").
- Clicking a day opens it on the Today page. Nothing can be edited here.

### 3.10 "Goals" becomes "Annual Goals" (whole app)
The menu item, the page title and any button or link that says "Goals" now says **"Annual Goals"**.
Only words change; web addresses and code names stay the same.

## 4. Look and feel: one theme for the whole app
This page uses **the same theme as every other page**: the same colours, fonts, card style, spacing,
buttons and wording rules, all from `docs/design.md` and the shared CSS variables in `styles.css`.
No new colours are added just for this page. Anything new that this page introduces (the big month
title, the big teal ring, the week arrows, number circles for goals) is written into `docs/design.md`
in the same pull request, so other pages can use it the same way.

- Every card has the **3px blue top line**; the Unfinished Priorities card uses **red**.
- Card heading on the left, small grey count on the right.
- **20px gap** between all cards.
- **Title Case** for titles, headings and buttons; sentence case for help text.
- Progress is **teal** (the ring, goal bars, week bars). Status colours stay fixed:
  To Do slate, In Progress green, Done blue.
- **Hover text on every icon button**, including the week arrows and the calendar.
- **Undo and Redo** for every change on the page.
- Empty cards say what to do next.
- Below 1000px wide, the two columns stack into one.

## 5. Not in this version
- Drag to put the Backlog Tasks List in order.
- Table view with bulk actions; Board view with one column per week.
- Life-area filter chips; free-text tags (a tag is a life area for now).
- "This Month's Focus" line and a My Brain Dump card (looked at, not wanted).
- Copying an unfinished monthly goal into the next month; AI help to write a SMART monthly goal.

## 6. How it will be built (for Claude; the owner can skip this part)

### Screens
- `BacklogPage.tsx` stays small by moving parts into their own files: `MonthPicker`, `MonthStrip`
  (rating + ring), `MonthGoals`, `RoutineDots`, `UnfinishedPriorities`, `WeekCard`, `TagPicker`, `MonthGlance`.
- Shared with Today: `DayRating` becomes `StarRating` (takes its labels), and `ProgressRing` is pulled out
  of `TodayRoutines`.
- `TaskItem` gets options to hide the coloured line and to put the tag in the hover text.
- `docs/design.md` gets a short "Month Backlog" section in the same pull request.

### Data (one new migration, `V11__month_planning.sql`)
- `month_rating`: one row per month (`month` like `2026-12`, `stars` 1 to 5, saved time).
- `month_note`: the one line about the month, in its own table, the same way `day_note` sits beside `day_rating`.
- `month_goal`: one row per monthly goal (`id`, `month`, `title`, `position` 1 to 3, `milestone_id`
  empty for own goals).
- New nullable column `task.month_goal_id`: the own goal a step belongs to. Linked goals don't use it;
  their steps are the milestone's tasks, so nothing is stored twice.
- All of it is user data, so Undo covers it and it goes into backups. Step order uses the existing
  `sort_order`. Routine dots use the existing routines data. Hidden weeks are kept in the browser.

### Modules
- **planning:** month calendar (`GET /api/months/{month}/calendar`, read only); month goals
  (`/api/months/{month}/goals`, at most 3); month rating and note (`PUT /api/months/{month}/rating`);
  change or clear a task's life area; bring all unfinished priorities into a month in one step;
  unfinished priorities = earlier days' Top 3 that are still open.
- **goals:** two small additions to the public `GoalsApi`: look up milestones by id, and list this year's
  goals with their unfinished milestones. Marking a milestone done (only after the user says yes) uses the
  existing `/api/milestones/{id}/done`. Planning never reaches inside goals.
- **Frontend wording:** "Goals" becomes "Annual Goals" in `screens.ts` and on the goals page.

### Tests
- API tests: month goals (add, edit, reorder, delete, a 4th is refused); steps and "x of y"; a step lands
  in the month's backlog; deleting a goal keeps its steps; linked goals show the milestone's tasks and
  move the annual goal's progress, and removing one leaves the milestone untouched; month calendar;
  month rating and note; task tag change; unfinished priorities lists only open Top 3 tasks; Bring All,
  then Undo.
- By hand: each part of section 3, in a current, a future and an empty month.
- `npx tsc -b` and the backend tests pass.

## 7. Open questions
None right now.
