// Placeholder scenarios, default weights, and sample classes.
// Teachers, courses, sections, and time slots are fictional placeholders.
// Rooms always come from the real 16-room catalog in itTowerRooms.js.

import { IT_TOWER_ROOMS } from './itTowerRooms.js';

export const DEFAULT_WEIGHTS = Object.freeze({
  emptySeatWeight: 1,
  awkwardSlotWeight: 10,
  sectionGapWeight: 15,
});

export const DEFAULT_NODE_LIMIT = 5000;
export const MAX_SCENARIO_ROOMS = 6;

// Default room subsets per scenario.
// Full Week keeps the original 5-room subset.
// Demo trims IT-301 (5 -> 4 rooms) so A* solves ALL 7 classes optimally within the 5000-node limit
// (1,114 nodes expanded vs 5,000 limit hit with 5 rooms). Correctness is never weakened.
export const FULL_WEEK_ROOM_IDS = Object.freeze([
  'IT-Lab-201',
  'IT-Lab-203',
  'IT-301',
  'IT-302',
  'IT-403',
]);

export const DEMO_ROOM_IDS = Object.freeze([
  'IT-Lab-201',
  'IT-Lab-203',
  'IT-302',
  'IT-403',
]);

export const DEFAULT_SCENARIO_ROOM_IDS = DEMO_ROOM_IDS;

// Both scenarios keep exact days and placeholder slots from the project spec.
export const SCENARIOS = Object.freeze({
  demo: Object.freeze({
    id: 'demo',
    label: 'Demo',
    defaultRoomIds: DEMO_ROOM_IDS,
    days: Object.freeze(['Mon', 'Tue']),
    slots: Object.freeze([
      Object.freeze({ time: '08:30', awkward: true }),
      Object.freeze({ time: '10:30', awkward: false }),
      Object.freeze({ time: '16:30', awkward: true }),
    ]),
  }),
  fullWeek: Object.freeze({
    id: 'fullWeek',
    label: 'Full Week',
    defaultRoomIds: FULL_WEEK_ROOM_IDS,
    days: Object.freeze(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']),
    slots: Object.freeze([
      Object.freeze({ time: '08:30', awkward: true }),
      Object.freeze({ time: '10:00', awkward: false }),
      Object.freeze({ time: '11:30', awkward: false }),
      Object.freeze({ time: '13:00', awkward: false }),
      Object.freeze({ time: '14:30', awkward: true }),
    ]),
  }),
});

// Exact 7 placeholder classes across 2 sections (BSCS-3A, BSCS-3B) and 4 teachers.
export const SAMPLE_CLASSES = Object.freeze([
  Object.freeze({
    code: 'AI-301',
    teacher: 'Prof. A. Khan',
    section: 'BSCS-3A',
    students: 36,
    type: 'lecture',
  }),
  Object.freeze({
    code: 'AI-301L',
    teacher: 'Prof. A. Khan',
    section: 'BSCS-3A',
    students: 30,
    type: 'lab',
  }),
  Object.freeze({
    code: 'CS-204',
    teacher: 'Dr. S. Raza',
    section: 'BSCS-3A',
    students: 38,
    type: 'lecture',
  }),
  Object.freeze({
    code: 'SE-302',
    teacher: 'Ms. N. Ali',
    section: 'BSCS-3B',
    students: 32,
    type: 'lecture',
  }),
  Object.freeze({
    code: 'CS-204L',
    teacher: 'Mr. T. Iqbal',
    section: 'BSCS-3B',
    students: 32,
    type: 'lab',
  }),
  Object.freeze({
    code: 'MT-201',
    teacher: 'Dr. S. Raza',
    section: 'BSCS-3B',
    students: 48,
    type: 'lecture',
  }),
  Object.freeze({
    code: 'HU-102',
    teacher: 'Ms. N. Ali',
    section: 'BSCS-3A',
    students: 34,
    type: 'lecture',
  }),
]);

// Maps selected room IDs back to the exact frozen room objects (preserving order).
export function resolveScenarioRooms(roomIds) {
  const byId = new Map(IT_TOWER_ROOMS.map((room) => [room.id, room]));
  return roomIds.map((id) => byId.get(id)).filter(Boolean);
}

// Builds a plain mutable copy of a scenario's days and slots for editing in UI.
export function cloneScenarioSchedule(scenarioId) {
  const scenario = SCENARIOS[scenarioId] || SCENARIOS.demo;
  return {
    days: [...scenario.days],
    slots: scenario.slots.map((slot) => ({ time: slot.time, awkward: slot.awkward })),
  };
}
