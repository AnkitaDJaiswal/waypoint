# Month Backlog polish

- **Status:** Draft (being written together with the owner)
- **Date:** 2026-12-11
- **Mockups** (project files, `waypoint/backlog-plan/`):
  - `backlog-v4-normal-month.png`: December, with tasks and one task hovered
  - `backlog-v4-empty-month.png`: January (a future month), with no tasks
  - `backlog-v4-month-picker.png`: the 📅 month calendar, open
  - `backlog-v5-month-at-a-glance.png`: the Month at a Glance calendar, open
  - `backlog-v6-normal-month.png`: ring with "4/15 tasks" inside, % beside the heading
  - `backlog-v6-leftover-show.png`: the left-over card after clicking Show
  - `backlog-v6-after-bring-all.png`: the page right after Bring All into December
  - `backlog-v6-more-ideas.png`: extra ideas A to E (not agreed yet)

## Problem
The Month Backlog page works, but it is hard to read at a glance. Weeks are called "Week 49" or
"Week 53", nothing shows which week is this week, the month has no progress bar, and finished
weeks take as much room as the others. Left-over tasks fill the top of the page and have to be
brought in one at a time. The page also looks different from the Today page we just finished.

## What the user can do when it is done

### 1. Move between months like on Today
- The month is the page title, **big and bold**: **December 2026**. Under it, in small grey text: "Month Backlog".
- Top right: **‹ 📅 Dec 2026 ›**, the same controls as Today's date picker.
  - ‹ and › go to the previous and next month.
  - Clicking **📅 Dec 2026** opens a small calendar of 12 months, with ‹ 2026 › to change the year.
    Click a month to jump to it.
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
- **Right: Month Progress**, a **teal ring** like the Daily Routines ring. Inside the ring:
  **"4/15"** with the small word "tasks" under it. The **percentage** ("27% done", teal) sits on the
  right of the heading.
- The old Planning Check card is folded into the right side, as three chips under the heading:
  **Not Planned**, **Unfinished Top 3** and **"21 days left in December"** (agreed: keep it).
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
- They fold into one line: "**2 Unfinished Top 3 Priorities from November** · Renew passport, ...".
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

## More ideas (suggested, not agreed yet)
Shown in `backlog-v6-more-ideas.png` with orange letters. Pick any; the rest go to "Not in this version".
- **A. This Month's Focus**: one line under the rating, set at the start of the month
  ("This Month's Focus: Get interview-ready"). The rating looks back; the focus looks ahead.
- **B. Goals This Month**: the goals that have tasks this month, each with "x of y" and a small teal bar.
  Click a goal to open it.
- **C. Routines This Month**: one dot per day (full green when every routine was done, light green when
  some were), today outlined in blue, and "68% kept".
- **D. My Brain Dump**: how many thoughts are waiting to be sorted, the newest two, and a link to open it.
- **E. Week celebration**: when every task in a week is done, the week shows "✓ All Done 🎉" in green.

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
- Free-text tags. A tag is a life area for now.

## Screens
- `frontend/src/pages/planning/BacklogPage.tsx`, kept small by moving parts into their own files:
  `MonthPicker` (the 📅 calendar), `MonthStrip` (rating + ring), `WeekCard` (one week, with its arrow),
  `TagPicker` (the 🏷 list) and `MonthGlance` (the calendar window).
- The star rating, the one-line note and the ring are made reusable, so Today and this page share
  the same code (`DayRating` becomes a `StarRating` that takes its labels; `ProgressRing` is pulled
  out of `TodayRoutines`).
- `TaskItem` gets an option to hide the coloured line and to put the tag in the row's hover text.
- `docs/design.md` gets a short "Month Backlog" section in the same pull request.

## Data
- **New migration `V11__month_rating.sql`**: a `month_rating` table, one row per month
  (`month` like `2026-12`, `stars` 1 to 5, an optional one-line `note`, and when it was saved).
  It is user data, so Undo covers it automatically. It goes into backups like every table.
- No other new tables or columns. The tag is the life area the task already has.
- Hidden weeks are remembered in the browser (localStorage), not in the database.

## Modules touched
- **Frontend** for most of it.
- **planning:**
  - Read all tasks with a day in the month, for Month at a Glance (`GET /api/months/{month}/calendar`). Read only.
  - Save and read the month rating and note (`PUT /api/months/{month}/rating`, returned with the backlog).
  - Let a task's life area be changed, or cleared, after it is created (today it can only be set when the task is added).
  - One small endpoint to bring all left-overs into a month in one step, so one Undo puts them all back.
- No other module changes.

## How we will know it works
- API tests: the month calendar returns each task on its day (including the greyed days of next/previous month); rating a month, clearing the rating, saving the month note; changing and clearing a task's life area; bringing all left-overs into a month, then Undo.
- By hand: open Month at a Glance, check today is highlighted, change month inside it, click a day;
  rate the month and add a note, then reload; go to other months with ‹ ›, and jump to a month with the calendar; hover a task and plan
  it into This Week and Next Week; add and clear a tag; filter by status; hide and show each week, then
  reload the page; Bring All; drop a task, then delete one, and Undo both; check an empty month and a
  future month.
- Type-check (`npx tsc -b`) and backend tests pass.

## Open questions
None right now. Add anything here while we review.
