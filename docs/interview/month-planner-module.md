<!--
  What is this file?
  The design document for the whole Month Planner: the Goal Setting tab, the Backlog Planning tab (notebook
  style, Dec 2026), the week opened big, and the link from the Today page. It explains the system design
  (HLD), the class design (LLD), the OOP and SOLID ideas and the design patterns, each with the exact class
  where it lives and one plain sentence to say in an interview.
-->

# Month Planner: design document

**What it is.** The Month Planner is the page where the owner plans a month the way she does on paper:
three goals for the month, one long numbered list of tasks (the "Backlog Tasks List"), and one week at a
time with a Top 5. It lives at `/month` and has three tabs (since 18 Dec 2026; before that the list and the
week shared one "Backlog Planning" tab):

| Tab | What it shows | Main code |
| --- | --- | --- |
| 🎯 **Goal Setting** | Top 3 Goals This Month (own goals or a milestone of an annual goal, each with its tasks), Month Progress ring, "How was your month?" stars + one-line note, Routines This Month dots | `MonthGoalService`, `MonthGoals`, `MonthJournal`, `ReflectionService`, `MonthProgress` |
| **Month Backlog** (numbered-list icon) | Slim red "still open from earlier months" bar, then only the list: numbered notebook pages, a round status sign in front of each task, Show filter, and **Sort: List Order / Status / Week** (columns cut by the server; numbers never change). No planning here | `PlanningViewService.backlog`, `BacklogSort`, `BacklogBoard`, `ListCounts`, `TaskMoveService` |
| **Week Planning** ("WEEK" calendar icon) | One week at a time (‹ ›): Week Top 5 and Other Important Tasks in two same-size boxes, the seven days side by side with the filter All Tasks / Week Top 5 / Day's Top 3, the red carry line, and **☰ Pick From Backlog** (a side panel of tasks in no week yet) | `PlanningViewService.weekPlan`, `WeekPlans`, `WeekPlanView`, `WeekBoxes`, `PriorityService`, `WeekCarryService` |

![Month Backlog](../images/month-planner/20-month-backlog.png)
![Week Planning](../images/month-planner/21-week-planning.png)

More pictures: [sorted by status](../images/month-planner/22-month-backlog-sort-status.png),
[sorted by week](../images/month-planner/23-month-backlog-sort-week.png),
[Pick From Backlog](../images/month-planner/24-pick-from-backlog.png),
[a new priority on Today](../images/month-planner/11-today-new-priority-toast.png).

Specs (what was agreed with the owner): `docs/specs/2026-12-month-planner.md` (two tabs, goals),
`docs/specs/2026-12-backlog-planning-weeks.md` (week window) and
`docs/specs/2026-12-backlog-planning-notebook.md` (the notebook redesign) and
`docs/specs/2026-12-month-backlog-and-week-planning.md` (the list and the week split into two tabs).

---

## 1. Rules the design must keep

These are the owner's rules. Most of the design below exists to make them impossible to break.

1. **All logic and calculations live in the backend.** The screen only draws. Every number on the page (list
   numbers, filter counts, "17/36 Tasks Planned", "2 of 7 done", the ring %, days left, a goal's %) arrives
   ready in the JSON.
2. **A week holds only tasks from the Backlog Tasks List.** Nothing can be created inside a week.
3. **Tasks never move by themselves.** Carrying last week's unfinished tasks, or bringing old tasks into this
   month, happens only when she presses a button.
4. **Every change can be undone** (one Undo per button press).
5. **Local only.** One app on her Mac, one SQLite file, no cloud.

---

## 2. System design (HLD)

```
 Browser (React + TypeScript)                       one Spring Boot jar on 127.0.0.1:8765
 ┌──────────────────────────────┐   JSON / HTTP    ┌────────────────────────────────────────────────┐
 │ MonthPlannerPage             │ ───────────────► │ planning module                                │
 │  ├ Goal Setting tab          │                  │   controllers → services → repositories        │
 │  ├ Month Backlog tab         │ ◄─────────────── │                     │                          │
 │  └ Week Planning tab         │  MonthPlanView,  │   PlanningApi (public door) ◄── other modules  │
 │ TodayPage (+ Add Priority)   │  BacklogBoard,   │   listens to goals' MilestonesRemoved event    │
 │ api.ts = the only gateway    │  WeekPlanView    ├────────────────────────────────────────────────┤
 └──────────────────────────────┘                  │ goals, routines, history (undo), insights ...  │
                                                   └──────────────────────┬─────────────────────────┘
                                                                          │ JPA + JdbcTemplate
                                                                          ▼
                                                   SQLite file ~/Waypoint/data/waypoint.db (Flyway V1..V18)
```

- **Architecture style: modular monolith** (ADR 0002). One deployable jar, but eleven modules with hard
  borders checked by Spring Modulith (`ModularityTests`). Planning talks to Goals only through `GoalsApi`
  and to others through `PlanningApi` or events (ADR 0003). Why: one person, one laptop, so microservices
  would add network calls and deployment pain for nothing, while module borders still keep the code clean.
- **Thin client, smart server.** The page asks for the whole month in **one call**
  (`GET /api/months/{month}` → `MonthPlanView`) and redraws from it. Every change is a small command
  (`POST /api/weeks/{week}/place`, `.../unfinished`, `PATCH /api/tasks/{id}`) after which the page reloads
  the view. This keeps one source of truth and makes the screen simple.
- **Read side and write side are separate (CQRS-lite).** `PlanningViewService` is
  `@Transactional(readOnly = true)` and only builds views. The services that change things
  (`PriorityService`, `TaskMoveService`, `WeekCarryService`, `MonthGoalService`, `TaskService`) never build pages.
- **Consistency.** Each command runs in one database transaction (`@Transactional` on the services). A
  carry of three tasks either fully happens or not at all.
- **Undo.** `UndoHistory` (history module, ADR 0007) puts SQLite triggers on every user table, including the
  new `week_carry`. One button press = one undo step, with no undo code in the planning module at all.
- **Errors.** Services throw `IllegalArgumentException` for a broken rule ("The Top 5 is full", "This task is
  cancelled") and `NotFoundException` for a missing id. `system/ApiErrors` turns them into 400 / 404 with a
  readable message the page shows.
- **Performance.** A month has a few dozen tasks and five weeks. The month view runs a fixed, small number of
  indexed queries (the list, the month's tasks, one per week for the week boxes, earlier months, carries).
  No pagination or caching is needed at this size; if it grew, `WeekBoxes` would switch to one
  `where planned_week in (...)` query.

---

## 3. Data model

```
 task ─────────────────────────────────────────────────────────────────────────────┐
  id, title, status (OPEN | IN_PROGRESS | DONE | DROPPED = "Cancelled" on screen)    │
  kind (TASK | ACTIVITY)            plan_month "2026-12"   planned_week "2026-W51"   │
  planned_date, day_order           list_order  ← V18: number on the month's list   │
  milestone_id → goals module       month_goal_id → month_goal                       │
 ────────────────────────────────────────────────────────────────────────────────────┘
   ▲            ▲              ▲                 ▲
   │            │              │                 │
 week_priority  day_priority   week_carry (V18)  month_goal (V11)
 (week, task,   (day, task,    task_id,          id, month, title or milestone_id, position
  position)     position)      from_week,
 = Top 5        = Top 3        to_week (null =   month_rating (month, stars)   month_note (month, text)
                               left in list),
                               carried_on
```

**The key invariant.** A task's place in time is three columns that always agree: `plan_month`,
`planned_week`, `planned_date`. Planning a task into a week (`Task.planForWeek`) also sets `plan_month` to the
month that holds the week's Thursday. So *every task in a week is automatically on that month's list*. Rule 2
("a week only holds list tasks") is therefore enforced by the data model, and the only door into a week box
(`POST /weeks/{w}/place`) takes an existing task id, never a title. The test
`everyTaskInAWeekIsOnItsMonthsBacklogList` proves it.

**Why a `list_order` column?** Numbers must stay the same when tasks are ticked, cancelled or planned (like a
notebook), and a task brought in from November must get the *next* number in December. Ordering by `id` can't
do that, so `list_order` is set from `TaskRepository.nextListOrder()` on create and again when a task is
brought into a later month (`TaskMoveService.toMonth`).

**Why a `week_carry` table?** A past week must be able to say "↪ Carried to Dec-Week-3". Once a task has
moved, the task row no longer remembers where it was, so each decision is written down as history.

---

## 4. Class design (LLD)

```
 HTTP ─► PlanningController      MonthGoalsController      TasksController         (waiters: no rules)
            │   │   │                   │                        │
   read ◄───┘   │   └──► WeekCarryService ──┐                    │
   PlanningViewService   │   PriorityService ┤──► TaskMoveService ─► Task (rich entity)
     ├ WeekBoxes, WeekPlans │   │            │        │
     ├ BacklogSort (Strategy)│  │            │        │
     ├ ListCounts.of     │      └──► TaskService (create, list_order)
     ├ MonthProgress.of  │                   │
     └ MonthGoalService.forMonth             └──► WeekCarries (JdbcTemplate, week_carry)
                         │
   Repositories / stores:  TaskRepository (Spring Data JPA)   Priorities (week_priority, day_priority)
                           MonthGoals, MonthJournal, DayJournal (JdbcTemplate)
   Views (records):        MonthPlanView, WeekBox, WeekBox.CarriedAway, ListCounts, MonthProgress,
                           BacklogBoard, NumberedTask, WeekPlanView,
                           WeekRef, TaskView, DayView, WeekView, CalendarView
```

| Class | One job |
| --- | --- |
| `PlanningController` | Turns HTTP into service calls: month view, weeks, days, place, carry, new day priority |
| `MonthGoalsController` | Same for Top 3 Goals and their tasks |
| `PlanningViewService` | Gathers and packs the read models (`MonthPlanView`, `DayView`, ...). Reads only |
| `WeekBoxes` | Builds one `WeekBox`: Top 5 ids, Other ids, done/total, This/Past/Next, where unfinished tasks went |
| `BacklogSort` | Strategy enum: cuts the numbered list into columns for List Order, Status or Week |
| `WeekPlans` | Builds one `WeekPlanView`: Top 5, numbered Others, seven days with their three filters, no-day count, what Pick From Backlog offers |
| `ListCounts` | Counts the list by status, plus planned and active ("17/36 Tasks Planned") |
| `MonthProgress` | The Goal Setting card's numbers: done, total, %, not planned, days left |
| `PriorityService` | Week Top 5 and day Top 3 rules: limits, `placeInWeek`, `addNewDayPriority` |
| `WeekCarryService` | Carries out "Carry to This Week" / "Leave in Backlog" for all unfinished tasks at once |
| `WeekCarries` | Stores and reads carry decisions (`week_carry`) |
| `TaskMoveService` | Moves a task between month list, week and day, and cleans Top 5 / Top 3 lists after a move |
| `TaskService` | A task's life: create (with its list number), edit, tag, delete |
| `MonthGoalService` | Top 3 Goals rules: at most three, own vs linked goal, steps are real tasks |
| `Task` | The entity. Knows how its month, week and day change together |
| `Calendar` | Week and month maths (ISO weeks, the Thursday rule) |

---

## 5. SOLID, with the exact place in the code

| Principle | Where | Say it like this |
| --- | --- | --- |
| **S**ingle responsibility | `PlanningViewService` only reads; `WeekBoxes` only builds week boxes; `ListCounts` only counts; `WeekCarries` only stores carry history; controllers hold no rules | "Each class has one reason to change. A new number on the week box touches `WeekBoxes` and nothing else." |
| **O**pen/closed | `TaskMove` enum (WEEK, DAY, UNPLAN_DAY, BACKLOG, MONTH) and `WeekCarryService.Action` (CARRY, LEAVE): each constant carries its own `apply` | "To add a new kind of move, I add one constant with its own method. The code that runs moves doesn't change, and there is no growing if/else." |
| **L**iskov substitution | Any `TaskMove` or `Action` can be passed where the abstract method is expected; `decide(week, action)` never checks which one it got | "Every action keeps the same promise: it handles one task and says where it went." |
| **I**nterface segregation | `PlanningApi` exposes only what other modules need (today: `createTask`, used by Brain Dump); `GoalsApi` gives Planning only milestone lookups | "Other modules see a small door, not the whole planning module." |
| **D**ependency inversion | Services get their collaborators through the constructor (Spring injection), e.g. `WeekCarryService(TaskRepository, Priorities, TaskMoveService, WeekCarries, Clock)`; the time comes from an injected `Clock` | "Rules don't create their own dependencies. In tests I swap the real clock for a fixed day, 19 Jan 2027, without touching the rules." |

---

## 6. OOP ideas

- **Encapsulation (rich domain model).** `Task` has private fields and no public setters for its place in
  time. You call intent methods: `planForWeek`, `planForDay`, `unplanDay`, `backToBacklog`, `leaveMonth`,
  `setStatus(status, today)`. Each keeps month, week and day consistent, so no caller can create a task that
  is "in Week 51 but in November".
- **Information hiding at module level.** Almost every class is package-private. The page never receives a
  `Task`, only an immutable `TaskView` snapshot.
- **Abstraction.** `PlanningApi` says *what* Planning offers, not how. `WeekCarries` hides SQL behind
  `record(...)` and `fromWeeks(...)`.
- **Polymorphism.** `TaskMove.apply` and `WeekCarryService.Action.apply` run different code per constant.
- **Immutability.** All views and value objects are Java records: `MonthPlanView`, `WeekBox`,
  `WeekBox.CarriedAway`, `ListCounts`, `MonthProgress`, `WeekRef`, `TaskView`, `WeekCarries.Carry`.
- **Composition over inheritance.** `PlanningViewService` *has* a `WeekBoxes`, `MonthGoalService`,
  `MonthJournal`; `PriorityService` *has* a `TaskMoveService`. No deep class trees.
- **Static factory methods.** `ListCounts.of(list)`, `MonthProgress.of(month, tasks, today)`,
  `WeekRef.of(week)`, `WeekBox.When.of(week, thisWeek, nextWeek)`, `TaskView.of(task)`: a named way to build a
  correct object.

---

## 7. Design patterns used

| Pattern | Where | Why |
| --- | --- | --- |
| **Layered architecture** (Controller → Service → Repository) | the whole module | HTTP, rules and SQL never mix |
| **Strategy** (enum with behaviour) | `TaskMove`, `WeekCarryService.Action`, `BacklogSort` | one algorithm per choice, picked by the request (`{"action":"CARRY"}`) |
| **Repository** | `TaskRepository` (Spring Data JPA), `Priorities`, `MonthGoals`, `MonthJournal`, `WeekCarries` | the only places that know SQL |
| **Facade** | `PlanningApi`, `GoalsApi` | one small door into a module |
| **DTO / Read model** | `MonthPlanView`, `DayView`, `WeekBox`, `TaskView` | the page gets exactly what it draws, in one reply |
| **Builder / assembler** | `WeekBoxes.build`, `PlanningViewService.monthPlan` | assemble a complex view from several sources |
| **Value object** | `ListCounts`, `MonthProgress`, `WeekRef`, `WeekBox.CarriedAway` | small immutable facts with their own calculation |
| **Observer (domain events)** | `MilestonesRemoved` published by goals, handled by `MonthGoalService.on` | Goals doesn't need to know Planning exists |
| **Parameter object** | `WeekCarryService.Context`, request records like `PlaceRequest` | keep method signatures short and typed |
| **CQRS-lite** | read-only `PlanningViewService` vs the command services | reads can't change data by mistake |
| **Dependency injection** | constructors everywhere, `Clock` bean | testable, swappable parts |
| **Database triggers as Command history** | `UndoHistory` (history module) | undo for every table without undo code in features |
| **Gateway (frontend)** | `frontend/src/api.ts` | every server call in one typed file |

---

## 8. How the main flows work

**Open the Backlog Planning tab**
```
MonthPlannerPage ── GET /api/months/2026-12 ──► PlanningViewService.monthPlan
   list = findMonthList (ordered by list_order)           → numbers 1..N
   ListCounts.of(list)                                      → filter counts, 17/36 planned
   for each week: WeekBoxes.build(...)                      → top 5, others, done/total, THIS/PAST/NEXT, carriedAway
   findOpenBeforeMonth                                      → red "earlier months" bar
   findNotFinishedInEarlierWeeks (only if this month holds this week) → red carry box
   MonthProgress.of, MonthGoalService.forMonth, MonthJournal → Goal Setting tab
◄── one MonthPlanView JSON; the page draws it
```

**Sort the Month Backlog by status or week**
```
"Sort: Status" ─ GET /api/months/2026-12/backlog?sort=STATUS ─► PlanningViewService.backlog
   list = findMonthList → NumberedTask(1..N)        (the number is the list place, never recomputed)
   BacklogSort.named("STATUS").columns(list, weeks)  → To Do | In Progress | Done | Cancelled
◄── BacklogBoard { sort, columns[{key, title, subtitle, tasks}] }  → the page draws the columns
```

**Open the Week Planning tab and pick from the backlog**
```
GET /api/weeks/2026-W51/plan ─► PlanningViewService.weekPlan ─► WeekPlans.build
   Top 5 (still in the week), Others numbered 1..n, 7 days × {all, weekTopFive, dayTopThree}
   noDay count, pickable = list tasks in no week and still to do / in progress (with list numbers)
"→ Other Tasks" ─ POST /api/weeks/2026-W51/place {taskIds: [19, 22], section: OTHER} ─► PriorityService.placeAllInWeek
   each id goes through placeInWeek (same rules: only list tasks, cancelled refused, 6th Top 5 joins Others)
```

**Drag a list task into the week's Top 5**
```
DropZone ─ POST /api/weeks/2026-W51/place {taskId, section: TOP_FIVE} ─► PriorityService.placeInWeek
   refuse if cancelled → move into the week if needed (TaskMoveService.toWeek → Task.planForWeek)
   add to the Top 5 if there is room, else keep it in Other tasks and answer topFiveWasFull = true
◄── Placement { topFiveWasFull, month }  → page shows a short message if it was full
```

**Start of a new week: carry or leave**
```
"→ Carry to This Week" ─ POST /api/weeks/2026-W51/unfinished {action: CARRY} ─► WeekCarryService.decide
   for each unfinished task of earlier weeks this month:
       Action.CARRY.apply → move to this week, keep Top 5 if it was Top 5 and there is room
       WeekCarries.record(task, fromWeek, toWeek)          (history for the past week)
   one transaction, one Undo
```

**New priority on Today**
```
"+ Add Priority" ─ POST /api/days/2026-12-15/priorities/new {title} ─► PriorityService.addNewDayPriority
   refuse if Top 3 is full → TaskService.create(on that day) → gets plan_month + next list_order
   append to the day's Top 3 → work out its list number
◄── { task, listNumber: 39, month: "2026-12", day } → "Also added to December's Backlog Tasks List as task 39"
```

**Goal Setting: link a monthly goal to an annual goal's milestone**
```
POST /api/months/2026-12/goals {milestoneId} ─► MonthGoalService.add
   at most 3 goals → the goal's "tasks" ARE the milestone's tasks (no copies)
   removing it takes those tasks out of the month (they stay under the milestone)
   milestone deleted on Annual Goals → MilestonesRemoved event → linked month goals removed
```

---

## 9. Testing

- **API tests** (`MonthPlannerApiTests`, Spring Boot + MockMvc, real SQLite in a temp folder, fixed `Clock`
  on Tue 19 Jan 2027). Each test uses its own month so tests never see each other's data.
- They cover: rating and note, own and linked goals, earlier-months tasks and Bring All (and that a brought task
  gets the next number), cancelled tasks keeping their place, every week task being on its month's list,
  carry and leave (with history and Undo), placing into Top 5 / Other (full Top 5, cancelled refused), list
  counts and Month Progress, week boxes knowing This / Past / Next, and new Today priorities getting a list number.
- `MonthBacklogAndWeekPlanningTests`: the three sorts with unchanged numbers, a bad sort refused, the week plan
  (Top 5, numbered Others, today's column, the Week Top 5 and Day's Top 3 filters, no-day count, what can be
  picked) and picking several tasks at once (Top 5 full → the rest join Others, an empty pick refused).
- **Architecture test** `ModularityTests`: fails the build if a module reaches inside another.
- **Type check** of the screens: `npx tsc -b`.

---

## 10. Trade-offs and choices I'd defend

- **One big view call instead of many small ones.** Simpler page, one source of truth, a little more data per
  call. Fine for a local app.
- **Enums as strategies instead of an interface + classes.** For two to five fixed choices an enum is shorter,
  can't be extended by mistake, and Jackson reads `"CARRY"` straight into it. If plugins were needed, I'd
  switch to an interface.
- **History table for carries instead of an audit log of every move.** It stores only what the screen needs.
- **Calculations on the server.** The page never decides "is this week past?" or "how many are done?". The
  same rule can't be written twice in two languages, and it's covered by Java tests.
- **Display-only work in the page.** Grouping the earlier-months tasks by month, splitting the list into two
  or three page columns, and filtering by the chosen status are layout, not business rules, so they stay in
  React.

## 11. Not done yet (honest list)

- Reordering the list by dragging (numbers follow the order tasks joined).
- The week opened big still reads `WeekView` and counts its own Top 5 "x of y done" on the page; moving that
  count into `WeekView` is a small follow-up.
- Carrying across a month boundary from the week box (the earlier-months bar covers it).

## 12. Interview questions to practise

1. *How do you guarantee a week never holds a task that isn't on the list?* The data model: planning into a
   week sets the month; the only API into a week takes an existing id. Plus a test.
2. *Why a modular monolith?* One user, local, simple deploy; module borders enforced by a test.
3. *Where is the Strategy pattern and why an enum?* `TaskMove`, `WeekCarryService.Action`, `BacklogSort`.
4. *How does undo work without undo code?* SQLite triggers write the reverse SQL; one request = one step.
5. *How do you test time-based rules?* Inject `Clock`, fix it in tests.
6. *What would you change for 10,000 tasks?* Batch week-box queries, add paging to the list, maybe cache the
   month view per change.
