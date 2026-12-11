# Month Backlog polish

- **Status:** Draft
- **Date:** 2026-12-11
- **Mockups:** `option-1-plan-v2.png` (normal month) and `option-1-empty-month-v2.png` (empty month), in the project files under `waypoint/backlog-plan/`

## Problem
The Month Backlog page works, but it is hard to read at a glance. Weeks are called "Week 49" or
"Week 53", nothing shows which week is this week, the month has no progress bar, and finished
weeks take as much room as the others. Left-over tasks fill the top of the page and have to be
brought in one at a time.

## What the user can do when it is done
1. **See how the month is going.** A teal **Month Progress** card at the top shows "x of y done"
   and a bar with Done, In Progress and To Do. Next to it, a **Planning Check** card shows how many
   tasks are not planned yet, how many are left over, and how many days are left in the month.
2. **Plan a task with one click.** Hovering over a task in Not Planned Yet shows small buttons:
   **→ This Week**, **→ Next Week**, edit (✎) and delete (🗑). Each one has hover text, for example
   "Plan into Week 2 (7 to 13 Dec)". For any other week, drag the task onto it.
3. **Filter by status.** Chips for All, To Do, In Progress and Done, plus the Find box, the same as
   on the Week page. (No life-area chips.)
4. **Deal with left-overs in one go.** Left-over tasks from earlier months fold into one line:
   "2 tasks left over from November · Renew passport, ...". **Show** opens the list, and
   **Bring All into December** moves them all at once. Each task can still be moved or dropped on its own.
5. **Read the weeks easily.**
   - Weeks are named **Week 1 to Week 5** of the month, with their dates ("Week 2 · 7 to 13 Dec").
   - This week has a blue top line and a **This Week** badge.
   - Each week has a small teal progress bar and "x of y done".
   - **Every week has an arrow (▾ / ▸)** to hide or show its tasks. A hidden week shows one line:
     its name, dates and "x of y done". Past weeks start hidden. The page remembers what you hid.

### Smaller changes agreed
- **Remove the coloured line** on the left of every task on this page.
- **Remove the "Plan into week ..." items from the ⋯ menu.** The hover buttons and dragging do this
  now. The menu keeps **Back to Backlog** (for planned tasks) and **Drop This Task**.
- **Drop and Delete stay as two separate actions**:
  - **Drop** means "I decided not to do this". The task is hidden from lists but kept, so the
    Dashboard can still count it. Undo brings it back.
  - **Delete** means "this should never have been here" (a typo or a duplicate). The task is removed
    for good, after the 6-second Undo toast.

## Not in this version
- Drag to put the backlog in order (idea 6).
- Table view with bulk actions (idea 7).
- Board view with one column per week (idea 8).
- The new empty-month buttons (idea 9). The empty month only gets the new cards and week names.
- Life-area filter chips.

## Screens
Only `frontend/src/pages/planning/BacklogPage.tsx` (plus a small `MonthProgress` card and a
`WeekCard` component if that keeps the page small). Layout, from `option-1-plan-v2.png`:

```
+------------------------------+  +------------------------------+
| Month Progress  4 of 15 done |  | Planning Check  9 of 15 in a |
| [teal bar .........]         |  | 6 Not Planned · 2 Left Over  |
+------------------------------+  +------------------------------+
 [All] [To Do] [In Progress] [Done]  [Find a task]
+----------------------------------------------------------------+
| 2 tasks left over from November      [Show] [Bring All into ..]|
+----------------------------------------------------------------+
+------------------------------+  +------------------------------+
| Not Planned Yet      6 tasks |  | ▸ Week 1  30 Nov-6 Dec  2/2  |
|  task  (hover: → This Week,  |  | ▾ Week 2  This Week     2/4  |
|         → Next Week, ✎, 🗑)  |  |   [teal bar]  tasks ...      |
|  [Add a task to this month]  |  | ▾ Week 3 ...                 |
+------------------------------+  +------------------------------+
```

The design guide (`docs/design.md`) gets one new line about the Month Backlog in the same pull request.

## Data
None. No new tables or columns. Hidden weeks are remembered in the browser (localStorage), not in the database.

## Modules touched
- **Frontend only** for most of it.
- **planning:** maybe one small endpoint to "bring all left-overs into this month" in one step, so
  one Undo puts them all back. Otherwise the screen moves them one by one.
- No other module changes.

## How we will know it works
- API test (if we add the endpoint): bringing all left-overs moves them into the month, and Undo puts them back.
- By hand: hover a task and plan it into This Week and Next Week; filter by status; hide and show
  each week and reload the page; Bring All; drop a task, then delete one, and Undo both; check the empty month.
- Type-check (`npx tsc -b`) and backend tests pass.

## Open questions
1. When you look at a **future month** (say January), "This Week" isn't in it. Should the two hover
   buttons be **→ Week 1** and **→ Week 2** of that month instead? (Suggested: yes.)
2. With the coloured line gone, should each task still show its **life area as small grey text**
   under the title, as in the mockup, or nothing at all?
3. Should the **"16 days left in December"** chip stay in Planning Check?
