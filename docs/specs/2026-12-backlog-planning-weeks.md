# Backlog Planning: Top 5 view, folding weeks, and the Open Week window

- **Status:** Agreed 13 Dec 2026 ("All good. Let's build it as we discussed")
- **Date:** 2026-12-13
- **Builds on:** [2026-12-month-planner.md](2026-12-month-planner.md). Every rule there still holds unless this
  page changes it.
- **Mockups** (project files, `waypoint/week-layout-options/`):
  - `plan-v8-1-backlog-shown-top5.png`: main page, Backlog Tasks List shown, Only Top 5 Priorities
  - `plan-v8-2-backlog-hidden-top5.png`, `plan-v8-3-backlog-hidden-all-tasks.png`: Backlog Tasks List hidden
  - `plan-v8-7-empty-month-top5.png`: an empty month
  - `plan-v9-5-open-week-backlog-shown.png`, `plan-v9-4-open-week-backlog-hidden.png`: the Open Week window
  - `plan-v9-6-open-week-empty.png`: the Open Week window for an empty week
  - Rejected rounds (for the record): `week-layout-*`, `week-tabs-*`, `week-readable-*`, `plan-v2` to `plan-v7`

## 1. Problem
When a week was opened big, the Backlog Tasks List disappeared, so tasks could not be planned into days.
The week window had seven narrow day columns that were hard to read, two progress bars, and a
"This Week, No Day Yet" box. On the main page every week was open, so the page was long, and the
switch only showed the days' Top 3, not the week's Top 5.

## 2. What the owner can do when it is done
- I can hide or show the Backlog Tasks List with one **☰** icon. When it is hidden, the weeks get bigger.
- I can switch the weeks between **All Tasks** and **Only Top 5 Priorities**.
- I see only this week open when I come to the page; I unfold any other week with its arrow.
- I can open any week big with **⤢ Open Week** and plan it day by day, with the Backlog Tasks List beside it.

## 3. Decisions (main page, Backlog Planning tab)
1. **The layout stays as it is today.** Backlog Tasks List on the left (one third), week cards on the right
   (two thirds, two columns), the same big week cards.
2. **☰ icon** (no words on it) sits at the far left of the row above the weeks, in front of the switch.
   Click it to hide the Backlog Tasks List, click it again to show it. It is light blue while the list is
   shown. Hover text: "Hide Backlog Tasks List" / "Show Backlog Tasks List".
3. **When the list is hidden, the weeks use the full width**, so every week card gets wider.
   The choice is remembered in the browser.
4. **Switch: "All Tasks | Only Top 5 Priorities"** (this replaces "Only Top 3 Priorities").
5. **Only Top 5 Priorities view:** an open week shows its Top 5 as a **numbered list, top to bottom, in
   priority order**. The count on the right says **"1 of 5 priorities done"** (only the Top 5, never
   "7 of 15"), and the small teal bar follows the Top 5 only. Folded weeks show the same count.
6. **No empty placeholder rows.** While a week has fewer than 5 priorities it shows **one "+ Add Priority"
   button**. A week with none says "No priorities yet".
7. **Folding:** every week starts **folded** except **this week**. In a month that does not contain this
   week, **Week 1** starts open. The ▸ / ▾ arrow folds and unfolds a week, and the choice is remembered.
8. **"⤢ Open Week"** is a small button with words on every week card (the week's name opens it too).
9. **Dragging a backlog task onto a week** plans it into that week (as today). In the Top 5 view it also
   becomes one of that week's Top 5. If the Top 5 is already full, it joins the week as a normal task and
   a short message says so.

## 4. Decisions (the Open Week window)
10. **Top line:** ☰ icon, the week's name and dates, the "This Week" badge, then ‹ › ✕ on the right.
11. **One teal "Week Progress" bar only.** The separate Top 5 bar is gone.
12. **Backlog Tasks List inside the window**, on the left, shown or hidden with the ☰ icon (remembered
    separately from the main page). Drag a backlog task straight onto a day, or into the Top 5.
13. **Top 5 Priorities** next: numbered, top to bottom, "x of 5 done" on the right, "+ Add Priority" while
    there is room. Click ☆ on any task in a day to add it to the Top 5 (★ to take it out). Drag to reorder.
14. **No "Needs a Day" tile and no "This Week, No Day Yet" box.** A task in a week belongs on a day.
    Only when some task has no day yet, a thin dashed line under the Top 5 lists it:
    "1 task has no day yet: Plan New Year dinner. Drag onto a day."
15. **The days: two per row**, wide and readable: Mon | Tue, Wed | Thu, Fri | Sat, then Sun.
    Each day shows "x of y done", today is highlighted, and "+ Add" adds a task to that day.
16. The red cards from PR #18 stay, under the Top 5: "Top 3 Not Finished on Earlier Days" and
    "Other Tasks Still Pending". They show only when there is something in them.

## 5. Not in this version
- No change to the Goal Setting tab, Month at a Glance, or the Today page.
- No new database table: the week's Top 5 already exists (`week_priority`).

## 6. Data
- `GET /api/months/{m}` sends `weekTopFive` (each week's Top 5 task ids, in order) instead of `weekTopThree`.
- No migration.

## 7. How we will know it works
- API test: the month view lists each week's Top 5 in order, and drops a task once it leaves the week.
- Type check is clean; screenshots of the real app for every picture above go in the pull request.

## 8. Theme (no change)
Blue and white, a blue top line on every card, teal progress bars, Title Case for headings and buttons,
hover text on every icon button. See [docs/design.md](../design.md).
