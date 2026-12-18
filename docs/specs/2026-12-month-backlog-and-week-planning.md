# Month Backlog and Week Planning tabs

- **Status:** Agreed
- **Date:** 2026-12-18
- **Mockups:** project files `waypoint/backlog-split-tabs/` (L2, round-3 columns, round-8 Week Planning)

## Problem
The Backlog Planning tab does two jobs at once: keeping the month's task list, and planning weeks.
With both on one screen, the list feels squeezed, the hover "→ This Week / → Next Week" buttons look
messy, and planning has no room for the days. The owner wants one page just for the list (like the
backlog pages of her notebook) and one page just for planning a week.

## What the user can do when it is done
- I see three tabs on the Month Planner: **🎯 Goal Setting | Month Backlog | Week Planning**.
  Month Backlog has a numbered-list icon (1-2-3, red/blue/yellow) and Week Planning a "WEEK" calendar icon,
  both drawn as small SVGs in our own style.
- **Month Backlog** (list only, no planning):
  - I see my whole compact list in 3 columns, numbered 1..N like the notebook.
  - Each task has a **status icon** in front: ○ To Do, ◐ In Progress (green), ✓ Done (blue), ✕ Cancelled (red).
    Hover shows the word. Clicking the icon changes the status.
  - A task already in a week stays light yellow with a small "Week 3" tag.
  - I can **Show** All / To Do / In Progress / Done / Cancelled (as today).
  - I can **Sort**: *List Order* (notebook pages), *Status* (4 columns: To Do, In Progress, Done, Cancelled)
    or *Week* (one column per week that has tasks, plus "Not Planned Yet"). Each column shows its count.
  - **Numbers never change**: a task keeps its list number in every view.
  - I still add tasks at the bottom, open the earlier-months red bar, and use the ··· menu.
  - No hover planning buttons. Edit, tag and delete stay in the ··· menu (and double-click to edit).
- **Week Planning** (one week at a time, ‹ › to move):
  - Header: week name, dates, This Week / Past / Next badge, "x of y done" with the teal bar, more space above it.
  - Top row, two boxes of the **same fixed size** (5 rows tall): **Week Top 5 Priorities** (blue circles 1-5)
    and **Other Important Tasks (If Time Permits)** numbered 1, 2, 3. The Other box scrolls past 5 rows.
  - Below: **Days** Monday to Sunday **side by side across the full width**, today ringed in blue.
    Days show status icons only (no priority numbers). Filter: **All Tasks | Week Top 5 | Day's Top 3**.
    Day's Top 3 = what I chose on the Today page that day (from the Top 5 or a new task); view only here.
  - A **☰ Pick From Backlog (N)** button opens a side panel with the backlog tasks not in any week yet
    (To Do and In Progress, with their list numbers). I tick some and press **→ Top 5** or **→ Other Tasks**,
    or drag one straight onto a day.
  - Still here from before: the red carry line for tasks not finished in earlier weeks
    ("→ Carry to This Week / Leave in Backlog") as a slim line above the two boxes; past weeks show
    "↪ Carried to Week N"; the "N tasks have no day yet" line under the days.
- Same status icons on both tabs.

## Not in this version
- No Top 5 / All Tasks switch in the Week Planning header (replaced by the Days filter).
- No backlog list on the Week Planning page (only the Pick From Backlog panel).
- The ⤢ "open week big" window and the ☰ week-box toggle go away (Week Planning replaces them).
- Choosing a day's Top 3 stays on the Today page.

## Screens
```
Month Backlog                                  Week Planning
+------------------------------------------+   +--------------------------------------------------+
| red bar: 5 tasks open from earlier months |   | ‹ › Dec-Week-3 – Tasks #W51 14 to 20 Dec  ☰ Pick |
| Backlog Tasks List      17/36 planned     |   | [ Week Top 5 Priorities ] [ Other Important ... ] |
| Show [All|To Do|...]  Sort [List|Status|Wk]|   | Days  [All Tasks|Week Top 5|Day's Top 3]         |
| 1. ○ task     | 14. ○ task | 27. ✓ task   |   | Mon | Tue | Wed | Thu | Fri | Sat | Sun           |
| 2. ◐ task Wk3 | ...        | ...          |   | ○ … | ◐ … | ✓ … | ○ … | ◐ … | ○ … | Nothing       |
| [Add a task to December's list] [Add Task]|   | 2 tasks of this week have no day yet             |
+------------------------------------------+   +--------------------------------------------------+
```
URLs: `/month?tab=goals`, `/month?tab=backlog`, `/month?tab=week&week=2026-W51`. The old `tab=plan` opens Month Backlog.

## Data
None. No new tables or columns: everything uses `task.list_order`, `plannedWeek`, `plannedDate`,
week Top 5 and day Top 3 that already exist.

## Modules touched
Only **planning** (backend) and the Month Planner screens. All sorting, grouping and filtering is done in the backend:
- `GET /api/months/{m}/backlog?sort=LIST|STATUS|WEEK` returns the columns, each with tasks and their fixed list numbers.
  A small `BacklogSort` strategy enum decides the columns (Strategy pattern, like `TaskMove`).
- `GET /api/weeks/{w}/plan` returns one `WeekPlanView`: header numbers, Top 5, Other tasks (numbered),
  seven day columns with their `all`, `weekTopFive` and `dayTopThree` task lists, the "no day yet" count,
  the pickable backlog tasks (with list numbers) and the carry line.
- Picking several tasks at once: `POST /api/weeks/{w}/place` accepts a list of task ids (same rules as today:
  only tasks already on the backlog list, a 6th Top 5 joins Other tasks).
- Dropping on a day uses the existing `POST /api/tasks/{id}/schedule`.
- Frontend: new `StatusIcon` component shared by both tabs; `BacklogNotebook` loses the week box and hover
  planning buttons; new `WeekPlanningTab`, `DayColumns`, `PickFromBacklog`; `WeekFocus` and `BacklogToggle` removed.

## How we will know it works
- API tests: backlog columns for each sort (counts, order, numbers unchanged); week plan view (Top 5,
  numbered others, tasks on the right days, the three day filters, pickable list excludes planned/done/cancelled);
  placing several tasks at once; old rules still hold (only backlog tasks, never auto-moved).
- By hand: change a status from the icon on both tabs; sort by Status and Week; pick 2 tasks into Top 5;
  drag a task onto Thursday; switch the Days filter; ‹ › to a past and an empty week; old `?tab=plan` link.
- Screenshots of both tabs (with tasks and empty) in the PR.

## Open questions
1. Carry line for unfinished earlier-week tasks: a slim red line above the two boxes on Week Planning (suggested).
2. Pick From Backlog also lists In Progress tasks that are not in a week (suggested yes).
