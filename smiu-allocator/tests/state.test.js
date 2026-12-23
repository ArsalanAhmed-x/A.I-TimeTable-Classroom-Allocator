import test from 'node:test';
import assert from 'node:assert/strict';

import { IT_TOWER_ROOMS } from '../data/itTowerRooms.js';
import {
  createInitialState,
  isGoalState,
  applyAction,
  computeSectionIdleSlots,
  computeStepCost,
  computeTimetableCostBreakdown,
  normalizeWeights,
} from '../js/engine/state.js';

const roomsById = new Map(IT_TOWER_ROOMS.map((r) => [r.id, r]));

test('Initial state is empty and goal test triggers only when all classes are placed', () => {
  const classes = [
    { code: 'AI-301', teacher: 'Prof. A. Khan', section: 'BSCS-3A', students: 36, type: 'lecture' },
    { code: 'HU-102', teacher: 'Ms. N. Ali', section: 'BSCS-3A', students: 34, type: 'lecture' },
  ];

  const s0 = createInitialState();
  assert.deepEqual(s0, { assignments: [], nextIndex: 0, g: 0 });
  assert.equal(isGoalState(s0, classes), false);

  const s1 = applyAction(
    s0,
    { room: roomsById.get('IT-302'), day: 'Mon', slot: '10:30', slotIndex: 1, awkward: false },
    classes[0],
    0,
    classes,
    { emptySeatWeight: 1, awkwardSlotWeight: 10, sectionGapWeight: 15 }
  );
  assert.equal(isGoalState(s1, classes), false);

  const s2 = applyAction(
    s1,
    { room: roomsById.get('IT-302'), day: 'Mon', slot: '16:30', slotIndex: 2, awkward: true },
    classes[1],
    1,
    classes,
    { emptySeatWeight: 1, awkwardSlotWeight: 10, sectionGapWeight: 15 }
  );
  assert.equal(isGoalState(s2, classes), true);
});

test('applyAction never mutates previous state or its assignments array', () => {
  const classes = [
    { code: 'AI-301', teacher: 'Prof. A. Khan', section: 'BSCS-3A', students: 36, type: 'lecture' },
    { code: 'HU-102', teacher: 'Ms. N. Ali', section: 'BSCS-3A', students: 34, type: 'lecture' },
  ];
  const weights = { emptySeatWeight: 1, awkwardSlotWeight: 10, sectionGapWeight: 15 };

  const s0 = createInitialState();
  const s0Snapshot = structuredClone(s0);

  const s1 = applyAction(
    s0,
    { room: roomsById.get('IT-302'), day: 'Mon', slot: '08:30', slotIndex: 0, awkward: true },
    classes[0],
    0,
    classes,
    weights
  );
  const s1Snapshot = structuredClone(s1);

  const s2 = applyAction(
    s1,
    { room: roomsById.get('IT-302'), day: 'Tue', slot: '10:30', slotIndex: 1, awkward: false },
    classes[1],
    1,
    classes,
    weights
  );

  assert.deepEqual(s0, s0Snapshot);
  assert.deepEqual(s1, s1Snapshot);
  assert.notEqual(s1.assignments, s0.assignments);
  assert.notEqual(s2.assignments, s1.assignments);
  assert.equal(s2.assignments.length, 2);
});

test('Gap cost charges idle slots strictly between earliest and latest class ONLY on final class of section', () => {
  const classes = [
    { code: 'AI-301', teacher: 'Prof. A. Khan', section: 'BSCS-3A', students: 36, type: 'lecture' },
    { code: 'SE-302', teacher: 'Ms. N. Ali', section: 'BSCS-3B', students: 32, type: 'lecture' },
    { code: 'CS-204', teacher: 'Dr. S. Raza', section: 'BSCS-3A', students: 38, type: 'lecture' },
    { code: 'HU-102', teacher: 'Ms. N. Ali', section: 'BSCS-3A', students: 34, type: 'lecture' },
  ];
  const weights = { emptySeatWeight: 1, awkwardSlotWeight: 10, sectionGapWeight: 15 };
  const room = roomsById.get('IT-302'); // capacity 45

  // Class 0 (BSCS-3A, NOT final) at Mon slot 0
  const s0 = createInitialState();
  const s1 = applyAction(s0, { room, day: 'Mon', slot: '08:30', slotIndex: 0, awkward: true }, classes[0], 0, classes, weights);
  assert.equal(s1.assignments[0].gapCost, 0);

  // Class 1 (BSCS-3B, final for BSCS-3B, only 1 class) -> 0 idle slots
  const s2 = applyAction(s1, { room, day: 'Tue', slot: '10:30', slotIndex: 1, awkward: false }, classes[1], 1, classes, weights);
  assert.equal(s2.assignments[1].gapCost, 0);

  // Class 2 (BSCS-3A, NOT final yet!) at Mon slot 2 creates 1 idle slot (slot 1), but must charge 0 here!
  const s3 = applyAction(s2, { room, day: 'Mon', slot: '16:30', slotIndex: 2, awkward: true }, classes[2], 2, classes, weights);
  assert.equal(s3.assignments[2].gapCost, 0);

  // Class 3 (BSCS-3A, FINAL class of BSCS-3A) at Tue slot 0 -> Mon still has 1 idle slot (slot 1) -> charges 1 * 15 = 15!
  const s4 = applyAction(s3, { room, day: 'Tue', slot: '08:30', slotIndex: 0, awkward: true }, classes[3], 3, classes, weights);
  assert.equal(s4.assignments[3].idleSlots, 1);
  assert.equal(s4.assignments[3].gapCost, 15);

  // Breakdown sums match state.g exactly
  const breakdown = computeTimetableCostBreakdown(s4.assignments);
  assert.equal(breakdown.gapTotal, 15);
  assert.equal(breakdown.total, s4.g);

  // Standalone idle slot check across multiple days (Mon: 0 & 3 -> 2 idle; Tue: 1 & 2 -> 0 idle; Wed: 2 -> 0 idle)
  const idle = computeSectionIdleSlots(
    [
      { section: 'BSCS-3A', day: 'Mon', slotIndex: 0 },
      { section: 'BSCS-3A', day: 'Mon', slotIndex: 3 },
      { section: 'BSCS-3A', day: 'Tue', slotIndex: 1 },
      { section: 'BSCS-3A', day: 'Tue', slotIndex: 2 },
      { section: 'BSCS-3A', day: 'Wed', slotIndex: 2 },
    ],
    'BSCS-3A'
  );
  assert.equal(idle, 2);
});

test('Negative weights are clamped to 0 so step costs stay non-negative', () => {
  const normalized = normalizeWeights({ emptySeatWeight: -5, awkwardSlotWeight: -10, sectionGapWeight: -15 });
  assert.deepEqual(normalized, { emptySeatWeight: 0, awkwardSlotWeight: 0, sectionGapWeight: 0 });

  const cls = { code: 'AI-301', teacher: 'Prof. A. Khan', section: 'BSCS-3A', students: 36, type: 'lecture' };
  const cost = computeStepCost(
    createInitialState(),
    { room: roomsById.get('IT-403'), day: 'Mon', slot: '08:30', slotIndex: 0, awkward: true },
    cls,
    0,
    [cls],
    { emptySeatWeight: -1, awkwardSlotWeight: -10, sectionGapWeight: -15 }
  );
  assert.equal(cost.stepCost, 0);
});
