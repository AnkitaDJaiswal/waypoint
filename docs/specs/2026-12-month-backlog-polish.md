# Month Backlog polish

- **Status:** Draft (being written together with the owner)
- **Date:** 2026-12-11
- **Mockups** (project files, `waypoint/backlog-plan/`):
  - `backlog-v3-normal-month.png`: December, with tasks, the month calendar open and one task hovered
  - `backlog-v3-empty-month.png`: January, with no tasks

## Problem
The Month Backlog page works, but it is hard to read at a glance. Weeks are called "Week 49" or
"Week 53", nothing shows which week is this week, the month has no progress bar, and finished
weeks take as much room as the others. Left-over tasks fill the top of the page and have to be
brought in one at a time. The page also looks different from the Today page we just finished.

## What the user can do when it is done

### 1. Move between months like on Today
- The page title is **Month Backlog**. Under it, the month in bold: **December 2026**.
- Top right: **‹ 📅 Dec 2026 ›**, the same controls as Today's date picker.
  - ‹ and › go to the previous and next month.
  - Clicking **📅 Dec 2026** opens a small calendar of 12 months, with ‹ 2026 › to change the year.
    Click a month to jump to it.
  - The "This Month" button goes away. The calendar does its job.

### 2. See how the month is going
- **Month Progress** card: "x of y done" on the right, and a **teal** bar with Done, In Progress and To Do.
- **Planning Check** card: "x of y in a week" on the right, and three chips:
  **Not Planned**, **Left Over** and **"21 days left in December"** (agreed: keep it).

### 3. Filter by status
Chips for **All, To Do, In Progress, Done**, plus the **Find a task** box, the same as on the Week page.
No life-area chips.

### 4. Deal with left-overs in one go
Left-over tasks from earlier months fold into one line:
"**2 Tasks Left Over from November** · Renew passport, ...".
- **Show** opens the list. Each task can still be moved or dropped on its own.
- **Bring All into December** moves them all at once.
- The card has a **red** top line, because it needs attention, the same as the unfinished Top 3 card on the Week page.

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
- "Not Planned Yet" is renamed **Backlog Tasks List**. The count on the right reads "6 tasks".
- The add row is just **[Add a task to the backlog] [Add]**. The life-area drop-down is removed.
- **Life area becomes an optional tag, hidden on screen.** Tags are never shown on the page, in any
  card. Hover a task to see its tag in the hover text ("Book annual health check-up · Tag: Health").
  To add or change it, hover the task and click 🏷 (hover text "Add a tag"). Pick an area from the
  list, or "No Tag" to clear it.
- **Hover buttons** on each task: **→ This Week**, **→ Next Week**, 🏷, ✎ (edit) and 🗑 (delete).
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

## UI rules taken from the Today page
These follow `docs/design.md`, so this page matches Today and the Week page:
- Bold page header: title, then the month in bold underneath; the picker on the far right.
- **Every card has the 3px blue top line** (the left-over card uses red, for attention).
- Card heading on the left, small grey count on the right ("4 of 15 done", "6 tasks").
- **20px gap** between all cards.
- **Title Case** for the title, card headings and buttons; sentence case for help text.
- Progress bars are **teal**. Status colours stay fixed: To Do slate, In Progress green, Done blue.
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
- Free-text tags. A tag is a life area for now.

## Screens
- `frontend/src/pages/planning/BacklogPage.tsx`, kept small by moving parts into their own files:
  `MonthPicker` (the 📅 calendar), `MonthProgressCards`, `WeekCard` (one week, with its arrow),
  and `TagPicker` (the 🏷 list).
- `TaskItem` gets an option to hide the coloured line and to put the tag in the row's hover text.
- `docs/design.md` gets a short "Month Backlog" section in the same pull request.

## Data
- No new tables or columns. The tag is the life area the task already has.
- Hidden weeks are remembered in the browser (localStorage), not in the database.

## Modules touched
- **Frontend** for most of it.
- **planning:**
  - Let a task's life area be changed, or cleared, after it is created (today it can only be set when the task is added).
  - One small endpoint to bring all left-overs into a month in one step, so one Undo puts them all back.
- No other module changes.

## How we will know it works
- API tests: changing and clearing a task's life area; bringing all left-overs into a month, then Undo.
- By hand: go to other months with ‹ ›, and jump to a month with the calendar; hover a task and plan
  it into This Week and Next Week; add and clear a tag; filter by status; hide and show each week, then
  reload the page; Bring All; drop a task, then delete one, and Undo both; check an empty month and a
  future month.
- Type-check (`npx tsc -b`) and backend tests pass.

## Open questions
None right now. Add anything here while we review.
