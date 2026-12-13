# Month Planner: two tabs, and new names

- **Status:** Agreed 12 Dec 2026 ("Agreed. Go ahead"); built on branch `claude/project-thread-vbwjm1`
- **Date:** 2026-12-12
- **Replaces:** the layout in [2026-12-month-backlog-polish.md](2026-12-month-backlog-polish.md). That spec stays
  as the record of what PR #14 built. Every rule from it still holds unless this page changes it.
- **Mockups** (project files, `waypoint/month-backlog-plan/`):
  - `backlog-v10-goals-tab.png`, `backlog-v11-goals-tab-empty.png`: Goal Setting tab, normal and empty month
  - `backlog-v14-planning-tab.png`: Backlog Planning tab (planned tasks in very light yellow)
  - `backlog-v13-planning-only-top3.png`: the "Only Top 3 Priorities" switch on
  - `backlog-v13-planning-tab-empty.png`: Backlog Planning tab, empty month
  - Full list of decisions: `month-page-decisions.md`

## 1. Problem
The month page is one long column. The weeks sit one under another, so you have to scroll a lot to
plan, and goals, progress and planning all compete for space. "Month Backlog" also sounds like a
list, when the page is really where the whole month is planned.

## 2. What the user can do when it is done
- I can open **Month Planner** and switch between two tabs: **🎯 Goal Setting** and **📋 Backlog Planning**.
- On Goal Setting I can write up to 3 goals for the month, break them into tasks, see the month's
  progress, rate the month and see my routines for the month, all on one screen.
- On Backlog Planning I can keep my backlog in a tall list on the left and drag any task onto any week.
- After I drag a task, it **stays in the backlog list** with a very light yellow background, so I can
  see it is planned and drag it again to a different week.
- When I tick a task in the backlog list, it **stays in the list** (today it disappears; that is a bug).
- I can switch the weeks between **All Tasks** and **Only Top 3 Priorities**.

## 3. Names (no "backlog" for month things)

| Thing | Today | New |
| --- | --- | --- |
| Menu item and page subtitle | Month Backlog | **Month Planner** |
| Week menu item | Week | **Week Planner** |
| Page address | `/backlog?month=…` | `/month?month=…` (the old address redirects) |
| Page API | `GET /api/backlog/{month}` | `GET /api/months/{month}` |
| Code | `BacklogPage`, `BacklogView` | `MonthPlannerPage`, `MonthPlanView` |
| Task column | `task.backlog_month` | `task.plan_month` (migration V12, data kept) |
| The list card | Backlog Tasks List | stays **Backlog Tasks List** (it really is a backlog) |

Links and help text on Today, Week and Dashboard say "Month Planner". The ⋯ menu item
"Back to Month Backlog" becomes "Back to the Month's Backlog List".

## 4. Screens

```
December 2026                          [🗓 Month at a Glance] [‹] [📅 Sat 12 Dec 2026] [›]
Month Planner
 🎯 Goal Setting | 📋 Backlog Planning
```

**Tab 1, 🎯 Goal Setting**
```
+---------------------------------------------+  +--------------------------+
| Top 3 Goals This Month     3 of 10 tasks done|  | Month Progress           |
| 1 Interview-ready by March 🔗 3 of 6 · 50% ▾ |  |  (33%)  [11 Not Planned] |
|    1. ☑ Practise 10 questions     Backlog   |  | 9/27 tasks done  [2 ...] |
|    2. ☐ Two LeetCode a day   Dec-Week-3     |  +--------------------------+
|    [Add the next task for this goal][Add]   |  | How was your month? ★★★★☆ |
| 2 Get fit: run 40 km           0 of 3 · 0% ▸|  +--------------------------+
| 3 Save 20% of salary           0 of 1 · 0% ▸|  | Routines This Month      |
| [+ Write a Goal] [+ From an Annual Goal]    |  | ● ◐ ● ○ ... (day circles)|
+---------------------------------------------+  +--------------------------+
          2/3 width                                    1/3 width
```
- Month Progress: the % sits inside the teal ring, "9/27 tasks done" sits under it, and the chips stay.
- Routines This Month: one circle per day with the day number on it. Dark = all done, light = some,
  grey = none, and today has a ring. The data comes from the Routines module (already in the page view).

**Tab 2, 📋 Backlog Planning**
```
[2 Unfinished Priorities from November · ...            Show] [Bring All into December]
[ All Tasks | Only Top 3 Priorities ]
+------------------------+  +-------------------+  +-------------------+
| Backlog Tasks List     |  | Dec-Week-1 (#W49) |  | Dec-Week-2 (#W50) |
|        3/14 Tasks Planned| | ☑ Run 5 km        |  | This Week         |
| 1. ☐ Book check-up      |  +-------------------+  +-------------------+
| 2. ☐ Update LinkedIn  (yellow = planned)          | Dec-Week-4 (#W52) |
| 3. ☑ Review SIP         |  | Dec-Week-3 (#W51) |  +-------------------+
| ...                     |  +-------------------+
| [Add a task] [Add Task] |  | Dec-Week-5 (#W53) |
+------------------------+  +-------------------+
      1/3 width                       2/3 width, 2 columns
```
- Backlog list: numbered; count "3/14 Tasks Planned"; "(Not Yet Planned)" next to the title only when
  the list is empty; planned rows have a very light yellow background (new design token
  `--planned-soft`, added to `docs/design.md`); In Progress rows stay green; done rows keep a blue tick.
  The list has no status filter chips and no Find box.
- Weeks: 2 columns, Week 5 under Week 3, no week tabs. Week tasks are **not** numbered. Done tasks show a
  blue tick and **no strike-through** (same for the backlog list).
- Only Top 3 Priorities: each week shows only the tasks that were in some day's Top 3 that week, with no
  date chips, and the count reads "x of y priorities done". The backlog list does not change.

## 5. Data
- **V12 migration:** rename `task.backlog_month` to `task.plan_month` (SQLite `RENAME COLUMN`, which
  also updates the index and the undo triggers). No data changes.
- A task already keeps its month when it is planned into a week or a day; today the screen just hides
  planned and done tasks from the list. The new screen shows them (yellow or ticked) instead. The month
  is cleared only when the task leaves the month (PR #15 rule).
- The page view adds, for each task: `plannedWeek` (for the yellow row) and, for each week, which tasks
  were a Top 3 priority on a day of that week (for the switch).

## 6. Modules touched
- **planning:** renames, the page view, the "stays in the list" rule, Top 3 per week. No new module.
- **insights:** the Dashboard query uses the new column name.
- No new public API between modules.

## 7. How we will know it works
- API tests: dragging a task into a week keeps it in the month's backlog list with its week; ticking it
  keeps it there; the Top 3 flag per week is right; the old `/api/backlog/{month}` path is gone and
  `/api/months/{month}` works; removing a linked goal (PR #15) still clears the month.
- Migration test: an existing database upgrades with all tasks still in the right month.
- By hand: screenshots of the real app (normal month and empty month) to compare with the mockups.

## 8. Open questions
None. The owner agreed the screens on 12 Dec.

## 9. Theme (no change)
The app keeps its one theme on every page, as in [docs/design.md](../design.md):
- **Blue and white.** White cards on a light background, blue (`--accent`) for buttons, links, the active
  menu item, the active tab and the **blue top line on every card**.
- **Teal for progress, everywhere:** the Month Progress ring, the goal and week mini bars.
- Status colours stay fixed: To Do = slate, In Progress = green, Done = blue tick.
- The only new colour is the **very light yellow** for "planned" rows (`--planned-soft`, `#fffcee`).
  It goes into `docs/design.md` so any other page that shows "planned" uses the same one.

## 10. What the owner asked for (12 Dec 2026), in clear words
Every request from today's review, rewritten plainly, round by round, so nothing is missed.

**Layout**
1. Show the weeks as boxes in a grid, not one long column, so planning needs little scrolling.
2. Put the Backlog Tasks List in a tall column on the left (1/3 of the width) and the weeks on the right
   (2/3), so I can drag any task onto any week.
3. Show weeks 1 and 2 on top, weeks 3 and 4 below, and Week 5 under Week 3. No week tabs.
4. Split the page into two tabs: **Goal Setting** and **Backlog Planning**.
5. Goal Setting holds Top 3 Goals This Month (2/3 width) and, on the right (1/3), Month Progress,
   How was your month? and Routines This Month.
6. Backlog Planning holds the Unfinished Priorities line, the All Tasks / Only Top 3 Priorities switch,
   the backlog list and the weeks.
7. Keep every earlier design decision unless I change it.

**Goals and progress**
8. In a goal I write the goal, break it into tasks, and can link it to a milestone or pick it from an
   annual goal.
9. Month Progress shows the % inside the ring and "9/27 tasks done" under it. The rest of the card stays.
10. Routines This Month shows one circle per day with the day number: dark when all routines were done,
    light when some were done. (Pie-shaped circles were tried and not wanted.)

**Backlog list**
11. Number the tasks in the backlog list.
12. Rename the button to **Add Task**. Remove the status filter chips and the Find box.
13. A task I drag into a week stays in the backlog list. It is not ticked; it shows it is planned with a
    very light yellow background, just a hint of colour. I can still drag it to another week.
14. A task I tick stays in the list. It must not disappear (the current build removes it; fix that).
15. The count reads like "3/14 Tasks Planned", not "11 not planned · 3 planned".
16. Show "(Not Yet Planned)" next to the title only when the list is empty.
17. Green highlight means In Progress (explained; no change).

**Weeks**
18. Do not number the tasks inside the weeks.
19. A done task shows only the blue tick. No strike-through.
20. In the Only Top 3 Priorities view, show just the tasks, with no date chips.

**Names**
21. Call the page **Month Planner** and the week page **Week Planner**.
22. Do not use the word "backlog" for month things in the menu, addresses, APIs or code; use "month".
23. The Backlog Planning tab gets a proper icon (📋).

**Theme and working style**
24. Keep the one app theme: blue and white, a blue top line on every card, teal for every progress bar
    and ring.
25. Always make new mockup pictures for each round; never overwrite the earlier ones.
