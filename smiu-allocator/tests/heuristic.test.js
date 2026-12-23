import test from 'node:test';
import assert from 'node:assert/strict';

import { IT_TOWER_ROOMS } from '../data/itTowerRooms.js';
import { DEFAULT_WEIGHTS, DEFAULT_SCENARIO_ROOM_IDS, SCENARIOS, SAMPLE_CLASSES, resolveScenarioRooms } from '../data/sampleData.js';
import { createInitialState, isGoalState, applyAction } from '../js/engine/state.js';
import { getValidActions } from '../js/engine/constraints.js';
import { computeHeuristic, computeMinClassCost } from '../js/engine/heuristic.js';

const roomsById = new Map(IT_TOWER_ROOMS.map((r) => [r.id, r]));

// Helper: computes exact optimal remaining cost h*(state) by exhaustive recursion on small problems.
function computeExactRemainingCost(state, problem) {
  if (isGoalState(state, problem.classes)) {
    return 0;
  }
  const actions = getValidActions(state, problem);
  if (actions.length === 0) {
    return Infinity;
  }
  const cls = problem.classes[state.nextIndex];
  let best = Infinity;
  for (const action of actions) {
    const nextState = applyAction(state, action, cls, state.nextIndex, problem.classes, problem.weights);
    const stepCost = nextState.g - state.g;
    const rem = computeExactRemainingCost(nextState, problem);
    const total = stepCost + rem;
    if (total < best) {
      best = total;
    }
  }
  return best;
}

test('Heuristic is 0 at goal state and Infinity when no room fits or slots are empty', () => {
  const demoRooms = resolveScenarioRooms(DEFAULT_SCENARIO_ROOM_IDS);
  const problem = {
    classes: SAMPLE_CLASSES,
    rooms: demoRooms,
    days: [...SCENARIOS.demo.days],
    slots: [...SCENARIOS.demo.slots],
    weights: { ...DEFAULT_WEIGHTS },
  };

  assert.equal(computeHeuristic({ assignments: [], nextIndex: SAMPLE_CLASSES.length, g: 42 }, problem), 0);

  // Too many students for every room in IT Tower
  const impossibleClass = { code: 'BIG-999', teacher: 'Prof. A. Khan', section: 'BSCS-3A', students: 99, type: 'lecture' };
  assert.equal(computeMinClassCost(impossibleClass, demoRooms, problem.slots, problem.weights), Infinity);
  assert.equal(
    computeHeuristic(createInitialState(), { ...problem, classes: [impossibleClass] }),
    Infinity
  );

  // No slots available
  assert.equal(computeHeuristic(createInitialState(), { ...problem, slots: [] }), Infinity);
});

test('Heuristic is admissible (h(n) <= h*(n)) and consistent (h(n) <= c + h(n\')) for all reachable states', () => {
  const problem = {
    classes: [
      { code: 'AI-301', teacher: 'Prof. A. Khan', section: 'BSCS-3A', students: 36, type: 'lecture' },
      { code: 'AI-301L', teacher: 'Prof. A. Khan', section: 'BSCS-3A', students: 30, type: 'lab' },
      { code: 'SE-302', teacher: 'Ms. N. Ali', section: 'BSCS-3B', students: 32, type: 'lecture' },
    ],
    rooms: [roomsById.get('IT-Lab-201'), roomsById.get('IT-Lab-203'), roomsById.get('IT-302'), roomsById.get('IT-301')],
    days: ['Mon', 'Tue'],
    slots: [
      { time: '08:30', awkward: true },
      { time: '10:30', awkward: false },
      { time: '16:30', awkward: true },
    ],
    weights: { emptySeatWeight: 1, awkwardSlotWeight: 10, sectionGapWeight: 15 },
  };

  const stack = [createInitialState()];
  let checkedStates = 0;
  let checkedTransitions = 0;

  while (stack.length > 0) {
    const state = stack.pop();
    const h = computeHeuristic(state, problem);
    const hStar = computeExactRemainingCost(state, problem);

    // Admissibility: never overestimates true optimal remaining cost.
    assert.ok(h <= hStar, `Admissibility violated: h=${h} > h*=${hStar} at depth ${state.nextIndex}`);
    checkedStates += 1;

    if (isGoalState(state, problem.classes)) {
      assert.equal(h, 0);
      continue;
    }

    const cls = problem.classes[state.nextIndex];
    const actions = getValidActions(state, problem);
    for (const action of actions) {
      const nextState = applyAction(state, action, cls, state.nextIndex, problem.classes, problem.weights);
      const stepCost = nextState.g - state.g;
      const hNext = computeHeuristic(nextState, problem);

      // Consistency (monotonicity): h(n) <= c(n, a, n') + h(n').
      assert.ok(
        h <= stepCost + hNext,
        `Consistency violated: h=${h} > stepCost(${stepCost}) + hNext(${hNext})`
      );
      checkedTransitions += 1;

      if (checkedStates < 400) {
        stack.push(nextState);
      }
    }
  }

  assert.ok(checkedStates > 50);
  assert.ok(checkedTransitions > 100);
});
