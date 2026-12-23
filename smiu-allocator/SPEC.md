# SMIU Timetable & Classroom Allocator — Specification

## 1. Project Overview

**SMIU Timetable & Classroom Allocator** is a client-side browser app that assigns university classes to rooms and time slots in the **IT Tower** of Sindh Madressatul Islam University (SMIU), Karachi, without clashes. It visualizes step by step how AI search (**BFS**, **DFS**, **A\***) explores the state space to build a valid timetable, compares all three algorithms, and provides a **Room Finder** screen showing which of the 16 IT Tower rooms are free at a selected day and time.

## 2. Technology & Constraints

- **Stack**: Plain HTML, CSS, and JavaScript (ES modules). No backend, no build step, no runtime dependencies.
- **Graphics library decision**: Pure inline **SVG** and HTML/CSS are sufficient for the hero orb graph, card-to-orb connectors, progress ring, cost wave chart, frontier mini chart, and interactive Search Graph. **Zero CDN libraries** are used.
- **Testing**: Node's built-in test runner (`node --test`).
- **Engine isolation**: All files in `js/engine/` are pure JavaScript modules. They must never import UI code and must never reference `document` or `window`. Enforced by an automated unit test.
- **Scope**: All created and edited files live strictly inside `smiu-allocator/`.

## 3. Real Room Data (IT Tower — 16 Rooms)

Stored in `data/itTowerRooms.js`. Every room has `{ id, name, floor, type, capacity, features }`:

- `type`: `'lab'` for Computer Labs, `'lecture'` for Lecture Halls.
- `name`: `"Computer Lab 201"` for labs, `"Lecture Hall 301"` for lecture halls.
- `features`: display-only strings shown in Room Finder (never used as search constraints or cost inputs).
- There are **no ground or first floor rooms**.

| id | name | floor | type | capacity | features |
|---|---|---|---|---|---|
| IT-Lab-201 | Computer Lab 201 | 2 | lab | 45 | Advanced Workstations, AC, Projector, 1G Ethernet |
| IT-Lab-202 | Computer Lab 202 | 2 | lab | 40 | Dual Core PCs, AC, High-Speed WiFi |
| IT-Lab-203 | Computer Lab 203 | 2 | lab | 35 | Linux Terminals, AC, Digital Screen |
| IT-Lab-204 | Computer Lab 204 | 2 | lab | 40 | Windows Workstations, AC |
| IT-301 | Lecture Hall 301 | 3 | lecture | 50 | AC, Projector, Whiteboard |
| IT-302 | Lecture Hall 302 | 3 | lecture | 45 | AC, Whiteboard |
| IT-303 | Lecture Hall 303 | 3 | lecture | 50 | AC, Projector, Whiteboard |
| IT-304 | Lecture Hall 304 | 3 | lecture | 45 | AC, Whiteboard |
| IT-401 | Lecture Hall 401 | 4 | lecture | 50 | AC, Projector, Whiteboard |
| IT-402 | Lecture Hall 402 | 4 | lecture | 45 | AC, Whiteboard |
| IT-403 | Lecture Hall 403 | 4 | lecture | 55 | AC, Projector, Whiteboard |
| IT-404 | Lecture Hall 404 | 4 | lecture | 50 | AC, Projector, Smart Board |
| IT-501 | Lecture Hall 501 | 5 | lecture | 50 | AC, Projector, Whiteboard |
| IT-502 | Lecture Hall 502 | 5 | lecture | 45 | AC, Whiteboard |
| IT-503 | Lecture Hall 503 | 5 | lecture | 50 | AC, Projector, Whiteboard |
| IT-504 | Lecture Hall 504 | 5 | lecture | 45 | AC, Whiteboard |

Teachers, courses, sections, and time slots are fictional placeholders.

## 4. Problem Formulation: `P = (S, A, T, s0, G, c)`

- **State (`S`)**: Partial timetable `{ assignments, nextIndex, g }`. Classes are placed in a fixed order, one at a time. Each assignment records `{ classIndex, code, teacher, section, students, classType, roomId, roomName, roomCapacity, day, slot, slotIndex, awkward, emptySeatCost, awkwardCost, gapCost, stepCost }`.
- **Actions (`A`)**: Place `classes[nextIndex]` in one valid `(room, day, slot)` from the current scenario rooms, days, and slots.
- **Hard Constraints (5)** — an action is valid only if all five hold:
  1. **Room free**: no existing assignment uses the same `(roomId, day, slot)`.
  2. **Room capacity**: `room.capacity >= cls.students`.
  3. **Room type match**: `lab` classes only in `lab` rooms; `lecture` classes only in `lecture` rooms.
  4. **Teacher free**: no existing assignment has the same `(teacher, day, slot)`.
  5. **Section free**: no existing assignment has the same `(section, day, slot)`.
- **Transition (`T`)**: Given `(state, action)`, returns a **new** immutable-style state object with the new assignment appended, `nextIndex + 1`, and updated `g`. Never mutates the input state or its `assignments` array.
- **Initial State (`s0`)**: `{ assignments: [], nextIndex: 0, g: 0 }`.
- **Goal Test (`G`)**: `state.nextIndex === classes.length` (all classes placed).
- **Step Cost (`c`)** (always `>= 0`):
  `stepCost = (room.capacity - cls.students) * emptySeatWeight + (slot.awkward ? awkwardSlotWeight : 0) + sectionGapCost`
- **Section Gap Cost**:
  `(number of idle slots strictly between the earliest and latest class of that section on each day) * sectionGapWeight`, charged **only** when the **last** class of that section (in the fixed class order) is placed.
- **Default Weights** (editable in Formulate):
  - `emptySeatWeight = 1`
  - `awkwardSlotWeight = 10`
  - `sectionGapWeight = 15`

## 5. Algorithms & Heuristic (`js/engine/`)

- **BFS** (`bfs.js`): FIFO queue (explores shallowest depth first).
- **DFS** (`dfs.js`): LIFO stack with backtracking.
- **A\*** (`astar.js`): Binary min-heap priority queue ordered by `f = g + h`, ties broken by lower `h` (then FIFO insertion sequence for determinism).
- **Heuristic `h(n)`** (`heuristic.js`):
  For each unplaced class `i` (`nextIndex <= i < classes.length`), compute the cheapest `(room.capacity - cls.students) * emptySeatWeight + (slot.awkward ? awkwardSlotWeight : 0)` across all scenario rooms that fit `cls` (matching `type` and `capacity >= students`) and all scenario slots, ignoring clashes and section gaps. Sum across unplaced classes. Return `Infinity` if any unplaced class has no fitting room (or no slots exist).
  - **Admissibility**: Every remaining class must still be placed in some valid fitting room and slot, and actual clash/gap costs are `>= 0`. Therefore `h(n) <= h*(n)` always.
  - **Consistency (monotonicity)**: Moving from `n` to `n'` by placing class `i` decreases `h` by exactly `minCost(i)`. The actual step cost is `emptySeatCost(i, r) + awkwardCost(s) + gapCost >= minCost(i) = h(n) - h(n')`. Therefore `h(n) <= c(n, a, n') + h(n')`, and `h(goal) = 0`.
- **Node Limit**: Default `5000`. When `nodesExpanded >= nodeLimit` before reaching a goal, the algorithm halts cleanly and reports `found: false, limitReached: true`. The UI explains honestly why BFS/A\* hit the limit (exponential branching factor of timetable combinations).
- **Standard Return Object** (all 3 algorithms):
  ```js
  {
    found,
    limitReached,
    nodeLimit,
    finalState,
    totalCost,
    nodesExpanded,
    maxFrontierSize,
    durationMs,
    trace,
    graph: { nodes, edges, bestPathIds }
  }
  ```
- **Trace Entry Shape**:
  `{ step, nodeId, parentId, actionLabel, depth, g, h, f, isGoal, stateSummary, assignments, frontier }`

## 6. Scenarios & Placeholder Data (`data/sampleData.js`)

- **"Demo"** (default):
  - Days: `Mon`, `Tue`
  - Slots per day: `08:30` (awkward), `10:30`, `16:30` (awkward)
- **"Full Week"**:
  - Days: `Mon`, `Tue`, `Wed`, `Thu`, `Fri`
  - Slots per day: `08:30` (awkward), `10:00`, `11:30`, `13:00`, `14:30` (awkward)
- **Scenario Rooms**: Selectable subset (max 6) of the 16 IT Tower rooms. Original 5-room default: `IT-Lab-201`, `IT-Lab-203`, `IT-301`, `IT-302`, `IT-403` (kept for **Full Week**). In **Demo**, `IT-301` is removed (4 rooms: `IT-Lab-201`, `IT-Lab-203`, `IT-302`, `IT-403`) so A\* solves all 7 classes optimally in `1,114` nodes within the `5000` node limit (with 5 rooms, A\* hit `5000/5000`). Always displayed visibly on screen.
- **Placeholder Classes (7)**, 2 sections (`BSCS-3A`, `BSCS-3B`), 4 teachers:

| code | teacher | section | students | type |
|---|---|---|---|---|
| AI-301 | Prof. A. Khan | BSCS-3A | 36 | lecture |
| AI-301L | Prof. A. Khan | BSCS-3A | 30 | lab |
| CS-204 | Dr. S. Raza | BSCS-3A | 38 | lecture |
| SE-302 | Ms. N. Ali | BSCS-3B | 32 | lecture |
| CS-204L | Mr. T. Iqbal | BSCS-3B | 32 | lab |
| MT-201 | Dr. S. Raza | BSCS-3B | 48 | lecture |
| HU-102 | Ms. N. Ali | BSCS-3A | 34 | lecture |

- **Feasibility requirement**: A\* must finish **Demo** within the `5000` node limit. If it does not in Phase 2, reduce Demo's classes or scenario rooms (never weaken correctness or heuristics). In **Full Week**, hitting the node limit for BFS or A\* is expected and acceptable.

## 7. Screens (8 Total)

1. **Overview** — Hero screen styled after `reference/theme-reference.png` ("Futuristic Glass Lab").
2. **Formulate** — Scenario picker, editable days & slots, scenario room selector (max 6), class list editor, weights, node limit, CSV import, algorithm selector.
3. **Formal Model** — Displays `P = (S, A, T, s0, G, c)` and the plain-language admissibility/consistency explanation.
4. **Search Graph** — Interactive SVG search tree showing start, expanded, frontier, goal, and best-path nodes in distinct colors; click a node to inspect state/cost details.
5. **Trace** — Play, pause, step forward/back controls, trace table, frontier table, and honest node-limit warning banner.
6. **Timetable Grid** — Days x slots per room view, filters, full cost breakdown (`emptySeat`, `awkward`, `gap`, `total`), and clash highlighting.
7. **Compare** — Side-by-side comparison of BFS vs DFS vs A\* (found/limit, total cost, nodes expanded, max frontier, duration).
8. **Room Finder** — Searches all **16** IT Tower rooms with filters for day, slot, type, floor, minimum seats, and text search; shows room features; explicitly states availability comes from the active timetable.

## 8. Theme: "Futuristic Glass Lab"

Reference image saved at `reference/theme-reference.png` (copied from workspace `references/theme-reference.png`). Recreates visual style only — **no photo of a person**.

- CSS custom properties in `css/tokens.css`: soft light grey-white base, hot pink, violet/indigo, icy-blue glow, black solely for the main "Run Search" pill and small round action buttons.
- Pink-to-violet gradient glow rising from the bottom-left; chamfered cut-corner page frame; subtle diagonal stripe patches.
- Huge thin uppercase white staircase headline: **"SEARCH / YOUR TIMETABLE / IN MOTION"**.
- Centerpiece glowing glass orb rendering an animated inline SVG search graph.
- 6 frosted-glass cards around the orb: **Algorithm State**, **Nodes Expanded** (progress ring), **Cost Trace** (`g`, `h`, `f` wave chart), **Frontier Size** (mini chart), **Room Finder** (free-room count out of 16 + quick search input), **Live Search Preview** (play button).
- JavaScript-drawn elbow connector lines from each card anchor to the orb perimeter, recalculated on load and resize (`ResizeObserver` + window `resize`).
- Bottom-right pink button with one cut corner: **"Start Search Lab"**.
- Gentle floating animation honoring `prefers-reduced-motion: reduce`.
- Dark text on frosted-glass cards; pink reserved for accents and buttons, never small body text.
- Mobile responsive layout stacks the 6 cards neatly beneath the orb.

## 9. Folder Structure

```
smiu-allocator/
  ROLE.txt
  SPEC.md
  index.html
  css/
    tokens.css
    layout.css
    components.css
  js/
    main.js
    engine/
      state.js
      constraints.js
      heuristic.js
      bfs.js
      dfs.js
      astar.js
    ui/
      heroOrb.js
      formulatePanel.js
      formalModelPanel.js
      graph.js
      tracePanel.js
      comparePanel.js
      timetableGrid.js
      roomFinder.js
  data/
    itTowerRooms.js
    sampleData.js
  tests/
  reference/
    theme-reference.png
  EXPLAIN.md
```

## 10. State & Settings Persistence

All editable settings (weights, days, slots, scenario room subset, node limit, selected algorithm, scenario choice) and class data live in one central state object synced to `localStorage`. Any action (such as CSV import or editing a single class) always reads and merges against the latest saved state so no setting is ever overwritten or lost.

## 11. Unit Tests (Node Built-in Test Runner)

Automated tests in `tests/` must verify:
1. All 5 hard constraints
2. Goal test and state immutability
3. Section gap-cost rule (idle slots strictly between earliest and latest per day, charged only on last class of section)
4. Heuristic admissibility and consistency
5. BFS / DFS / A\* solution validity
6. A\* optimality (matches brute-force / lowest-cost feasible solution)
7. Node-limit honesty (`limitReached: true`, `found: false`, `nodesExpanded <= nodeLimit`)
8. Trace entry shape and graph consistency
9. No engine file (`js/engine/*`) imports UI code or references `document` / `window`

## 12. Assumptions

1. **Class placement order**: Fixed order equals the array order of `classes` in the active scenario (`nextIndex` goes from `0` to `classes.length - 1`).
2. **Per-day idle slot formula**: For a given section on a given day with `k` placed classes at distinct slot indices (since constraint 5 forbids two classes of the same section in the same slot), `idleSlots = (maxSlotIdx - minSlotIdx + 1) - k`. Summed over all days for that section and charged once when placing that section's last class in the fixed order.
3. **Slot ordering**: On every day, slot index order matches the scenario's `slots` array (`0, 1, 2, ...`). Each slot has `{ time: string, awkward: boolean }`.
4. **Deterministic expansion order**: Candidate actions are generated in order: `scenarioRooms` -> `days` -> `slots`. A\* breaks ties by lower `f`, then lower `h`, then lower insertion sequence number.
5. **Tree-shaped state space**: Because classes are placed strictly in fixed order `0..N-1`, two different paths never reach the same partial state at different depths; no closed-set hash deduplication is needed for correctness.
6. **Node expansion counting**: `nodesExpanded` increments each time a node is popped from the frontier for processing (goal test + child generation). Search stops as soon as `nodesExpanded >= nodeLimit` without finding a goal.
7. **Heuristic scope**: `h(n)` checks every room in the current scenario rooms and every slot in the current scenario slots (assuming slots are identical across days; if days differ in custom edits, uses the minimum awkward-slot cost across all `(day, slot)` pairs).
8. **Weights validation**: Negative weights are clamped to `0` so step costs remain non-negative (`>= 0`), preserving A\* optimality and heuristic admissibility.
9. **Active timetable for Room Finder**: Uses the most recently completed valid timetable (`found: true`). Before any valid search runs, displays an empty timetable (all 16 rooms free) and labels it clearly as `"Active timetable: None (all rooms shown free)"`.
10. **CSV import contract**: Imports only class rows (`code,teacher,section,students,type`), keeping weights, days, slots, scenario rooms, node limit, and selected algorithm intact from the latest saved state.
11. **Timetable grid clash highlighting**: Dynamically runs all 5 constraint checks across whatever assignments are shown in the grid, so valid engine results show zero clashes and any manually injected clash would be highlighted clearly.
12. **Reference image location**: The provided workspace image at `references/theme-reference.png` is copied into `smiu-allocator/reference/theme-reference.png` without editing any file outside `smiu-allocator/`.
13. **Node ES module execution**: A minimal `smiu-allocator/package.json` with `{ "type": "module" }` (no dependencies, no scripts required beyond optional test shortcut) will be added in Phase 2 so `node --test` runs ES modules directly.
14. **Zero external graph library**: Inline SVG handles all charts, orb animation, connectors, and search tree rendering so the app runs offline with zero CDN dependencies.
15. **Demo fit adjustment (applied in Phase 2)**: With all 7 classes and 5 rooms, A\* hit the `5000`-node limit. Rather than weakening any constraint or heuristic, `IT-301` was removed from Demo's default room list (`IT-Lab-201`, `IT-Lab-203`, `IT-302`, `IT-403`). All 7 classes remain, and A\* finds the optimal solution (`cost = 85`) in `1,114` expanded nodes. **Full Week** keeps the original 5-room default.
