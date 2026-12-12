# Month Backlog polish

- **Status:** Draft (being written together with the owner). Header, top card and Month at a Glance are agreed.
- **Date:** 2026-12-11
- **Mockups** (project files, `waypoint/backlog-plan/`):
  - `backlog-v4-normal-month.png`: December, with tasks and one task hovered
  - `backlog-v4-empty-month.png`: January (a future month), with no tasks
  - `backlog-v4-month-picker.png`: the 📅 month calendar, open
  - `backlog-v5-month-at-a-glance.png`: the Month at a Glance calendar, open
  - `backlog-v6-normal-month.png`: ring with "4/15 tasks" inside, % beside the heading
  - `backlog-v6-leftover-show.png`: the left-over card after clicking Show
  - `backlog-v6-after-bring-all.png`: the page right after Bring All into December
  - `backlog-v7-normal-month.png`: **the current agreed page** (December, with tasks, big ring)
  - `backlog-v7-goal-open.png`: a goal in Top 3 Goals clicked open, showing its steps
  - `backlog-v7-month-picker.png`: the 📅 calendar open, with today's date
  - `backlog-v7-empty-month.png`: January, with no tasks and no goals picked yet

## Problem
The Month Backlog page works, but it is hard to read at a glance. Weeks are called "Week 49" or
"Week 53", nothing shows which week is this week, the month has no progress bar, and finished
weeks take as much room as the others. Left-over tasks fill the top of the page and have to be
brought in one at a time. The page also looks different from the Today page we just finished.

## What the user can do when it is done

### 1. Move between months like on Today
- The month is the page title, **big and bold**: **December 2026**. Under it, in small grey text: "Month Backlog".
- Top right: **‹ 📅 Fri 11 Dec 2026 ›**, the same controls as Today's date picker. In the current month the
  button shows **today's date**; in any other month it shows just the month ("📅 Jan 2027").
  - ‹ and › go to the previous and next month.
  - Clicking **📅 Dec 2026** opens a small calendar of 12 months, with ‹ 2026 › to change the year.
    Click a month to jump to it. Under the months: "Today: **Fri 11 Dec 2026**".
  - The "This Month" button goes away. The calendar does its job.

### 2. Rate the month and see how it is going (one top card, like Today's)
One card across the top, split in two by a thin line, the same layout as Today's top strip:

```
+---------------------------------------------------------------------------+
| How was your month? ★★★★☆ Good month  |  (27%)  Month Progress  4 of 15    |
| "Career moved well; health slipped."  |  ring   [6 Not Planned] [2 Left    |
|                                       |         Over] [21 days left]       |
+---------------------------------------------------------------------------+
```

- **Left: "How was your month?"** with 5 stars, exactly like "How was your day?":
  **Rough month, Meh month, Normal month, Good month, Great month**. Click a star to rate,
  click the same star again to clear it.
  - Under the stars: **✎ Add One Line About This Month**, hidden until clicked, like the day note.
    Once saved, the line shows in quotes; click it to edit.
  - A **future month** shows "How will this month go? You can rate this month once it has started."
  - Past months can still be rated, like past days.
- **Right: Month Progress**, a **big teal ring** (about 110px, larger than the Daily Routines ring).
  Inside the ring, large and bold: **"4/15"**, with "tasks done" in small grey text under it.
  The **percentage** sits on the right of the heading in a large bold teal font: **"27%"** done.
- The old Planning Check card is folded into the right side, as three chips under the heading:
  **"6 Not Planned Yet"**, **"2 Unfinished Priorities"** and **"21 days left in December"** (agreed).
  A future month shows "31 days in January". An empty month shows
  "Nothing planned yet. Progress shows here once you add tasks."

### 3. Filter by status
Chips for **All, To Do, In Progress, Done**, plus the **Find a task** box, the same as on the Week page.
No life-area chips.

### 4. Unfinished Top 3 from earlier months
- **Only unfinished Top 3 priorities** count as left-overs: tasks that were in a day's Top 3 in an
  earlier month and are still To Do or In Progress. Other unfinished tasks and activities are not
  shown here; they stay where they are (tasks never move by themselves), and you can still find them
  in their own month.
- They fold into one line: "**2 Unfinished Priorities from November** · Renew passport, ...".
  The card has a **red** top line, the same as the unfinished Top 3 card on the Week page.
  When there are none, the card is not shown at all.
- **Show** (`backlog-v6-leftover-show.png`): the card opens and lists each task with where it came
  from ("Top 3 on Fri 28 Nov"). Each row has three buttons:
  - **→ This Week**: plans it into this week (Dec-Week-2).
  - **→ Backlog**: puts it into December's Backlog Tasks List, not planned yet.
  - **⊘ Drop**: "I decided not to do this".
  The button then says **Hide**, to fold the card again.
- **Bring All into December** (`backlog-v6-after-bring-all.png`): every task on the card moves into
  December's **Backlog Tasks List**, at the top, with a soft amber background for a few seconds and
  the small text "From November · Top 3 on Fri 28 Nov". The red card disappears, the chip count goes
  to zero, and a toast says "2 tasks brought into December's Backlog Tasks List · **Undo**".
  Their status (To Do or In Progress) stays the same; they are no longer in an old day's Top 3.
  One Undo puts them all back.

### 5. Read the weeks easily
- Each week is named **`<Month>-Week-<n> (#W<week number>)`**, with its dates right after it on the
  left. The right side shows only "x of y done". For example:
  - **Dec-Week-1 (#W49)** 30 Nov to 6 Dec
  - **Jan-Week-1 (#W1)** 4 to 10 Jan
  - **Feb-Week-1 (#W5)** 1 to 7 Feb
- A week belongs to the month that holds its **Thursday** (the normal calendar rule, already used by the app).
  So 28 Dec to 3 Jan is **Dec-Week-5 (#W53)**, and January starts with 4 to 10 Jan.
- **This week** has a blue border and a **This Week** badge.
- Each week has a small **teal** progress bar and "x of y done".
- **Every week has an arrow** to hide or show its tasks: ▾ means open, ▸ means hidden.
  A hidden week shows one line: its name, dates and "x of y done". Past weeks start hidden.
  The page remembers what you hid.

### 6. The Backlog Tasks List
- "Not Planned Yet" is renamed **Backlog Tasks List**, with **(Not Yet Planned)** after it in small
  grey text. The count on the right reads "6 tasks".
- The add row is just **[Add a task to the backlog] [Add]**. The life-area drop-down is removed.
- **Life area becomes an optional tag, hidden on screen.** Tags are never shown on the page, in any
  card. Hover a task to see its tag in the hover text ("Book annual health check-up · Tag: Health").
  To add or change it, hover the task and click 🏷 (hover text "Add a tag"). Pick an area from the
  list, or "No Tag" to clear it.
- **Hover buttons** (they appear only when the mouse is over a task; confirmed) on each task: **→ This Week**, **→ Next Week**, 🏷, ✎ (edit) and 🗑 (delete).
  Each button has its own hover text, for example "Plan into Dec-Week-2 (#W50), 7 to 13 Dec".
  For any other week, drag the task onto it.
  When you look at a future month, the two buttons become **→ Week 1** and **→ Week 2** of that month.
  When you look at a past month, they don't show.
- No coloured line on the left of tasks, and no tag pills, anywhere on this page.

### 7. The ⋯ menu
- The **"Plan into week ..."** items are removed. The hover buttons and dragging do this now.
- The menu keeps **Back to Backlog** (for planned tasks) and **Drop This Task**.
- **Drop** and **Delete** stay as two separate actions:
  - **Drop** means "I decided not to do this". The task is hidden from lists but kept, so the
    Dashboard can still count it. Undo brings it back.
  - **Delete** means "this should never have been here" (a typo or a duplicate). The task is removed
    for good, after the 6-second Undo toast.

### 8. Month at a Glance
- A **🗓 Month at a Glance** button sits at the top right, just left of ‹ 📅 Dec 2026 ›
  (hover text "See the whole month as a calendar").
- It opens a **large calendar** over the page (a window with a dark backdrop), titled
  "December 2026 at a Glance". ‹ › inside it change the month; ✕ or Esc closes it.
- **Layout:** one row per week, Mon to Sun. On the left of each row is the week's name and number
  ("Dec-Week-2", "#W50"). Days from the next or previous month are shown greyed out.
- **Each day** shows its date, "x/y" done in the corner, and up to 3 tasks planned for that day:
  - ✓ Done: blue, crossed out
  - ◐ In Progress: green
  - ○ To Do: grey
  - "+2 more" if there are more. Hovering a task shows its full name.
- **Today** has a blue border, a light blue background and a **Today** badge.
- Tasks planned into a week **without a day** show as a small amber chip under the week name ("1 no day").
- **Clicking a day** closes the window and opens that day on the Today page.
- It only shows tasks. Nothing can be moved or edited from here (that stays on the main page).

### 9. Top 3 Goals This Month
A monthly goal can be **one of two kinds** (decided 12 Dec):

```
1. Your own goal (not linked)          2. Linked to an annual goal's milestone
   Monthly goal                           Annual goal: Become a senior engineer
     └─ Steps                               └─ Milestone: Interview-ready  <== Monthly goal
                                                  └─ Steps  (the SAME tasks, no copies)
```

- A card **"Top 3 Goals This Month"** under the top card, on the left (two thirds of the width).
  The count on the right: "4 of 11 steps done". At most **3 goals** a month, of either kind.
- Two buttons at the bottom of the card:
  - **+ Write a Goal**: a one-line box for your own goal, ideally SMART ("Do 10 system design
    questions by 31 Dec"). It has steps only, no milestones.
  - **+ From an Annual Goal**: a list of this year's annual goals with their **unfinished milestones**.
    Pick one; the milestone becomes a monthly goal.
- Each goal shows a blue number circle **1, 2, 3** (like Today's Top 3), its name,
  **"3 of 6 steps · 50%"** and a small teal bar. Drag to change the order.
  A linked goal shows a small 🔗; its hover text says "From annual goal: Become a senior engineer".
- Hover shows ✎ to edit and 🗑 to remove (6-second Undo toast). Removing a linked goal only takes it off
  this month; the milestone and its steps stay on the Annual Goals page.
- **Click a goal** to open it (`backlog-v7-goal-open.png`): its **steps in order**, numbered 1, 2, 3...,
  each with its checkbox and where it is now (Backlog, Dec-Week-2, ...). Done steps are crossed out.
  - **Add the next step for this goal** adds a task at the end. It also goes into December's
    Backlog Tasks List, so you can plan it into a week like any other task.
  - Drag a step to change the order. Click the goal again to close it.
- **Linked goals share their steps with the milestone.** Ticking a step here ticks it on the Annual
  Goals page too, so the annual goal's progress moves. A step added here is added to the milestone.
  When every step is done, Waypoint asks **"Mark this milestone as done?"**. It never does this by itself.
- An unfinished goal stays in its month. It does not move to the next month by itself.
- An empty month says "Write up to three goals for January, or pick a milestone from an annual goal.
  The steps go into the Backlog Tasks List." with both buttons.

### 10. Routines This Month
- A small card on the right of Top 3 Goals: **one dot per day** of the month. Green when every routine
  was done that day, light green when some were, grey when none or not yet. Today has a blue ring.
  The count on the right: "68% kept". Hover a dot to see the date.

### 11. Week celebration
- When every task in a week is done, the week shows **"✓ All Done 🎉"** in green instead of "2 of 2 done".

### 12. Rename "Goals" to "Annual Goals" (whole app)
- The menu item, the page title and any button or link that says "Goals" now says **"Annual Goals"**,
  so it is clear next to the monthly goals. Only words change; the web address and the code names stay the same.

## UI rules taken from the Today page
These follow `docs/design.md`, so this page matches Today and the Week page:
- Page header: the month big and bold, "Month Backlog" small underneath; the picker on the far right.
- Top strip: rating on the left, progress on the right, in one card, like Today.
- **Every card has the 3px blue top line** (the left-over card uses red, for attention).
- Card heading on the left, small grey count on the right ("4 of 15 done", "6 tasks").
- **20px gap** between all cards.
- **Title Case** for the title, card headings and buttons; sentence case for help text.
- Progress (the ring and the week bars) is **teal**. Status colours stay fixed: To Do slate, In Progress green, Done blue.
- **Hover text on every icon button**, including the week arrows and the calendar.
- **Undo and Redo** work for every change on the page.
- Empty cards say what to do next ("No tasks yet. Add what you want to get done in January, then
  drag tasks into weeks.").
- Below 1000px wide, the two columns stack into one.

## Not in this version
- Drag to put the backlog in order.
- Table view with bulk actions.
- Board view with one column per week.
- Extra buttons on an empty month (bring left-overs, pick steps from goals).
- Life-area filter chips.
- "This Month's Focus" line and a My Brain Dump card (looked at, not wanted).
- Copying an unfinished goal into the next month, and AI help to write a SMART monthly goal. Easy to add later.
- Free-text tags. A tag is a life area for now.

## Screens
- `frontend/src/pages/planning/BacklogPage.tsx`, kept small by moving parts into their own files:
  `MonthPicker` (the 📅 calendar), `MonthStrip` (rating + ring), `WeekCard` (one week, with its arrow),
  `TagPicker` (the 🏷 list), `MonthGlance` (the calendar window), `MonthGoals` (Top 3 Goals and their
  steps) and `RoutineDots` (Routines This Month).
- The star rating, the one-line note and the ring are made reusable, so Today and this page share
  the same code (`DayRating` becomes a `StarRating` that takes its labels; `ProgressRing` is pulled
  out of `TodayRoutines`).
- `TaskItem` gets an option to hide the coloured line and to put the tag in the row's hover text.
- `docs/design.md` gets a short "Month Backlog" section in the same pull request.

## Data
- **New migration `V11__month_rating.sql`**: a `month_rating` table, one row per month
  (`month` like `2026-12`, `stars` 1 to 5, an optional one-line `note`, and when it was saved).
  It is user data, so Undo covers it automatically. It goes into backups like every table.
- In the same migration, a **`month_goal`** table: one row per monthly goal
  (`id`, `month`, `title`, `position` 1 to 3, and `milestone_id`, empty for your own goals).
  User data, so Undo covers it.
- A new nullable column **`task.month_goal_id`**: which monthly goal a step belongs to (empty for
  ordinary tasks). A step is an ordinary task in that month's backlog, so it can be planned, ticked,
  moved and undone like any task. Linked goals don't use this column: their steps are simply the
  milestone's tasks, so nothing is stored twice.
- No other new tables or columns. The tag is the life area the task already has. Step order uses the
  task's existing `sort_order`. Routine dots use the routines data that already exists.
- Hidden weeks are remembered in the browser (localStorage), not in the database.

## Modules touched
- **Frontend** for most of it.
- **planning:**
  - Read all tasks with a day in the month, for Month at a Glance (`GET /api/months/{month}/calendar`). Read only.
  - Add, edit, reorder and delete the month's goals (`/api/months/{month}/goals`), at most 3.
    Own goals: steps are tasks with that `month_goal_id`. Linked goals: steps are the milestone's tasks.
    Adding a step creates a task in the month's backlog (under the milestone, for a linked goal).
    Deleting a goal keeps its steps as ordinary tasks (with Undo).
  - Save and read the month rating and note (`PUT /api/months/{month}/rating`, returned with the backlog).
  - Let a task's life area be changed, or cleared, after it is created (today it can only be set when the task is added).
  - One small endpoint to bring all left-overs into a month in one step, so one Undo puts them all back.
- **goals:** two small additions to the public `GoalsApi`, so planning never reaches inside the goals module:
  list this year's goals with their unfinished milestones, and mark a milestone done (after the user says yes).
  Monthly goals themselves live in the planning module, next to the backlog.
- **Frontend wording:** "Goals" becomes "Annual Goals" in `screens.ts` and on the Goals page.
- No other module changes.

## How we will know it works
- API tests: adding, editing, reordering and deleting month goals (a 4th is refused); a goal's steps
  and "x of y" count; adding a step puts it in the month's backlog; deleting a goal keeps its steps;
  a linked goal shows the milestone's tasks, ticking one changes the annual goal's progress, and
  removing the linked goal leaves the milestone untouched; the month calendar returns each task on its day (including the greyed days of next/previous month); rating a month, clearing the rating, saving the month note; changing and clearing a task's life area; bringing all left-overs into a month, then Undo.
- By hand: write 2 goals and link 1 milestone, open one, add a step and see it in the Backlog Tasks List, tick it and see
  "x of y" and the % change; open Month at a Glance, check today is highlighted, change month inside it, click a day;
  rate the month and add a note, then reload; go to other months with ‹ ›, and jump to a month with the calendar; hover a task and plan
  it into This Week and Next Week; add and clear a tag; filter by status; hide and show each week, then
  reload the page; Bring All; drop a task, then delete one, and Undo both; check an empty month and a
  future month.
- Type-check (`npx tsc -b`) and backend tests pass.

## Open questions
None. Monthly goals have no milestones (decided 12 Dec).
