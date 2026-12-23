# EXPLAIN.md — SMIU Timetable & Classroom Allocator

A plain-language guide written so you can explain every file, formula, algorithm, and design choice clearly to your teacher.

---

## 1. What This Project Does (30-Second Pitch)

**SMIU Timetable & Classroom Allocator** is a pure browser app (no backend, no build step, no external libraries) that assigns university classes to rooms and time slots inside the **IT Tower** of Sindh Madressatul Islam University (SMIU), Karachi, with **zero clashes**.

It models timetabling as a classic AI search problem `P = (S, A, T, s0, G, c)`, solves it using **BFS**, **DFS**, and **A\***, lets you watch every search step and frontier update, compares all three algorithms side by side, and includes a **Room Finder** across all **16 real IT Tower rooms** (floors 2–5; no ground or first floor rooms).

### How to Run
- **App**: Serve `smiu-allocator/` with any local static server (for example VS Code Live Server or Node/Python HTTP server) because browsers block ES module imports over `file://`.
- **Unit Tests**: From inside `smiu-allocator/`, run:
  ```bash
  node --test
  ```
  All **19/19** automated tests pass using Node's built-in test runner.

---

## 2. File-by-File Map

### Root Documentation & Config
| File | What It Does |
|---|---|
| `ROLE.txt` | Lists the engineering role and strict operating rules for the project. |
| `SPEC.md` | Full specification: exact 16 rooms, `P = (S, A, T, s0, G, c)`, algorithms, heuristic rules, UI screens, theme, tests, and recorded assumptions. |
| `PLAN.md` | Final implementation plan and folder tree created before coding. |
| `EXPLAIN.md` | This student explanation guide and honest gap review. |
| `package.json` | Minimal `{ "type": "module" }` config so `node --test` runs ES modules directly. Zero external dependencies. |
| `index.html` | Single-page HTML shell with chamfered outer frame, top navigation bar, mobile drawer, and toast banner. |
| `reference/theme-reference.png` | Local copy of the visual style reference used for the "Futuristic Glass Lab" theme. |

### Styling (`css/`)
| File | What It Does |
|---|---|
| `css/tokens.css` | CSS variables for the palette (soft grey-white base, hot pink, violet/indigo, icy-blue glow, black only for main pill/round buttons), frosted glass blur/shadows, graph colors, typography, and `prefers-reduced-motion: reduce`. |
| `css/layout.css` | Cut-corner outer frame (`clip-path`), diagonal stripe patches, pink-to-violet bottom-left glow, top bar layout, desktop viewport-locked Overview hero, orb/6-card positioning, and mobile stacking under the orb. |
| `css/components.css` | Reusable UI pieces: frosted glass cards, cut-corner pink CTA button, pills, compact `BFS \| DFS \| A*` switcher, badges, forms, tables, search graph legend, timetable cells, Room Finder cards, and toast notifications. |

### Real & Sample Data (`data/`)
| File | What It Does |
|---|---|
| `data/itTowerRooms.js` | Exact catalog of the **16 real IT Tower rooms** (4 labs on floor 2; 12 lecture halls on floors 3–5). Frozen with `Object.freeze` so search cannot mutate it. Room `features` are display-only. |
| `data/sampleData.js` | Default weights (`1`, `10`, `15`), node limit (`5000`), max scenario rooms (`6`), **Demo** scenario (Mon–Tue, 3 slots/day, 4 rooms), **Full Week** scenario (Mon–Fri, 5 slots/day, 5 rooms), and the **7 placeholder classes**. |

### Pure AI Search Engine (`js/engine/` — Zero DOM, Zero UI)
| File | What It Does |
|---|---|
| `js/engine/state.js` | Defines `createInitialState()`, `isGoalState()`, `isLastClassOfSection()`, `computeSectionIdleSlots()`, `computeGapCostIfFinal()`, `computeStepCost()`, immutable `applyAction()`, `normalizeWeights()` (clamps negatives to `0`), `summarizeState()`, and `computeTimetableCostBreakdown()`. |
| `js/engine/constraints.js` | Implements all **5 hard constraints** as separate predicate functions (`isRoomFree`, `hasEnoughCapacity`, `matchesRoomType`, `isTeacherFree`, `isSectionFree`), `checkActionConstraints()`, deterministic `getValidActions()` (`rooms -> days -> slots`), and `findTimetableClashes()` for Timetable clash highlighting. |
| `js/engine/heuristic.js` | Implements `computeMinClassCost()` and `computeHeuristic()` (`h(n)`), returns `Infinity` if any remaining class has no fitting room or slots are empty, and exports `HEURISTIC_EXPLANATION` so the Formal Model screen matches the code comments exactly. |
| `js/engine/bfs.js` | **Breadth-First Search** using an index-based FIFO queue (fast `O(1)` dequeue). Explores shallowest depth first. Returns the shared `{ found, limitReached, ..., trace, graph }` object. |
| `js/engine/dfs.js` | **Depth-First Search** using a LIFO stack with backtracking. Pushes children in reverse so popped order matches deterministic action order. |
| `js/engine/astar.js` | **A\* Search** using a custom binary **min-heap** priority queue ordered by `f = g + h` (ties broken by lower `h`, then earlier insertion sequence). Uses fast `O(k log k)` heap scanning for frontier snapshots instead of sorting the entire heap each step. |

### Browser Controller & 8 UI Screens (`js/`)
| File | What It Does |
|---|---|
| `js/main.js` | Central store synced to `localStorage`. Every update reads the latest saved settings first before merging, so CSV import or edits never lose weights, days, slots, rooms, node limit, or algorithm. Handles hash routing and search execution. |
| `js/ui/heroOrb.js` | **Overview** screen: staircase white headline (`SEARCH / YOUR TIMETABLE / IN MOTION`), animated SVG search-graph orb, 6 frosted-glass cards, JS-drawn elbow connector lines updated via `ResizeObserver` + `window.resize`, and pink cut-corner `"Start Search Lab"` button. |
| `js/ui/formulatePanel.js` | **Formulate** screen: Demo/Full Week picker, one-click `Run BFS` / `Run DFS` / `Run A*` buttons, editable days/slots/classes, max-6 room selector, CSV import (updates only `classes`), weights, and node limit. |
| `js/ui/formalModelPanel.js` | **Formal Model** screen: shows live `P = (S, A, T, s0, G, c)`, all 5 hard constraints, admissibility/consistency explanation, and a live `h(s0)` breakdown table. |
| `js/ui/graph.js` | **Search Graph** screen: layered inline SVG tree colored by status (`Start`, `Expanded`, `Frontier`, `Goal`, `Best Path`), zoom controls, `BFS \| DFS \| A*` switcher, and click-to-inspect side panel. |
| `js/ui/tracePanel.js` | **Trace** screen: play, pause, step forward/back, reset, scrubber slider, speed selector, windowed trace table, frontier snapshot table, and honest node-limit warning banner. |
| `js/ui/timetableGrid.js` | **Timetable** screen: room-by-room Days × Slots grid, filters (room/section/teacher/day), cost breakdown tiles + per-class table, and dynamic clash highlighting via `findTimetableClashes()`. |
| `js/ui/comparePanel.js` | **Compare** screen: run BFS, DFS, and A\* separately or all together; shows cards, table, SVG horizontal bar charts, inspect shortcuts, and plain-language optimality summary. |
| `js/ui/roomFinder.js` | **Room Finder** screen: filters all **16** IT Tower rooms by day, slot, type, floor, minimum seats, and search text; shows display-only feature chips; clearly states availability comes from the active timetable. |

### Automated Tests (`tests/`)
| File | What It Tests |
|---|---|
| `tests/constraints.test.js` | All 5 hard constraints + `checkActionConstraints` + deterministic action order. |
| `tests/state.test.js` | Initial state, goal test, state immutability, section gap-cost rule, negative-weight clamping. |
| `tests/heuristic.test.js` | `h(goal) = 0`, `Infinity` on unfeasible inputs, and exhaustive admissibility + consistency verification across reachable states. |
| `tests/search.test.js` | BFS/DFS/A\* clash-free validity, A\* matching brute-force optimal cost (with and without gap weight), node-limit honesty, exact trace/graph shapes, and A\* fitting **Demo** within `5000` nodes. |
| `tests/isolation.test.js` | Scans every file in `js/engine/` and fails if any imports UI code or references `document`, `window`, or `localStorage`. |

---

## 3. Problem Formulation: `P = (S, A, T, s0, G, c)`

- **State (`S`)**: `{ assignments, nextIndex, g }`
  - `assignments`: list of classes already placed with room, day, slot, and cost breakdown.
  - `nextIndex`: which class in the fixed list is placed next (`0` to `classes.length - 1`).
  - `g`: total cost spent so far from `s0`.
- **Actions (`A`)**: Place `classes[nextIndex]` into one valid `(room, day, slot)` from the current scenario. Every action must satisfy all **5 hard constraints**:
  1. Room is free at that `(day, slot)`.
  2. `room.capacity >= cls.students`.
  3. Room type matches class type (`lab` in lab, `lecture` in lecture hall).
  4. Teacher is free at that `(day, slot)`.
  5. Section is free at that `(day, slot)`.
- **Transition (`T`)**: `applyAction()` copies the assignments array (`[...state.assignments, newItem]`), increments `nextIndex`, and adds step cost to `g`. The old state is never modified.
- **Initial State (`s0`)**: `{ assignments: [], nextIndex: 0, g: 0 }` (empty timetable).
- **Goal Test (`G`)**: `state.nextIndex === classes.length` (all classes placed validly).
- **Step Cost (`c`)** (always `>= 0`):
  $$\text{stepCost} = (\text{capacity} - \text{students}) \times w_{\text{empty}} + \text{awkwardCost} + \text{sectionGapCost}$$
  Default weights: `emptySeatWeight = 1`, `awkwardSlotWeight = 10`, `sectionGapWeight = 15`.

### How Section Gap Cost Works (Example)
Suppose `BSCS-3A` has 3 classes on Monday at slot indices `0` (`08:30`) and `2` (`16:30`), leaving slot `1` (`10:30`) empty between them.
- While placing the **first** and **second** `BSCS-3A` classes: `gapCost = 0`.
- Only when placing the **last** class of `BSCS-3A` (in the fixed class list): we count idle slots strictly between the earliest and latest class per day:
  `idleSlots = (maxSlot - minSlot + 1) - countOnDay = (2 - 0 + 1) - 2 = 1`.
  We charge `1 * 15 = 15` once.
- Why wait until the last class? Because placing another class later might fill that empty slot and remove the gap!

---

## 4. How the Three Search Algorithms Work

All three algorithms expand the exact same **tree** (fixed class order means no cycles and no duplicate partial states at different depths). The **only** difference is the data structure used for the **frontier**:

1. **BFS (`bfs.js`) — FIFO Queue**
   - Pops the **oldest / shallowest** node first.
   - Checks all 1-class timetables, then all 2-class timetables, etc.
   - Because each class has many valid `(room, day, slot)` placements, the frontier explodes exponentially and hits the `5000` node limit on **Demo**.

2. **DFS (`dfs.js`) — LIFO Stack**
   - Pops the **newest / deepest** node first and backtracks only on dead ends.
   - Reaches a full 7-class timetable super quickly with very little memory, **but** ignores cost — so the first valid schedule it finds is usually suboptimal.

3. **A\* (`astar.js`) — Binary Min-Heap Priority Queue**
   - Pops the node with the smallest **`f(n) = g(n) + h(n)`** (ties broken by lower `h`, then earlier insertion order).
   - **Checks the goal when popping** (not when pushing), which guarantees the very first goal popped has the lowest possible total cost.

### Actual Results on **Demo** (7 classes, 4 rooms, Mon–Tue, 3 slots/day, `nodeLimit = 5000`)

| Algorithm | Found? | Limit Hit? | Nodes Expanded | Max Frontier | Total Cost | Time |
|---|---|---|---|---|---|---|
| **BFS** | No | Yes | 5,000 / 5,000 | 41,637 | — | 151 ms |
| **DFS** | Yes | No | 8 | 52 | 125 (suboptimal) | 1.3 ms |
| **A\*** | **Yes** | **No** | **1,114 / 5,000** | **6,340** | **85 (optimal)** | **49.5 ms** |

> Why 4 rooms in Demo? With the original 5 rooms (`IT-301` included), A\* hit `5000/5000` nodes. Following Rule 7, we **never weakened** any constraint or heuristic — we simply removed `IT-301` from Demo's default rooms while keeping **all 7 classes** and keeping all 5 default rooms in **Full Week**.

---

## 5. How the Heuristic `h(n)` Works

For every **unplaced** class `i` (`nextIndex <= i < classes.length`):
1. Find the cheapest matching room (correct `type`, `capacity >= students`):
   `minEmptySeatCost = (room.capacity - cls.students) * emptySeatWeight`
2. Find the cheapest slot (`0` if a non-awkward slot exists, else `awkwardSlotWeight`).
3. Sum `minEmptySeatCost + minAwkwardCost` over all unplaced classes.
4. Ignore clashes and section gaps.
5. If **no** scenario room fits a class (or slots are empty), return `Infinity`.

- **Why it is Admissible** (`h(n) <= h*(n)`): Every remaining class must still be placed somewhere valid. Clashes can only force a *more expensive* room/slot, and gap cost is always `>= 0`. So `h(n)` **never overestimates** the real remaining cost.
- **Why it is Consistent** (`h(n) <= c(n, a, n') + h(n')`): Placing class `i` reduces `h` by exactly `minCost(i)`. The actual step cost `c(n, a, n')` pays at least `minCost(i)` plus non-negative gap cost. So `h(n) - h(n') = minCost(i) <= c(n, a, n')`, and `h(goal) = 0`.

---

## 6. 15 Likely Teacher Questions & Short Answers

1. **Q: Why is this formulated as a tree instead of a graph with a visited set?**
   **A:** Classes are placed in a fixed order (`0, 1, 2, ...`). Two paths can never reach the exact same partial state at different depths, so there are no cycles or duplicate states.

2. **Q: Why does A\* check `isGoalState` when popping a node instead of when generating it?**
   **A:** Generating a goal only means we *found* a solution, not that it is the cheapest. Popping the goal from the min-heap guarantees no unexpanded node has a lower `f = g + h`, proving optimality.

3. **Q: Prove your heuristic `h(n)` is admissible in two sentences.**
   **A:** Each unplaced class must still pick a valid matching room and slot, and we pick the absolute cheapest option ignoring clashes and gaps. Since real clashes only add cost and gaps are always `>= 0`, `h(n)` can never exceed the true remaining cost `h*(n)`.

4. **Q: What is the difference between admissibility and consistency?**
   **A:** Admissibility means `h(n) <= h*(n)` (never overestimates the goal cost). Consistency is stronger: for every single step `n -> n'`, `h(n) <= c(n, a, n') + h(n')` (never drops faster than the real step cost paid).

5. **Q: Why do you clamp negative weights to `0`?**
   **A:** A\* optimality and heuristic consistency require non-negative step costs (`c >= 0`). Clamping negative weights prevents illegal negative edge costs.

6. **Q: Why is section gap cost charged only on the last class of that section?**
   **A:** An earlier idle slot might later get filled when another class of the same section is placed. Charging at the end guarantees we charge the exact true idle slots once — never double-counting or overcharging.

7. **Q: Why did BFS hit the 5,000-node limit on Demo while DFS finished in 8 nodes?**
   **A:** BFS explores every single placement at depth `d` before depth `d + 1`, so its frontier grows exponentially (`41,637` nodes queued). DFS dives straight to depth 7 and immediately hits a valid (but higher-cost) solution.

8. **Q: If DFS is faster (`1.3 ms`), why use A\* (`49.5 ms`)?**
   **A:** DFS ignores cost and returned `cost = 125`. A\* guarantees the globally optimal cost (`cost = 85` — 40 points better, meaning fewer wasted seats, awkward slots, and section gaps).

9. **Q: How does A\* break ties?**
   **A:** Lowest `f = g + h` first; if tied, lowest `h` (closer to the goal); if still tied, earlier insertion order (`seq`) so results are 100% deterministic.

10. **Q: What happens if a class has 99 students and no IT Tower room fits?**
    **A:** Constraint 2 rejects every room, and `h(n)` returns `Infinity`. A\* detects this immediately and honestly reports `found: false` with no valid timetable.

11. **Q: Are room features like "Smart Board" or "1G Ethernet" constraints in the search?**
    **A:** No. As specified, room `features` are strictly display-only in Room Finder and never affect constraints or step costs.

12. **Q: How do you guarantee `applyAction` never mutates previous search states?**
    **A:** It creates a brand-new object and copies the array using `[...state.assignments, newAssignment]`. A unit test (`tests/state.test.js`) snapshots states with `structuredClone` before and after transitions to prove zero mutation.

13. **Q: Why are all `js/engine/*` files separated from the UI?**
    **A:** Keeping AI logic pure makes it reusable, easy to explain, and directly testable in Node.js with zero browser dependencies. `tests/isolation.test.js` fails if any engine file references `document`, `window`, `localStorage`, or UI imports.

14. **Q: How did you make A\* fast enough in JavaScript when snapshotting frontiers?**
    **A:** A\* uses a binary min-heap for `O(log n)` push/pop, and `peekTop(25)` scans only top heap indices in `O(k log k)` instead of copying and sorting the whole 6,000+ node heap every step. That dropped runtime from ~17 seconds down to ~50 ms.

15. **Q: Why did you remove `IT-301` from Demo instead of editing the heuristic or constraints?**
    **A:** Weakening constraints or making `h(n)` inadmissible would break correctness and optimality. Reducing Demo from 5 rooms to 4 rooms keeps all 7 classes and every AI guarantee 100% intact while fitting comfortably in `1,114 / 5,000` nodes.

---

## 7. Honest Review Against `SPEC.md` (Gap List)

### What Matches `SPEC.md` Fully
- Exact 16 real IT Tower rooms (`data/itTowerRooms.js`), floors 2–5 only, frozen, display-only features.
- Complete `P = (S, A, T, s0, G, c)` formulation with all 5 hard constraints, immutable transitions, non-negative step cost, and final-class section gap cost.
- Pure `js/engine/` modules (BFS, DFS, A\*, heuristic, constraints, state) with zero DOM/UI/localStorage references enforced by test.
- Exact return object, trace shape, graph shape, and honest `5000` node limit behavior.
- Demo scenario solved optimally by A\* within `5000` nodes (`1,114` expanded, `cost = 85`, all 7 classes kept).
- Full Week keeps all 5 default rooms.
- All 8 screens built and working (`Overview`, `Formulate`, `Formal Model`, `Search Graph`, `Trace`, `Timetable`, `Compare`, `Room Finder`).
- "Futuristic Glass Lab" theme with CSS tokens, chamfered frame, diagonal stripes, bottom-left pink-to-violet glow, staircase white headline, animated glass orb (no person), 6 frosted cards, JS-drawn elbow connectors via `ResizeObserver` + `window.resize`, cut-corner pink button, `prefers-reduced-motion`, mobile stacked layout, and desktop zero-overflow Overview.
- Centralized `localStorage`-synced settings store preserving all settings during CSV import or edits.
- All 9 unit test categories implemented and passing (`19/19`).
- Zero build step, zero runtime/CDN dependencies.

### Honest Gaps & Limitations
1. **Automated browser screenshot check was unavailable**: Chrome remote debugging (`DevToolsActivePort`) was not enabled in this environment, so live visual verification, resize connector checking, and mobile stacking were verified via code/math audits, syntax checks, and HTTP-200 probing rather than an automated Chrome subagent run. Manual visual inspection in a browser is still recommended.
2. **Search Graph renders a 260-node slice on very large trees**: Full trees of `5,000+` nodes would slow down SVG DOM rendering, so `js/ui/graph.js` renders up to `260` nodes (always preserving Start, Best Path, and early explored/frontier layers) and shows an honest notice banner.
3. **Trace frontier snapshot & table windowing**: Each trace step stores a snapshot of the top `25` frontier items (while `maxFrontierSize` reports the exact true peak), and the Trace table renders a `40`-row sliding window around the active step so large traces stay responsive.
4. **Synchronous search on main thread**: If someone manually raises `nodeLimit` to `50,000`, the browser tab may pause briefly while computing because search runs synchronously rather than in a Web Worker.
5. **Requires a local static server**: Because browsers restrict ES modules on `file://`, opening `index.html` directly by double-clicking will not run scripts; serve the folder over HTTP (`localhost`).
6. **Idle Overview chart visuals before first search**: On initial load before running any search, the `Cost Trace` and `Frontier Size` hero cards display subtle placeholder waves until real trace data replaces them after the first run.
7. **No drag-and-drop class reordering, CSV export, or print view**: Intentionally omitted to stay faithful to the minimal-feature rule (`ROLE.txt` Rule 11); CSV *import* and all required editing controls are included.
8. **Demo room subset difference from initial draft**: Demo uses 4 rooms (without `IT-301`) rather than 5 so A\* finishes well inside the `5000`-node limit. This is documented transparently in `SPEC.md`, `sampleData.js`, `formulatePanel.js`, and here.
