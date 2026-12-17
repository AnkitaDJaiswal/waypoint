# Backlog Planning, notebook style

- **Status:** Agreed 15 Dec 2026 ("All good ... make a specification document first, then implement")
- **Date:** 2026-12-15
- **Replaces** the Backlog Planning tab of [2026-12-backlog-planning-weeks.md](2026-12-backlog-planning-weeks.md)
  (week cards in a grid, All Tasks / Only Top 5 switch, folding weeks). The Goal Setting tab and every rule in
  [2026-12-month-planner.md](2026-12-month-planner.md) that this page does not change still hold.
- **Mockups and prototype** (project files, `waypoint/month-planner-redesign/`):
  - `v3-5-week3-this-week.png`: the layout she picked ("I am liking V3 5")
  - `v4-2-earlier-months-opened.png`: the slim earlier-months bar, opened
  - `v4-3-week-hidden-3-columns.png`, `v6-3-week-hidden-3-columns.png`: the week box hidden
  - `v5-1-week3-actions-no-add-in-week.png`: hover buttons, no "Add" inside a week
  - `v6-1-filter-all.png`, `v6-2-filter-done.png`: the status filter
  - `v3-8-week3-opened-big.png`: a week opened big
  - Clickable prototype: `prototype/index.html`
  - Rejected (for the record): `v1-*` (three layouts), Hide Done and Compact Lines (`v5-2`), week number
    buttons 1 to 5

## 1. Problem
The tab was "too crowded, too much data, too much scrolling, hard to read". Every week of the month was on
the screen at once, and the list showed each task twice (in the list and in a week). On paper the owner works
differently: she writes one long numbered list over two notebook pages before the month starts, keeps adding
to it, and plans **one week at a time** (a Top 5, plus a few more if time permits). Unfinished tasks are carried
to the next week by hand, and unfinished list items stay open month after month until the year ends.

## 2. What the owner can do when it is done
- I see my whole Backlog Tasks List like my notebook: one numbered list over two pages, done and cancelled tasks
  staying in their place.
- I plan this week beside it: a Top 5 and "Other Important Tasks (If Time Permits)". I flip to other weeks with ‹ ›.
- I filter the list by status, hide the week box to see the list in three columns, and open a week big.
- I see in one slim line what is still open from earlier months and bring any of it into this month.
- At the start of a new week I decide what happens to last week's unfinished tasks.

## 3. Decisions
**Layout**
1. Order on the tab: the slim **earlier months** bar, then the **Backlog Tasks List** (two thirds) beside the
   **week box** (one third). No "All Tasks | Only Top 5" switch, no grid of five weeks, no folding.
2. **Backlog Tasks List** = every task of the month (not day-to-day activities), numbered 1, 2, 3 ... and laid
   out in two columns like two notebook pages: the first half on the left page, the rest on the right.
   - The numbers follow the order tasks joined the list. A new task, or one brought in from an earlier month,
     gets the next number at the end.
   - Done tasks keep the blue tick and stay where they are (no strike-through, as everywhere in the app).
   - **Cancelled** tasks stay too: a red ✕ instead of the box, grey text, a small red "Cancelled". They are
     not counted. "Cancelled" is the existing *Drop* status, now called Cancelled on this page.
   - A task planned into a week is a very light yellow row (as before); its hover text names the week
     ("In Dec-Week-2 (#W50)"). In Progress = light green row.
   - The heading line: "Backlog Tasks List", then "17/36 Tasks Planned" on the right (cancelled tasks not counted).
   - Under the list is the add box "Add a task to December's list" with **Add Task**. After adding, it is ready
     for the next task straight away.
3. **Filter** under the heading: "Show [All 43 | To Do 30 | In Progress 1 | Done 10 | Cancelled 2]", a
   two-part-switch style row with counts. Filtering keeps each task's own number. The counts come from the server.
4. **Every task action stays as it was.** Tick the box: Done (untick: To Do). Hover a task:
   "→ This Week", "→ Next Week" (or "→ Week 1/2" in a future month), 🏷, ✎, 🗑, ⋯ (Mark as In Progress / To Do,
   Take Out of Its Week, Cancel This Task, or Bring Back on a cancelled task). Double-click to edit. Drag a task onto the week box to plan it, drag it
   back onto the list to take it out of its week.

**Week box (one week at a time)**
5. Shows one week: "Dec-Week-3 – Tasks", then **"#W51  14 to 20 Dec"** in a larger font, and a badge
   (This Week / Past Week / Next Week / Later). It opens on this week (or Week 1 in another month).
6. **‹ ›** step to the previous and next week of the month. No week number buttons. When not on this week,
   **↩ This Week** jumps back. A past week shows a light blue line: "This week is over. Read back what you did".
7. One teal **Week Progress** bar ("3 of 6 done").
8. Two sections: **Top 5 Priorities** (blue number circles 1 to 5) and **Other Important Tasks
   (If Time Permits)**. Hover a week task for ★ / ☆ (move between the two) and ⋯ (Back to the
   Backlog Tasks List, Cancel This Task). Drag tasks between the sections.
9. **A week only ever holds tasks from the Backlog Tasks List. This is mandatory.** There is no "Add" box,
   no "+ Add Priority" with "create new", and no "+ Add" on a day inside a week (main page and opened big).
   The week box says: "To add a task here, write it in your Backlog Tasks List first, then drag it into the
   Top 5 or Other Important Tasks." (In the data this always holds: a task in a week belongs to that week's
   month, so it is always on that month's list.)
10. A 6th task dropped on a full Top 5 joins Other Important Tasks, with a short message.
11. **☰** before the week name hides the week box; the list then spreads over **three columns**. A ☰ at the top
    right of the list brings the box back. Remembered in the browser.
12. **⤢** opens the week big (the existing window: Backlog panel with ☰, Top 5 Priorities, the days two per
    row). Its Backlog panel shows only tasks not in a week yet, with their list numbers. Tasks are dragged onto
    days there; nothing is created there (the "+ Add" on each day and "create" in + Add Priority are gone).

**Carrying unfinished work forward (never automatic)**
13. On this week's box, a red box lists tasks still To Do or In Progress in **earlier weeks of the same month**:
    "↪ 2 not finished in Dec-Week-2", with **→ Carry to This Week** (they join this week; Top 5 ones stay Top 5
    while there is room) and **Leave in Backlog** (they leave their week and wait in the list).
14. Looking back at a past week shows what happened: a carried task appears there with
    "↪ Carried to Week 3" (or "↪ Left in the Backlog Tasks List").

**Earlier months**
15. One slim red bar above the list: "↪ 5 tasks still open from earlier months · Sep 1 · Oct 2 · Nov 2",
    with **Show ▾ / Hide ▴**. These are all tasks (not only Top 3 ones) still To Do or In Progress whose month
    is earlier. Shown on this month and later months only.
16. Opened, they show in columns by month, each with **→ <Month>**; **Bring All N Into <Month>** brings them
    all (one Undo puts them back). They can also be dragged onto the list or onto the week box. A brought task
    gets the next number at the end of the list. Nothing moves by itself.
17. On the Goal Setting tab, the Month Progress chip "Unfinished Priorities" becomes "From Earlier Months".

**Today page**
18. The Today Top 3 card gets an **"Add a new priority"** box with **+ Add Priority** (while the Top 3 has
    room). The new task goes onto that day, into the Top 3, **and onto the end of the Backlog Tasks List**, and a
    message says "Also added to December's Backlog Tasks List as task 44". Existing tasks are still picked as
    before (the "From this week's top 5" chips, or ☆ on a task).
19. Hovering a Top 3 task on Today shows "Task 12 in December's Backlog Tasks List".
20. This applies to priorities only. Today's "Other Important Tasks" and Day-to-Day Activities work as before.

## 4. Not in this version
- Reordering the list by dragging (numbers follow the order tasks joined).
- Carrying tasks across a month boundary from the week box (the earlier-months bar handles those).
- The Week Planner, Month at a Glance and Goal Setting tab layouts are unchanged.

## 5. Data
- `V18__backlog_list_order_and_week_carry.sql`:
  - `task.list_order`: position on its month's Backlog Tasks List; existing tasks keep their old order (`= id`).
    A new task, or one brought into a later month, gets the next number.
  - `week_carry (task_id, from_week, to_week, carried_on)`: a record of each carry decision, so a past week can
    say where its unfinished tasks went. `to_week` empty = left in the list. User data, so Undo covers it.
- `GET /api/months/{m}` adds `list` (the numbered list, cancelled included), `listCounts` (filter numbers and
  "Tasks Planned"), `weekBoxes` (one per week: Top 5 ids, Other ids, done, total, this/past/next, where its
  unfinished tasks went), `startWeek`, `fromEarlierMonths` (replaces `unfinishedPriorities`),
  `notFinishedEarlierWeeks`, `carries` and `progress` (the Goal Setting Month Progress card's numbers).
- `POST /api/months/{m}/bring-unfinished` brings every task from `fromEarlierMonths`.
- New `POST /api/weeks/{week}/unfinished` with `{"action":"CARRY"}` or `{"action":"LEAVE"}`.
- New `POST /api/weeks/{week}/place` with `{"taskId":12,"section":"TOP_FIVE"|"OTHER"}`: the only way a task
  enters a week box. Answers `topFiveWasFull` and the refreshed month. A cancelled task is refused.
- New `POST /api/days/{date}/priorities/new` with `{"title":"..."}`: creates the task as a Top 3 priority and
  answers its `listNumber`. `GET /api/days/{date}` adds `listNumbers` for the hover text.
- **All numbers, counts and rules are worked out on the server.** The screens only draw them.

## 6. Done when
- The tab matches `v3-5` with the changes in `v4-*`, `v5-1` and `v6-*`.
- API tests cover: list order and cancelled tasks, earlier-month tasks and Bring All, carry and leave (with the
  past-week record), and that every task in a week is on its month's list.
- `docs/design.md` describes the new patterns.
