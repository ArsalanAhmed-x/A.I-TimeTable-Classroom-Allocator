# Implementation Plan — SMIU Timetable & Classroom Allocator

All items below are final engineering decisions. No code is written in Phase 1.

## 1. Folder Tree

```text
smiu-allocator/
  ROLE.txt
  SPEC.md
  PLAN.md
  EXPLAIN.md                     (Phase 4)
  package.json                   (Phase 2 — {"type": "module"} only, zero dependencies)
  index.html                     (Phase 3)
  css/
    tokens.css                   (Phase 3 — CSS variables: colors, glass, radii, fonts, motion)
    layout.css                   (Phase 3 — page shell, chamfered frame, hero layout, responsive grid)
    components.css               (Phase 3 — glass cards, pills, forms, tables, badges, charts, grid)
  js/
    main.js                      (Phase 3 — central store, localStorage sync, routing, controller)
    engine/                      (Phase 2 — pure ES modules, zero DOM/window/UI imports)
      state.js                   (initial state, goal test, section gap cost, immutable transition)
      constraints.js             (5 hard constraints, action generation, clash checker)
      heuristic.js               (admissible & consistent h(n), exact explanation constants)
      bfs.js                     (FIFO queue breadth-first search)
      dfs.js                     (LIFO stack depth-first search with backtracking)
      astar.js                   (binary min-heap A* search, f = g + h, tie-break by lower h)
    ui/                          (Phase 3 — pure rendering & event handlers)
      heroOrb.js                 (Overview hero: animated SVG orb graph, 6 glass cards, JS elbow connectors)
      formulatePanel.js          (Formulate: scenario, days/slots, rooms max 6, classes, weights, limit, CSV, algorithm)
      formalModelPanel.js        (Formal Model: P = (S, A, T, s0, G, c) & admissibility/consistency proof)
      graph.js                   (Search Graph: interactive SVG tree with pan/zoom/inspect)
      tracePanel.js              (Trace: playback controls, trace table, frontier table, limit warning)
      comparePanel.js            (Compare: BFS vs DFS vs A* side-by-side runner & comparison bars)
      timetableGrid.js           (Timetable Grid: days x slots per room, filters, cost breakdown, clash highlight)
      roomFinder.js              (Room Finder: all 16 IT Tower rooms, filters, features, active timetable notice)
  data/
    itTowerRooms.js              (Phase 0 — complete, exact 16 rooms)
    sampleData.js                (Phase 2 — Demo/Full Week scenarios, 7 placeholder classes, default weights & rooms)
  tests/                         (Phase 2 — Node built-in test runner, node --test)
    constraints.test.js          (Test 1: all 5 hard constraints)
    state.test.js                (Test 2: goal test & immutability; Test 3: gap-cost rule)
    heuristic.test.js            (Test 4: admissibility & consistency)
    search.test.js               (Test 5: BFS/DFS/A* validity; Test 6: A* optimality; Test 7: node-limit honesty; Test 8: trace shape)
    isolation.test.js            (Test 9: no engine file imports UI or touches document/window)
  reference/
    theme-reference.png          (Phase 0 — copied style reference)
```

## 2. Data Layer

### `data/itTowerRooms.js` (done)
- Frozen array `IT_TOWER_ROOMS` with all 16 exact rooms across floors 2–5.

### `data/sampleData.js` (Phase 2)
- `DEFAULT_WEIGHTS`: `{ emptySeatWeight: 1, awkwardSlotWeight: 10, sectionGapWeight: 15 }`.
- `DEFAULT_NODE_LIMIT`: `5000`.
- `MAX_SCENARIO_ROOMS`: `6`.
- `DEFAULT_SCENARIO_ROOM_IDS`: `['IT-Lab-201', 'IT-Lab-203', 'IT-301', 'IT-302', 'IT-403']`.
- `SCENARIOS`:
  - `demo`: `{ id: 'demo', label: 'Demo', days: ['Mon', 'Tue'], slots: [{ time: '08:30', awkward: true }, { time: '10:30', awkward: false }, { time: '16:30', awkward: true }] }`.
  - `fullWeek`: `{ id: 'fullWeek', label: 'Full Week', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], slots: [{ time: '08:30', awkward: true }, { time: '10:00', awkward: false }, { time: '11:30', awkward: false }, { time: '13:00', awkward: false }, { time: '14:30', awkward: true }] }`.
- `SAMPLE_CLASSES`: exact 7 placeholder classes (`AI-301`, `AI-301L`, `CS-204`, `SE-302`, `CS-204L`, `MT-201`, `HU-102`).
- Helper `resolveScenarioRooms(roomIds)` maps selected IDs to frozen room objects from `IT_TOWER_ROOMS`.

## 3. Engine Layer (`js/engine/` — Phase 2)

Every engine file uses pure ES modules, explicit simple comments, and zero `document`/`window`/`ui` references.

### `js/engine/state.js`
- `normalizeWeights(weights)`: clamps negative values to `0` and defaults missing fields to `{ 1, 10, 15 }`.
- `createInitialState()`: returns `{ assignments: [], nextIndex: 0, g: 0 }`.
- `isGoalState(state, classes)`: returns `state.nextIndex === classes.length`.
- `isLastClassOfSection(classes, classIndex)`: returns `true` when no later index has the same `section`.
- `computeSectionIdleSlots(assignments, section)`: groups that section's assignments by `day`, sorts slot indices, sums `(maxSlotIdx - minSlotIdx + 1) - countOnDay` across days.
- `computeGapCostIfFinal(assignmentsWithNew, cls, classIndex, classes, weights)`: returns `idleSlots * weights.sectionGapWeight` only when `isLastClassOfSection(classes, classIndex)` is `true`, else `0`.
- `computeStepCost(state, action, cls, classIndex, classes, weights)`: returns `{ emptySeatCost, awkwardCost, gapCost, stepCost, idleSlots }`.
- `applyAction(state, action, cls, classIndex, classes, weights)`: returns a brand-new `{ assignments, nextIndex, g }` with a copied `assignments` array and appended assignment record. Never mutates input state.
- `summarizeState(state, classes)`: short readable string such as `"3/7 placed | g=22"`.
- `computeTimetableCostBreakdown(assignments)`: returns `{ emptySeatTotal, awkwardTotal, gapTotal, total }`.

### `js/engine/constraints.js`
- Individual pure predicate helpers for each of the 5 hard constraints:
  1. `isRoomFree(assignments, roomId, day, slot)`
  2. `hasEnoughCapacity(room, cls)`
  3. `matchesRoomType(room, cls)`
  4. `isTeacherFree(assignments, teacher, day, slot)`
  5. `isSectionFree(assignments, section, day, slot)`
- `checkActionConstraints(assignments, cls, room, day, slot)`: returns `{ valid, violations }` naming every failed constraint.
- `getValidActions(state, problem)`: loops deterministically in order `rooms -> days -> slots` for `problem.classes[state.nextIndex]` and returns valid `{ room, day, slot, slotIndex, awkward }` actions.
- `findTimetableClashes(assignments)`: checks every pair/row against all 5 rules and returns a list of clashes referencing assignment indices (used by Timetable Grid clash highlighting).

### `js/engine/heuristic.js`
- `computeMinClassCost(cls, rooms, days, slots, weights)`: returns the cheapest `(room.capacity - cls.students) * emptySeatWeight + (slot.awkward ? awkwardSlotWeight : 0)` across all scenario rooms matching type and capacity and all available slots (`Infinity` if none fits).
- `computeHeuristic(state, problem)`: sums `computeMinClassCost` over all unplaced classes `i >= state.nextIndex`. Returns `0` when at a goal state and `Infinity` if any unplaced class has no fitting room or there are no slots.
- Exports `HEURISTIC_EXPLANATION` containing concise plain-language strings for admissibility and consistency so Formal Model displays the exact same rationale as code comments.

### Shared Search Trace & Graph Contract (used by `bfs.js`, `dfs.js`, `astar.js`)
- Each search accepts `(problem, options)` where:
  - `problem = { classes, rooms, days, slots, weights }`
  - `options = { nodeLimit = 5000, maxTraceEntries = 5000, maxFrontierSnapshot = 25 }`
- Each search initializes node `0` as `createInitialState()`, tracks `parentId`, `actionLabel`, `depth`, `g`, `h`, `f`, records graph nodes and edges, counts `nodesExpanded` when popping a node for expansion, tracks `maxFrontierSize`, measures `durationMs` via `performance.now()`, and builds `bestPathIds` by walking `parentId` from goal node back to `0`.
- Each trace entry matches the spec exactly:
  `{ step, nodeId, parentId, actionLabel, depth, g, h, f, isGoal, stateSummary, assignments, frontier }`
  (each frontier snapshot holds up to `25` entries `{ nodeId, g, h, f, label }` plus accurate frontier length via `maxFrontierSize`).
- Graph payload: `{ nodes, edges, bestPathIds }` where each node stores `{ id, parentId, depth, g, h, f, status, actionLabel, stateSummary, assignments }` (`status` is `'start' | 'expanded' | 'frontier' | 'goal'`).
- On hitting `nodeLimit`, returns `found: false, limitReached: true, finalState: null, totalCost: null` with full honest metrics, trace, and partial graph.

### `js/engine/bfs.js`
- `runBFS(problem, options)`: FIFO queue using an index head pointer (`O(1)` dequeue, no `shift()` overhead).

### `js/engine/dfs.js`
- `runDFS(problem, options)`: LIFO stack pushing children in reverse action order so the popped exploration order matches deterministic `rooms -> days -> slots` backtracking.

### `js/engine/astar.js`
- `runAStar(problem, options)`: small internal binary min-heap priority queue ordering nodes by lowest `f`, then lowest `h`, then lowest `seq` (FIFO insertion order).
- Skips inserting nodes with `h === Infinity` only? No — keep consistent reporting: if initial state has `h === Infinity`, immediately stop with `found: false, limitReached: false, nodesExpanded: 1` and trace explaining no feasible room fits. During expansion, children with `h === Infinity` are also never goal-reachable; return cleanly if frontier empties.

### Demo Feasibility Verification (Phase 2)
- Run `runAStar` on the default `demo` scenario (7 classes, 5 rooms, 2 days, 3 slots, `nodeLimit = 5000`).
- If `found === true` within `5000` nodes, keep all 7 classes and 5 rooms unchanged.
- If `limitReached === true`, reduce only Demo's class count or scenario rooms (never weaken constraints, goal test, heuristic, or optimality), update `SPEC.md` and `sampleData.js` explicitly, and re-run tests.

## 4. State Management & Persistence (`js/main.js` — Phase 3)

- Single centralized `store` persisted to `localStorage` under key `smiu_allocator_state_v1`.
- Store shape:
  `{ activeScreen, scenarioId, days, slots, roomIds, classes, weights, nodeLimit, algorithm, resultsByAlgo, activeResult, activeTimetableSource }`
- Every update function reads the latest stored state first, clones/merges only the changed slice, saves to `localStorage`, and triggers a targeted UI refresh.
- CSV import replaces **only** `classes`, preserving `weights`, `days`, `slots`, `roomIds`, `nodeLimit`, `scenarioId`, and `algorithm`.
- Switching scenario updates `scenarioId`, `days`, and `slots` (preserving `weights`, `roomIds`, `classes`, `nodeLimit`, and `algorithm`), with an explicit "Reset Defaults" button if the user wants default classes/rooms/weights back.
- `activeResult` stores the currently inspected search result (for Search Graph, Trace, Timetable Grid).
- `activeTimetableSource` always points to the most recent valid (`found: true`) search result for **Room Finder**, or `null` before any valid search completes.
- Top header navigation switches cleanly across all 8 screens with hash routing (`#overview`, `#formulate`, `#model`, `#graph`, `#trace`, `#timetable`, `#compare`, `#finder`).

## 5. Visual Design & CSS (`css/` — Phase 3)

Styled after `reference/theme-reference.png` ("Futuristic Glass Lab") with no photo of a person.

### `css/tokens.css`
- Base palette: soft light grey-white (`#f2f3f8` / `#e8eaf2`), hot pink (`#ff5fa8`), violet/indigo (`#7b61ff`), icy-blue orb glow (`#6ee7ff` / `#38bdf8`), crisp dark ink (`#151722`) on glass cards, pure black (`#0c0d12`) strictly for the `"Run Search"` pill and small round action buttons.
- Glass surface tokens: translucent white fill (`rgba(255,255,255,0.62)`), `backdrop-filter: blur(18px)`, thin white highlight border, soft shadow.
- Typography: clean geometric sans-serif (`Space Grotesk` / `Inter` system fallback stack — zero external CDN dependency, using crisp system UI sans with tight uppercase tracking for the hero headline).
- Motion tokens with `@media (prefers-reduced-motion: reduce)` disabling floating, pulsing, and orb drift.

### `css/layout.css`
- Outer rounded-chamfered frame with cut corners (`clip-path` polygon) and subtle diagonal-stripe corner patches matching `reference/theme-reference.png`.
- Pink-to-violet gradient glow rising from the bottom-left behind the staircase headline.
- Top beveled header tab: left brand badge + quick circular screen icons, centered screen tabs, right black `"Run Search"` pill button and compact menu toggle (mobile drawer).
- Overview hero layout: desktop places the glowing orb centered, 6 frosted-glass cards positioned in balanced arcs around it, huge white staircase headline bottom-left, bottom-right chamfered notch with summary blurb and hot-pink cut-corner `"Start Search Lab"` button.
- Mobile (`<= 960px`): orb centers at top, headline sits cleanly above/over gradient, and all 6 frosted-glass cards stack in a responsive column/grid below the orb with connectors gracefully hidden on narrow stacked view.

### `css/components.css`
- Frosted-glass cards, chamfered primary pink button, black pill button, circular arrow/play icon buttons, form controls, chips/room-selection toggles (enforcing max 6 rooms), trace & frontier tables, timetable room grid, clash warning badges, comparison horizontal bar charts, Room Finder cards with feature tags.

## 6. Screen-by-Screen UI Plan (`js/ui/` — Phase 3)

1. **Overview** (`heroOrb.js`)
   - Staircase thin uppercase white headline: `SEARCH / YOUR TIMETABLE / IN MOTION`.
   - Center glowing glass orb containing an animated inline SVG search graph (nodes gently orbiting/pulsing, active path glowing icy-blue).
   - 6 frosted-glass cards around the orb:
     - **Algorithm State**: active algorithm badge, status (`Ready`, `Goal Found`, `Limit Reached`), current `f` / cost readout.
     - **Nodes Expanded**: SVG circular progress ring showing `nodesExpanded / nodeLimit` with percentage.
     - **Cost Trace**: inline SVG wave chart plotting `g`, `h`, and `f` across the latest trace steps.
     - **Frontier Size**: inline SVG mini sparkline/area chart of frontier growth across trace steps.
     - **Room Finder**: live count of free rooms out of **16** IT Tower rooms at the active slot, plus quick search box that navigates into Room Finder pre-filtered.
     - **Live Search Preview**: concise summary + round black play button that runs/opens Trace playback.
   - Connector overlay `<svg>` drawn by JS reading `getBoundingClientRect()` of each card anchor dot and the orb boundary, recalculating via `ResizeObserver` and `window.resize` so connectors stay aligned at every desktop viewport size.
   - Bottom-right hot-pink button with one cut corner: `"Start Search Lab"` (opens Formulate).

2. **Formulate** (`formulatePanel.js`)
   - Scenario picker (`Demo` / `Full Week`) with clear scenario summary badge.
   - Always-visible chip bar listing which IT Tower rooms are in the active scenario (max 6 enforced).
   - Editable days list (add/remove day labels) and editable slots list (time string, `awkward` checkbox, add/remove/reorder).
   - Editable class table (add/remove/edit `code`, `teacher`, `section`, `students`, `type`).
   - CSV import file picker + inline parse preview (`code,teacher,section,students,type`), strictly updating only `classes`.
   - Editable weights (`emptySeatWeight`, `awkwardSlotWeight`, `sectionGapWeight`) and `nodeLimit`.
   - Algorithm selector (`BFS`, `DFS`, `A*`) and `"Run Search"` action button.

3. **Formal Model** (`formalModelPanel.js`)
   - Structured cards presenting `P = (S, A, T, s0, G, c)` using live scenario numbers (room count, day count, slot count, class count, weights).
   - All 5 hard constraints enumerated clearly.
   - Dedicated section explaining `h(n)` admissibility and consistency (consuming `HEURISTIC_EXPLANATION` from `js/engine/heuristic.js`) with a live worked example from the active classes.

4. **Search Graph** (`graph.js`)
   - Pure inline SVG layered tree layout computed from `graph.nodes`, `graph.edges`, and `graph.bestPathIds`.
   - Distinct color legend: **Start**, **Expanded**, **Frontier**, **Goal**, **Best Path** (edge & node highlight).
   - Supports pan, zoom controls, node cap notice when tree is huge (e.g., renders the explored slice cleanly with best path guaranteed visible), and click-to-inspect side panel showing `nodeId`, `actionLabel`, `depth`, `g`, `h`, `f`, `stateSummary`, and placed classes.

5. **Trace** (`tracePanel.js`)
   - Playback toolbar: **Play**, **Pause**, **Step Back**, **Step Forward**, **Reset**, step scrubber slider, speed selector.
   - Honest node-limit warning banner when `limitReached === true` explaining why BFS/A\* hit the node cap (exponential branching factor across rooms × days × slots).
   - Highlighted current step card showing `g`, `h`, `f`, depth, and action.
   - Trace table (clickable rows jump playback step) and live Frontier table for the selected step.

6. **Timetable Grid** (`timetableGrid.js`)
   - Room-by-room **Days × Slots** schedule grid displaying code, teacher, section, students, and room type/capacity.
   - Filters by room, section, teacher, and day.
   - Full cost breakdown summary (`emptySeatTotal`, `awkwardTotal`, `gapTotal`, `totalCost`) plus per-class step cost tooltip/row list.
   - Dynamic clash highlighting driven by `findTimetableClashes(assignments)` (red outline + violation explanation banner if any constraint fails).

7. **Compare** (`comparePanel.js`)
   - Single **"Run All 3 (BFS, DFS, A\*)"** button using the current scenario, rooms, classes, weights, and node limit.
   - Side-by-side summary cards and comparison table: status (`Goal Found` / `Limit Reached` / `No Solution`), total cost, nodes expanded, max frontier size, runtime (ms).
   - Inline SVG horizontal comparison bars for nodes expanded, max frontier, and total cost.
   - One-click button on each algorithm row to inspect its Search Graph, Trace, or Timetable.
   - Plain-language takeaway banner highlighting optimality (A\* lowest cost vs DFS/BFS) or honest node-limit behavior.

8. **Room Finder** (`roomFinder.js`)
   - Uses **all 16** IT Tower rooms from `IT_TOWER_ROOMS`.
   - Prominent source banner: explicitly states whether availability comes from the latest valid search timetable (with algorithm & cost) or from an empty timetable (none yet run).
   - Filters: day, slot, room type (`all` / `lab` / `lecture`), floor (`all` / `2` / `3` / `4` / `5`), minimum seats, and text search (matches id, name, features).
   - Displays free/occupied count out of 16 and a card grid showing room name, ID, floor badge, type badge, capacity, status badge (Free or occupied class/teacher/section), and display-only `features` chips.

## 7. Automated Unit Test Plan (`tests/` — Phase 2)

Executed via `node --test` from inside `smiu-allocator/`:

1. `tests/constraints.test.js` — **All 5 hard constraints**:
   - Rejects occupied room at same `(room, day, slot)`.
   - Rejects insufficient capacity (`capacity < students`).
   - Rejects lab class in lecture hall and lecture class in lab room.
   - Rejects teacher double-booking at same `(teacher, day, slot)`.
   - Rejects section double-booking at same `(section, day, slot)`.
   - Accepts valid placement when all 5 pass.
2. `tests/state.test.js` — **Goal test, state immutability, and gap-cost rule**:
   - Initial state is empty (`nextIndex === 0`, `g === 0`).
   - Goal test returns `false` for partial states and `true` only when `nextIndex === classes.length`.
   - `applyAction` never mutates previous state or its `assignments` array (`deepStrictEqual` snapshot before/after).
   - Gap cost is `0` when placing a non-final class of a section (even if an idle slot exists).
   - Gap cost equals `idleSlots * sectionGapWeight` on the section's final class, summed accurately across multiple days and ignoring days with only 1 class.
   - Step cost is always `>= 0` even if negative weights are passed.
3. `tests/heuristic.test.js` — **Heuristic admissibility and consistency**:
   - Returns `0` at goal states.
   - Returns `Infinity` when any unplaced class has no fitting room or slots list is empty.
   - Admissibility: across a small exhaustive solvable problem, `h(n) <= h*(n)` holds for every reachable state.
   - Consistency: across every parent→child transition `(n, a, n')`, `h(n) <= c(n, a, n') + h(n')`.
4. `tests/search.test.js` — **Validity, A\* optimality, node-limit honesty, and trace shape**:
   - BFS, DFS, and A\* each return valid clash-free goal states on a solvable problem (`findTimetableClashes` is empty, goal test passes, recomputed cost equals `totalCost`).
   - A\* total cost matches the exact brute-force global minimum cost on a small test instance (both with zero gap weight and non-zero gap weight).
   - Setting a tight `nodeLimit` (e.g., `3`) produces `found: false`, `limitReached: true`, `nodesExpanded <= nodeLimit`, `finalState: null`, `totalCost: null`.
   - Every trace entry has all required keys (`step`, `nodeId`, `parentId`, `actionLabel`, `depth`, `g`, `h`, `f`, `isGoal`, `stateSummary`, `assignments`, `frontier`) and `graph` contains `{ nodes, edges, bestPathIds }` where `bestPathIds` links start node `0` to the goal node.
   - Verifies A\* succeeds on the `demo` scenario within `5000` nodes.
5. `tests/isolation.test.js` — **Zero DOM/UI references in engine**:
   - Reads every `.js` file in `js/engine/` and asserts no reference to `document`, `window`, `localStorage`, or imports from `../ui/` or `/ui/`.

## 8. Documentation & Review Plan (Phase 4)

- Write `EXPLAIN.md` in plain student-friendly language: file-by-file map, how BFS/DFS/A\* work, `P = (S, A, T, s0, G, c)` walkthrough, heuristic admissibility/consistency explanation, and 15 likely teacher viva questions with short clear answers.
- Perform an honest line-by-line review against `SPEC.md` and list any missing items or trade-offs.
