# Week Planning and Month Backlog, round 2

- **Status:** Agreed
- **Date:** 2026-12-18
- **Mockups:** project files `waypoint/week-planning-r2/` (real app screenshots with sample tasks)
- **Builds on:** [2026-12-month-backlog-and-week-planning.md](2026-12-month-backlog-and-week-planning.md)

## Problem
After using the new Week Planning tab: the "not finished in earlier weeks" line squeezes all tasks into one
sentence and can only carry all of them at once; "Pick From Backlog" sits far from the boxes it fills; seven
narrow day columns wrap every title; planned rows on the Month Backlog are all yellow; the earlier-months bar
touches the list below it; and there is no way to fold away a card she is not using.

## What the user can do when it is done
- **Every card has a ▴ minimize button** at its top right (Week Planning: not-finished list, Week Top 5,
  Other Important Tasks, Days; Month Backlog: earlier-months bar, Backlog Tasks List). ▾ opens it again.
- **Not Finished in Earlier Weeks** is a numbered list, one task per line with "from Dec-Week-2".
  Each task has its own **→ Carry to This Week** and **Leave in Backlog**; "Carry All" / "Leave All" stay on top.
  A carried Top 5 task stays Top 5 while there is room (same rule as Carry All).
- **☰ Pick From Backlog** is inside each box. Opened from Week Top 5, the ticked tasks go to the Top 5 (button
  greyed out when it is full); opened from Other Important Tasks, they go there. The header button is gone.
- **Days are rows**: Monday on top, then Tuesday, Wednesday ... Sunday; each day's tasks run across its row.
  Today's row is ringed in blue. The Days filter (All Tasks | Week Top 5 | Day's Top 3) stays.
- "If Time Permits" is a small line under the Other Important Tasks title, so its buttons fit.
- **Month Backlog**: planned tasks have no yellow row any more; the yellow "Week 2" tag is enough.
  A little space under the Show / Sort filters.
- **Earlier-months bar**: space before the Backlog Tasks List; its tasks are numbered 1, 2, 3 per month; when
  only one month has open tasks, they spread across the full width in three columns.

## Not in this version
- Folded cards are not remembered after leaving the page (each visit starts open; the earlier-months bar starts folded as before).
- Folding single days.

## Screens
```
‹ › Dec-Week-3 – Tasks #W51 14 to 20 Dec  This Week                         1 of 6 done ██░░
+-- Not Finished in Earlier Weeks 4 ---------- [→ Carry All] [Leave All] ▴ --+
| 1. ○ Study HLD            from Dec-Week-2  [→ Carry to This Week] [Leave in Backlog] |
+------------------------------------------------------------------------------------+
+-- Week Top 5 Priorities 3 of 5 [☰ Pick] ▴ --+ +-- Other Important Tasks 3 [☰ Pick] ▴ --+
+-- Days  [All Tasks|Week Top 5|Day's Top 3] ▴ -----------------------------------------+
| Mon 14 Dec   ○ Clean up laptop files    ○ Write README                                |
| Tue 15 Dec   ◐ Agentic AI module 3                                                     |
```

## Data
None. No new tables or columns.

## Modules touched
- **planning** (backend): `POST /api/weeks/{w}/unfinished` takes an optional `taskId`; with it only that task
  is carried or left (`WeekCarryService.decide(week, action, taskId)`), and the choice is still written down so
  the old week shows "↪ Carried to". A task not in the list is refused.
- Frontend: new shared `FoldButton`; `WeekPlanningTab`, `PickFromBacklog` (one target box), `BacklogNotebook`,
  `EarlierMonthsBar`, styles.

## How we will know it works
- API test: carry one Top 5 task alone (stays Top 5, others keep waiting), leave one alone, a task not in the
  list is refused. Existing Carry All / Leave All test still passes.
- By hand: fold and open every card; pick into each box; drag onto a day row; Month Backlog with one and three
  earlier months.
