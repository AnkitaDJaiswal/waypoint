<!--
  What is this file?
  The design guide: how Waypoint should look and read. Every UI decision we already
  agreed is written here once, so a new screen matches the old ones on the first try
  and we need fewer rounds of "make it teal, not violet".
  Claude reads it for any UI task (CLAUDE.md points here). When we agree a new UI
  decision, add one line here in the same pull request.
  Real values come from frontend/src/styles.css; if the two disagree, the CSS wins and this file gets fixed.
-->

# Waypoint design guide

## 1. The feeling

**Calm and structured.** Clean cards on a soft grey page, clear headings, a few purposeful colours.
Not a paper or handwritten look. The app is used for about 5 minutes in the morning and 5 in the
evening, so the most important thing on each page must be visible without scrolling.

## 2. Colours

| Name | Light | Used for |
| --- | --- | --- |
| Page background `--bg` | `#f7f7f5` | Behind all cards |
| Card `--panel` | `#ffffff` | Cards, with a 1px `--line` (`#e3e3df`) border |
| Blue `--accent` | `#3b6fd8` | Buttons, links, active menu item, **top line on every Today card**, rank circles 1/2/3 |
| Teal `--teal` | `#0d9488` | **Progress**: Today's Overall Progress bar, the Month Progress ring, goal and week mini bars |
| Coral | `#f97316` | Available as a progress tone (`tone="coral"`) |
| Green `--progress` | `#16a34a` | Status "In Progress", the routines ring |
| Blue `--done` | `#2563eb` | Status "Done" |
| Slate `--todo` | `#64748b` | Status "To Do" |
| Amber `--amber` | `#d97706` | Week "Top 5 Priorities" card top line |
| Red | `#dc2626` | Cards that need attention (unfinished Top 3 on the Week page, Unfinished Priorities on the Month Backlog) |
| Gold | `#f5b301` | Lit rating stars |
| Orange chip | `#c2410c` on `#ffedd5` | Streak badges ("🔥 5") |

Every colour has a dark-mode twin in `styles.css`. Always use the CSS variable, never a new hex value.
Status colours are fixed: **To Do = slate, In Progress = green, Done = blue.**

## 3. Cards and spacing

- Card: white, 1px border, **12px corner radius**, padding `16px 20px`.
- **20px gap** between cards, everywhere.
- A card can have a **3px coloured top line** (`panel accent-blue`, `accent-amber`, ...). On Today, every card uses blue.
- Card heading on the left, a small grey count on the far right: `card-title` + `card-count`
  (e.g. "Today's Top 3 Priorities ........ 1 of 3 done").

## 4. Words

- **Title Case** for menu items, page titles, card headings and buttons ("My Brain Dump", "Add Task").
- **Sentence case** for help text and hints ("Nothing planned yet. Progress shows here once you add tasks.").
- Counts read "**x of y done**", right-aligned in the card heading.
- Friendly, short, no jargon. Empty cards say what to do next.

## 5. The Today page (agreed layout)

```
+------------------------------------------------------------------+
| How was your day? ★★★★☆ Good day   |  Today's Overall Progress    |
| (one-line note, link from 5 pm)    |  [teal bar ..........]       |
+------------------------------------------------------------------+
+---------------------+  +-----------------------------------------+
| Daily Routines      |  | Today's Top 3 Priorities    1 of 3 done |
|  (ring)  x of y done|  |  (1) ...   (2) ...   (3) ...            |
|  routine    🔥 4    |  +-----------------------------------------+
|  routine    🔥 2    |  | Other Tasks and Activities  2 of 5 done |
|  (two columns)      |  +-----------------------------------------+
+---------------------+  | My Brain Dump  (that day's thoughts)    |
                         +-----------------------------------------+
```

- Header: bold day and date, the app streak, ‹ date picker ›.
- Rating: **"How was your day?"** with 5 stars: Rough day, Meh day, Normal day, Good day, **Great day**.
- Day note: one or two lines, hidden until clicked; the link shows only from 5 pm on today.
- Top 3: numbered **1, 2, 3** in small blue circles, no progress bar, no AI button.
- Routines: a green ring, "x of y done today", a streak per routine (no "best streak"), two columns where there is room.
- Today rows stay simple: no life-area colour bar, no goal link.
- Below 1000px wide, columns stack into one.

## 5b. The Month Backlog page (agreed layout)

The full spec is `docs/specs/2026-12-month-backlog-polish.md`. Patterns it adds, for any page to reuse:

- **Big period title:** `h1.month-title` ("December 2026", 30px, extra bold) with the page name small and grey under it.
- **Period picker:** ‹ 📅 › like Today's. The 📅 button shows today's date in the current period, otherwise
  the period itself ("📅 Jan 2027"), and opens a small 12-month grid (`MonthPicker`).
- **Top strip** is the same card as Today's: rating ("How was your month?", Rough month ... Great month) and a
  one-line note on the left, progress on the right.
- **Big progress ring** (`ProgressRing`, 110px, teal) with "x/y" large and bold inside and "tasks done" small
  under it; the % sits beside the card heading in large bold teal (`.big-percent`). The routines ring uses
  the same component, small and green.
- **Number circles** 1, 2, 3 (`.goal-number`, blue) for a ranked list such as Top 3 Goals.
- **Mini bar** (`.mini-bar`, teal, 6px) for a goal or week's progress.
- **Hide/show arrow** ▾ open, ▸ hidden (`.week-arrow`) on every collapsible section, with hover text; the
  choice is remembered in the browser.
- **This Week** gets a 2px blue border and a "This Week" badge. A fully done section says "✓ All Done 🎉" in green.
- **Hover-only buttons** on a task row (`quick` in `TaskItem`): pill buttons like "→ This Week" first, then
  🏷 ✎ 🗑. Each has hover text such as "Plan into Dec-Week-2 (#W50), 7 to 13 Dec".
- **Tags are never shown on screen**, only in the task's hover text ("… · Tag: Health"). No coloured life-area
  line on this page.
- **Week names:** `Dec-Week-2 (#W50)` then the dates ("7 to 13 Dec") on the left, "x of y done" on the right.
- Goals card two thirds wide, Routines This Month (one dot per day: green all done, light green some,
  grey none, today ringed in blue) one third.
- Things brought in from earlier months flash a soft amber background for a few seconds.

## 6. Behaviour

- **Hover text on every icon button** (`title` or `data-tip`, shown by `HoverTips`).
- **Undo and Redo** on every page; delete shows a 6-second Undo toast.
- Drag to reorder lists; double-click a task to edit it.
- Nothing moves by itself: unfinished tasks wait for the user to move them.

## 7. How we make UI changes

1. Show a **mockup screenshot first**: a normal day and an empty day.
2. The owner picks or adjusts.
3. Build it, using the variables and classes above.
4. Add any new agreed decision to this file in the same pull request.
