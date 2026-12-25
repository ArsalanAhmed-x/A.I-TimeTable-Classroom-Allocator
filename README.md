# SMIU Timetable & Classroom Allocator

An AI search lab that builds **clash-free, cost-optimal university timetables** for the IT Tower at Sindh Madressatul Islam University (SMIU), Karachi.

Manual timetabling takes days in spreadsheets and breaks with every change. This project formulates timetabling as a formal search problem and solves it in milliseconds — with a mathematical proof that the answer is optimal.

## The problem

**P = (S, A, T, s₀, G, c)**

- **S** — states: partial timetables (some classes placed, some waiting)
- **A** — actions: place the next unplaced class in a valid room, day and slot
- **T** — transition: add that placement, producing a new partial timetable
- **s₀** — initial state: empty timetable
- **G** — goal: every class placed, zero clashes
- **c** — cost: what makes one timetable better than another

### Hard constraints (never violated)

Room free · room capacity fits the class · labs only in lab rooms · teacher not double-booked · section not double-booked.

### Cost model (what "good" means)

| Flaw | Weight | Meaning |
|---|---|---|
| Empty seat | 1 | Don't waste large halls on small classes |
| Awkward slot (08:30 / late) | 10 | Avoid early/late placements unless forced |
| Section gap | 15 | Don't leave students waiting between classes |

Weights are configurable policy: change them, change what the institution values.

## Algorithms compared

| Algorithm | Strategy | Demo result (7 classes, 4 rooms) |
|---|---|---|
| **BFS** | Level by level, queue (FIFO) | Hit 5,000-node limit, frontier 41,637, never past depth 4 |
| **DFS** | Dive deep, stack (LIFO) | Cost **125** in 8 nodes — fast, not optimal |
| **A\*** | Lowest **f = g + h** first | Cost **85, provably optimal**, 1,114 nodes |

### The heuristic

For each unplaced class, h(n) sums the cheapest possible placement cost over rooms that fit it, ignoring clashes and gaps. Ignoring constraints can only underestimate, so h is **admissible** (never overestimates) and **consistent** — which guarantees A* optimality. (A* with h = 0 would collapse into uniform-cost search; this project uses a real heuristic.)

With real semester data (11 classes, Full Week): DFS cost 166, A* cost **56 optimal**, zero awkward slots, zero section gaps, zero clashes.

## Features

- **Overview** — live search status, cost trace, room availability
- **Formulate** — edit classes, rooms, days, slots, weights, node limit; import classes by CSV; Demo (Mon–Tue) and Full Week (Mon–Fri) scenarios
- **Formal Model** — P=(S,A,T,s₀,G,c), heuristic definition and admissibility proof
- **Search Graph** — explored state space with highlighted solution path
- **Trace** — step-by-step expansion replay
- **Timetable** — Rooms × Days × Slots grid, clash verification, per-class cost breakdown, filters
- **Compare** — BFS vs DFS vs A* side by side: cost, nodes, frontier, runtime
- **Room Finder** — all 16 real IT Tower rooms (labs 2F, halls 3F–5F) with capacity/feature filters

## Run it

ES modules require a local server — do not double-click `index.html`.

```bash
# Option 1: VS Code Live Server (right-click index.html → Open with Live Server)
# Option 2:
python -m http.server 8000
# then open http://localhost:8000
```

## Tests

19 automated tests cover the search engine, constraints, heuristic admissibility and clash detection.

## Tech

Vanilla HTML, CSS and JavaScript (ES modules). No framework, no build step.

## Future work

Whole-building scale (100+ classes, all 16 rooms) via decomposition by program/floor, larger node budgets, teacher preferences, student-information-system integration, and a subscription service for institutions that still timetable by hand.

## Screenshots

### Overview

![Overview](docs/screenshots/overview.png)

### Formulate

![Formulate](docs/screenshots/formulate.png)

### Search Graph

![Search Graph](docs/screenshots/graph.png)

### Trace

![Trace](docs/screenshots/trace.png)

### Compare

![Algorithm comparison](docs/screenshots/compare.png)

### Timetable

![Optimal timetable](docs/screenshots/timetable.png)

---

## Author

**Arsalan Ahmed** — BSCS, Sindh Madressatul Islam University, Karachi.

## Supervisor

**Tayyab Ahmed** — AI Course Instructor, Sindh Madressatul Islam University, Karachi.
