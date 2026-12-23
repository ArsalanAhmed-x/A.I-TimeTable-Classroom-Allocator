import test from 'node:test';
import assert from 'node:assert/strict';

import { IT_TOWER_ROOMS } from '../data/itTowerRooms.js';
import {
  DEFAULT_WEIGHTS,
  DEFAULT_NODE_LIMIT,
  DEFAULT_SCENARIO_ROOM_IDS,
  SCENARIOS,
  SAMPLE_CLASSES,
  resolveScenarioRooms,
} from '../data/sampleData.js';
import { createInitialState, isGoalState, applyAction, computeTimetableCostBreakdown } from '../js/engine/state.js';
import { getValidActions, findTimetableClashes } from '../js/engine/constraints.js';
import { runBFS } from '../js/engine/bfs.js';
import { runDFS } from '../js/engine/dfs.js';
import { runAStar } from '../js/engine/astar.js';

const roomsById = new Map(IT_TOWER_ROOMS.map((r) => [r.id, r]));

// Brute-force optimal cost finder for small optimality verification tests.
function bruteForceOptimalCost(problem) {
  let best = Infinity;
  function dfs(state) {
    if (isGoalState(state, problem.classes)) {
      if (state.g < best) best = state.g;
      return;
    }
    const cls = problem.classes[state.nextIndex];
    for (const action of getValidActions(state, problem)) {
      const next = applyAction(state, action, cls, state.nextIndex, problem.classes, problem.weights);
      dfs(next);
    }
  }
  dfs(createInitialState());
  return best;
}

const smallProblem = {
  classes: [
    { code: 'AI-301', teacher: 'Prof. A. Khan', section: 'BSCS-3A', students: 36, type: 'lecture' },
    { code: 'AI-301L', teacher: 'Prof. A. Khan', section: 'BSCS-3A', students: 30, type: 'lab' },
    { code: 'CS-204', teacher: 'Dr. S. Raza', section: 'BSCS-3A', students: 38, type: 'lecture' },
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

const demoProblem = {
  classes: [...SAMPLE_CLASSES],
  rooms: resolveScenarioRooms(DEFAULT_SCENARIO_ROOM_IDS),
  days: [...SCENARIOS.demo.days],
  slots: SCENARIOS.demo.slots.map((s) => ({ ...s })),
  weights: { ...DEFAULT_WEIGHTS },
};

const REQUIRED_TRACE_KEYS = [
  'step',
  'nodeId',
  'parentId',
  'actionLabel',
  'depth',
  'g',
  'h',
  'f',
  'isGoal',
  'stateSummary',
  'assignments',
  'frontier',
];

test('BFS, DFS, and A* all return valid clash-free goal states with consistent cost', () => {
  for (const [name, run] of [
    ['BFS', runBFS],
    ['DFS', runDFS],
    ['A*', runAStar],
  ]) {
    const result = run(smallProblem, { nodeLimit: 5000 });
    assert.equal(result.found, true, `${name} should find a valid timetable`);
    assert.equal(result.limitReached, false);
    assert.equal(isGoalState(result.finalState, smallProblem.classes), true);

    const clashes = findTimetableClashes(result.finalState.assignments, roomsById);
    assert.deepEqual(clashes, [], `${name} produced clashes`);

    const breakdown = computeTimetableCostBreakdown(result.finalState.assignments);
    assert.equal(result.totalCost, breakdown.total, `${name} totalCost must equal breakdown total`);
    assert.equal(result.totalCost, result.finalState.g);
  }
});

test('A* finds the exact brute-force optimal cost (with and without gap weight)', () => {
  const optimalWithGaps = bruteForceOptimalCost(smallProblem);
  const astarWithGaps = runAStar(smallProblem, { nodeLimit: 5000 });
  assert.equal(astarWithGaps.found, true);
  assert.equal(astarWithGaps.totalCost, optimalWithGaps);

  const noGapProblem = {
    ...smallProblem,
    weights: { emptySeatWeight: 1, awkwardSlotWeight: 10, sectionGapWeight: 0 },
  };
  const optimalNoGaps = bruteForceOptimalCost(noGapProblem);
  const astarNoGaps = runAStar(noGapProblem, { nodeLimit: 5000 });
  assert.equal(astarNoGaps.found, true);
  assert.equal(astarNoGaps.totalCost, optimalNoGaps);
});

test('All algorithms report node-limit honesty when nodeLimit is reached', () => {
  for (const [name, run] of [
    ['BFS', runBFS],
    ['DFS', runDFS],
    ['A*', runAStar],
  ]) {
    const result = run(demoProblem, { nodeLimit: 3 });
    assert.equal(result.found, false, `${name} should not falsely report found`);
    assert.equal(result.limitReached, true, `${name} must set limitReached = true`);
    assert.equal(result.nodeLimit, 3);
    assert.equal(result.finalState, null);
    assert.equal(result.totalCost, null);
    assert.ok(result.nodesExpanded <= 3, `${name} exceeded nodeLimit`);
  }
});

test('Trace entry shape and graph structure match the specification', () => {
  for (const [name, run] of [
    ['BFS', runBFS],
    ['DFS', runDFS],
    ['A*', runAStar],
  ]) {
    const result = run(smallProblem, { nodeLimit: 5000 });
    assert.ok(result.trace.length > 0, `${name} trace must not be empty`);

    for (const entry of result.trace) {
      for (const key of REQUIRED_TRACE_KEYS) {
        assert.ok(Object.hasOwn(entry, key), `${name} trace missing key "${key}"`);
      }
      assert.ok(Array.isArray(entry.assignments));
      assert.ok(Array.isArray(entry.frontier));
    }

    assert.equal(result.trace[result.trace.length - 1].isGoal, true);
    assert.ok(Array.isArray(result.graph.nodes) && result.graph.nodes.length > 0);
    assert.ok(Array.isArray(result.graph.edges) && result.graph.edges.length > 0);
    assert.ok(Array.isArray(result.graph.bestPathIds) && result.graph.bestPathIds.length === smallProblem.classes.length + 1);
    assert.equal(result.graph.bestPathIds[0], 0);
  }
});

test('A* solves the Demo scenario cleanly within the default 5000 node limit', () => {
  const result = runAStar(demoProblem, { nodeLimit: DEFAULT_NODE_LIMIT });
  assert.equal(result.found, true, `A* hit node limit (${result.nodesExpanded}/${DEFAULT_NODE_LIMIT}) on Demo`);
  assert.equal(result.limitReached, false);
  assert.ok(result.nodesExpanded <= DEFAULT_NODE_LIMIT);

  const clashes = findTimetableClashes(result.finalState.assignments, roomsById);
  assert.deepEqual(clashes, []);
});
