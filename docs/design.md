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
| Red | `#dc2626` | Cards that need attention (unfinished Top 3 on the Week page, Unfinished Priorities on the Month Planner) |
| Very light yellow `--planned-soft` | `#fffcee` | A task planned into a week but not done yet (Month Planner's Backlog Tasks List). Just a hint of colour |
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

## 5b. The Month Planner page (agreed layout)

The full spec is `docs/specs/2026-12-month-planner.md` (earlier: `2026-12-month-backlog-polish.md`).
Patterns it adds, for any page to reuse:

- **Page tabs** (`.page-tabs`) under the title: "🎯 Goal Setting | Month Backlog | Week Planning" (18 Dec 2026;
  the two planning tabs have small SVG icons, `TabIcons.tsx`). The open tab is blue and bold with a 3px blue line
  under it. The tab is kept in the address (`?tab=backlog`, `?tab=week&week=2026-W51`; old `?tab=plan` still works).
- **☰ show/hide icon** (`BacklogToggle`, `.backlog-toggle`): an icon with no words, like a chat app's menu
  icon, in front of the row it controls. Light blue while the panel is shown. Hover text says "Hide …" / "Show …".
  When the panel hides, the rest of the page takes the room. The choice is remembered in the browser.
- **Numbered list** (`TaskItem number`): "1." "2." in small grey before the checkbox. Used for the Backlog
  Tasks List and for a week's Top 5 (in priority order); week boxes in All Tasks are not numbered.
- **No empty placeholder rows:** a list with room left shows one light "+ Add Priority" button
  (`.add-priority-small`), never "Drop a priority here" over and over.
- **Planned rows** get the very light yellow `--planned-soft` and stay in the list, so they can be dragged
  again. In Progress keeps its green.
- **No strike-through anywhere in the app** (decided 15 Dec): a done item (task, goal step, milestone, glance
  entry) shows the blue tick only, in normal text colour, and stays where it is.
- **Counts** read "3/14 Tasks Planned"; "(Not Yet Planned)" shows beside the list title only when it is empty.

- **Big period title:** `h1.month-title` ("December 2026", 30px, extra bold) with the page name small and grey under it.
- **Period picker:** ‹ 📅 › like Today's. The 📅 button shows today's date in the current period, otherwise
  the period itself ("📅 Jan 2027"), and opens a small 12-month grid (`MonthPicker`).
- **Goal Setting tab:** Top 3 Goals two thirds wide; one third holds three stacked cards: Month Progress,
  How was your month? (Rough month ... Great month, plus a one-line note), Routines This Month.
- **Big progress ring** (`ProgressRing`, 110px, teal) with the **% inside** in bold teal and "9/27 tasks done"
  under the ring; the three count chips sit beside it. The routines ring uses the same component, small and green.
- **Number circles** 1, 2, 3 (`.goal-number`, blue) for a ranked list such as Top 3 Goals.
- **Mini bar** (`.mini-bar`, teal, 6px) for a goal or week's progress.
- **Fold/unfold arrow** ▾ open, ▸ folded (`.week-arrow`) on a collapsible section (Top 3 Goals), with hover text.
- **This Week** gets a 2px blue border and a "This Week" badge. A fully done section says "✓ All Done 🎉" in green.
- **Hover-only buttons** on a task row (`quick` in `TaskItem`): pill buttons like "→ This Week" first, then
  🏷 ✎ 🗑. Each has hover text such as "Plan into Dec-Week-2 (#W50), 7 to 13 Dec".
- **Tags are never shown on screen**, only in the task's hover text ("… · Tag: Health"). No coloured life-area
  line on this page.
- **Week names:** `Dec-Week-2 (#W50)` then the dates ("7 to 13 Dec") on the left, "x of y done" on the right.
- **Routines This Month:** one circle per day with the day number on it: dark green all done, light green
  some, grey none, today ringed in blue, with a small legend.
- **Backlog Planning tab, notebook style (15 Dec 2026, spec `docs/specs/2026-12-backlog-planning-notebook.md`):**
  - A slim red **earlier-months bar** (`EarlierMonthsBar`): "5 tasks still open from earlier months · Sep 1 ·
    Oct 2 · Nov 2", Bring All, Show ▾ opens one column per month with "→ December" on each task.
  - The **notebook list** (`BacklogNotebook`, two thirds): one numbered list split over two pages (three when the
    week box is hidden) with a 2px line between pages. Numbers bold. Done = blue tick, **Cancelled = red ✕ and
    grey text** (`.cancelled-mark`), both keep their place. A **Show filter** (`.filter-switch`) under the title:
    "All 38 | To Do 24 | In Progress 1 | Done 11 | Cancelled 2", chosen part solid blue; numbers stay.
  - One **week box** (`WeekBoxCard`, one third): ☰, "Dec-Week-3 – Tasks", "#W51  14 to 20 Dec" at 16px, ⤢; then
    a badge (This / Past / Next / Later Week), ↩ This Week, "x of y done", ‹ ›; a teal mini bar; Top 5 with
    **filled blue number circles** (`TaskItem numberStyle="circle"`) and Other Important Tasks (If Time Permits).
    No add box in a week, ever. This week shows a light red **carry box** (`.carry-box`) with "→ Carry to This
    Week" / "Leave in Backlog"; a past week lists "↪ Carried to Dec-Week-3" under a dashed line.
  - **Compact rows** (17 Dec): little space between tasks, 14px titles, so a whole month's list fits on one
    screen. Always on, no switch.
  - Every number on the tab (list numbers, filter counts, planned count, done counts) comes from the server.
- **Month Backlog + Week Planning tabs (18 Dec 2026, spec `docs/specs/2026-12-month-backlog-and-week-planning.md`)**
  replace the week box, its ☰ toggle and the week opened big:
  - **Status sign** (`StatusIcon`, `.status-icon`) in front of a task instead of a checkbox, the same on both tabs:
    ○ grey To Do, ◐ green In Progress, ✓ blue Done, ✕ red Cancelled. Hover shows the word; click moves it on.
    A small key (`StatusKey`) sits at the top right of the list.
  - Month Backlog: three notebook pages, light yellow planned rows with a small "Week 3" label (`.row-label`), no
    hover buttons (edit, tag, delete live in ···). **Sort** switch beside Show: List Order | Status | Week; Status
    and Week show columns (`.backlog-board`), each with its count. Numbers never change.
  - Week Planning: header with ‹ › and the week name, then the red carry line, then two **same-size boxes**
    (`.wp-box`, room for 5 rows): Week Top 5 Priorities (blue circles) and Other Important Tasks (1. 2. 3.). Below,
    the **days side by side** across the full width (`.wp-days`), today ringed in blue, status signs only, with
    the filter All Tasks | Week Top 5 | Day's Top 3. **☰ Pick From Backlog** opens a side panel (`.pick-panel`):
    tick tasks and send them to the Top 5 or Other Tasks, or drag one onto a day.
- **A week opened big** (replaced 18 Dec 2026 by the Week Planning tab) ("⤢ Open Week" on a week card, or its name): a large window over the Month Planner,
  the same look as Month at a Glance. Spec: `docs/specs/2026-12-backlog-planning-weeks.md`. Top line: ☰, week
  name, dates, badge, ‹ › ✕. Then ONE teal Week Progress bar. Below, side by side: the Backlog Tasks List (☰
  hides it), the Top 5 Priorities (numbered) with a thin dashed "N tasks have no day yet" line only when needed
  and the red leftover cards, then the days **two per row** (Mon | Tue, Wed | Thu, Fri | Sat, Sun), wide enough
  to read. Never seven narrow day columns. This replaced the Week Planner page; old `/week` links open it.
- Things brought in from earlier months flash a soft amber background for a few seconds.

## 5c. The Daily Routines page (agreed layout)

Spec: `docs/specs/2026-12-daily-routines.md`. Patterns it adds:

- **Title** "Daily Routines for December 2026" in `h1.month-title`, with the same ‹ 📅 › `MonthPicker` (now in `components/`).
- **Four summary cards** in a row (`.routine-summary`): Today's Ticks (small green ring, "11 of 31 done today ·
  1 resting"), This Month ("351/952 done · 37%", teal bar, "76% of the days so far"), Vs Last Month ("▲ 9% better"
  in green, "▼ 3% lower" in grey: missed days stay quiet), Best Streaks Now (top 3 🔥 chips). "✎ Choose" (top right)
  lets the owner pick up to 3 routines: the card becomes **My Streaks** and shows those, even at 🔥 0 ("start today");
  "Back to Top 3 (Automatic)" clears the choice. The choice is saved on the routine, so it stays month to month.
- **Counts read "done/possible · %"**, count first, then the percentage.
- **Tick grid** (`RoutineGrid`): numbered rows, one plain list (no life areas, no colour bars). The grid has no scroll box
  of its own: it scrolls with the page and every row stays on the page; the day header row sticks to the top of the
  window while you scroll. Drag the "Routine Activities" column's right edge to widen it (up to 340px, remembered).
  Drag a row by its number to reorder; the name itself can be selected and copied, and double-click it to edit. Hover a row for ✎ ⬛ 🗑.
- **Rest days** are **dark boxes** (`.rest-box`, `#52525b`): right-click a box to make it a rest day (or undo), or use
  a routine's ⬛ window for weekly rest days. Rest days are not counted. On Today they fold into one quiet line, **"🌙 2 resting today ▸"**; open it to tick one done anyway. **Click** a dark box
  if it was done anyway: it becomes a tick with a dark ring (`.rest-done`) and counts as a done day. Every day from
  the 1st of the month counts, even for a routine added mid-month.

## 5d. Today's Health and the Day-to-Day list (agreed 15 Dec 2026)

Spec: `docs/specs/2026-12-todays-health-and-activity-checklist.md`.

- **Today's Health** is one slim line of chips (`.health-line`, `.health-chip`) under the top card. Every chip has
  hover text with its full name in Title Case: Water, Wake-Up Time, Sleep Time, Total Calories, Protein Intake,
  Total Steps Count, Weight. Icons: 💧 ⏰ 🌙 🥗 🧀 👣 ⚖️.
- **Water glasses** fill **sky blue** (`--water`, `#38bdf8`); the number of glasses is the owner's target.
- A chip whose goal is met is green with ✓ (`--progress-soft`); empty values show grey dashes.
- **✎ Edit** opens a window (`.health-dialog`): one row per item, a box, the target on the right; boxes save on leave.
  **⚙ Change My Targets** opens the targets window (also in Settings).
- **Day-to-Day Activities** is a notebook list (`.activity-sheet`): every line is an editable activity with its
  number and checkbox, Enter for the next line, Backspace on an empty line removes it, drag by the number.
  No status pills on this card; the checkbox is the status. Compact lines in **two columns** like a notebook page
  (1, 2, 3 ... down the left, then on down the right), one column on a narrow screen (17 Dec).

## 5e. One theme for the whole app: "calm + wow moments" (agreed 17 Dec 2026)

Spec: `docs/specs/2026-12-my-health-page.md`. First used on My Health, then brought to every page.

- **Green `--progress` (`#16a34a`)** = done: habit dots, filled pixels, "On Track", a met milestone.
- **Teal `--teal` (`#0d9488`)** = progress: rings and bars.
- **Teal → blue gradient** (`#0d9488 → #3b6fd8`) only for special moments: the monthly review story,
  "Ahead" status, a finished quarter. Never as a plain card background.
- Labels on data: blue **"⟵ from Today"** for numbers picked up from other pages; orange **"✏️"** for things typed here.
- Small, quick animations (count-up, pop, a line that draws itself), always off under `prefers-reduced-motion`.

## 6. Behaviour

- **Hover text on every icon button** (`title` or `data-tip`, shown by `HoverTips`).
- **Undo and Redo** on every page; delete shows a 6-second Undo toast.
- Drag to reorder lists. **Double-click any name or title to edit it**, everywhere (tasks, routines, goals,
  milestones, goal steps): use `components/EditableText.tsx` for new ones; Enter saves, Esc cancels. **All words can be selected and copied**, even on
  draggable rows: press on the words to select, grab the empty part of the row (or its number) to drag
  (`selectableText.ts`). Never use `user-select: none` on content.
- Nothing moves by itself: unfinished tasks wait for the user to move them.
- **Minimize a card** with the small ▴ button at its top right (`components/FoldButton.tsx`); ▾ opens it again.
  Used on every card of the Month Backlog and Week Planning tabs.

## 7. How we make UI changes

1. Show a **mockup screenshot first**: a normal day and an empty day.
2. The owner picks or adjusts.
3. Build it, using the variables and classes above.
4. Add any new agreed decision to this file in the same pull request.

## iPhone app (decided 29 Dec 2026)

- **Same features, names and words as the Mac, and nothing extra.** Only the layout may differ. The phone shows the Mac's own
  page components, laid out by `frontend/src/phone/phone.css`, so the two can't drift apart.
- **The title is at the very top of every page**, between two buttons that stay there while the page scrolls. ☰ opens the sidebar:
  the Mac's pages in the Mac's order, then Sync. A page that is not built yet says "On your Mac". ⋯ holds Undo, Redo and Quick
  Capture. There is no bar at the bottom.
- Everything you tap is at least 44px high.
- Mouse actions get a finger twin: hover → tap the name, right-click → press and hold, drag → drag the row's number.
- **No sideways scrolling.** Daily Routines comes first, its four summary cards below. Upright it shows seven days (they end
  today; ‹ › change them, always within the month); turned sideways it shows the whole month, as on the Mac. Always check it with 30+ routines.
- Today shows **one open card at a time**; the others are folded to one line with their count ("1 of 3 done"). The app opens on
  Today's Top 3 Priorities. Opening a card folds the one before it; tapping the open card's title folds it. Order: Top 3, Other
  Important Tasks, Day-to-Day Activities, Daily Routines, Today's Health, How was your day?, My Brain Dump.
- A row of jump buttons above the cards stays in view while scrolling. A tap opens that card and scrolls to it; the button of
  the open card is blue.
- A task is one line: number, box, name, status and ⋯. The Mac's ☆ ✎ → 🗑 are lines in the ⋯ menu, which opens at the bottom of the screen.
- Today's Overall Progress and Add One Line About Today stand above the cards, always in view, because the card they are in on
  the Mac is folded here. Never leave a Mac feature only inside a folded card without saying so.
- Tap a health chip or a 🔥 to read its hover text.
- A link to a page that is not on the iPhone yet says so and offers Go Back.
