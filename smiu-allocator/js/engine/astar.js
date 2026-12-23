// A* Search using a binary min-heap priority queue ordered by f = g + h.
// Ties are broken by lower h, then by earlier insertion order (deterministic).
// Because h(n) is admissible and consistent, the first goal popped is optimal.
// Pure module: never imports UI code and never touches browser globals.

import { applyAction, createInitialState, isGoalState, summarizeState } from './state.js';
import { getValidActions } from './constraints.js';
import { computeHeuristic } from './heuristic.js';

function nowMs() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function buildActionLabel(cls, action) {
  return `${cls.code} -> ${action.room.id} (${action.day} ${action.slot})`;
}

// Returns negative if a should be popped before b.
function compareNodes(a, b) {
  if (a.f !== b.f) return a.f - b.f;
  if (a.h !== b.h) return a.h - b.h;
  return a.seq - b.seq;
}

// Minimal binary min-heap so A* stays fast even near the 5000-node limit.
class MinHeap {
  constructor(compare) {
    this.compare = compare;
    this.data = [];
  }

  get size() {
    return this.data.length;
  }

  push(item) {
    this.data.push(item);
    this.bubbleUp(this.data.length - 1);
  }

  pop() {
    if (this.data.length === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = last;
      this.bubbleDown(0);
    }
    return top;
  }

  bubbleUp(index) {
    let i = index;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.compare(this.data[i], this.data[parent]) >= 0) break;
      const tmp = this.data[i];
      this.data[i] = this.data[parent];
      this.data[parent] = tmp;
      i = parent;
    }
  }

  bubbleDown(index) {
    let i = index;
    const len = this.data.length;
    while (true) {
      const left = (i << 1) + 1;
      const right = left + 1;
      let smallest = i;

      if (left < len && this.compare(this.data[left], this.data[smallest]) < 0) {
        smallest = left;
      }
      if (right < len && this.compare(this.data[right], this.data[smallest]) < 0) {
        smallest = right;
      }
      if (smallest === i) break;

      const tmp = this.data[i];
      this.data[i] = this.data[smallest];
      this.data[smallest] = tmp;
      i = smallest;
    }
  }

  // Returns the top `limit` entries in exact priority order using O(k log k) heap-index scanning.
  // Much faster than copying and sorting the entire frontier on every expanded node.
  peekTop(limit) {
    if (this.data.length === 0 || limit <= 0) return [];
    const results = [];
    const candidates = [0];

    while (results.length < limit && candidates.length > 0) {
      let bestPos = 0;
      for (let i = 1; i < candidates.length; i += 1) {
        if (this.compare(this.data[candidates[i]], this.data[candidates[bestPos]]) < 0) {
          bestPos = i;
        }
      }
      const heapIndex = candidates.splice(bestPos, 1)[0];
      results.push(this.data[heapIndex]);

      const left = (heapIndex << 1) + 1;
      const right = left + 1;
      if (left < this.data.length) candidates.push(left);
      if (right < this.data.length) candidates.push(right);
    }

    return results;
  }
}

function snapshotFrontier(heap, limit) {
  return heap.peekTop(limit).map((node) => ({
    nodeId: node.id,
    g: node.g,
    h: node.h,
    f: node.f,
    label: node.actionLabel,
  }));
}

function buildBestPathIds(goalId, nodesById) {
  const path = [];
  let currentId = goalId;
  while (currentId !== null && currentId !== undefined) {
    path.push(currentId);
    const node = nodesById.get(currentId);
    currentId = node ? node.parentId : null;
  }
  path.reverse();
  return path;
}

export function runAStar(problem, options = {}) {
  const startTime = nowMs();
  const nodeLimit = Number.isFinite(options.nodeLimit) ? Math.max(0, options.nodeLimit) : 5000;
  const maxTraceEntries = Number.isFinite(options.maxTraceEntries) ? options.maxTraceEntries : nodeLimit;
  const maxFrontierSnapshot = Number.isFinite(options.maxFrontierSnapshot) ? options.maxFrontierSnapshot : 25;

  const { classes, weights } = problem;
  const initialState = createInitialState();
  const initialH = computeHeuristic(initialState, problem);

  let seqCounter = 0;
  const root = {
    id: 0,
    parentId: null,
    actionLabel: 'Start',
    depth: 0,
    g: initialState.g,
    h: initialH,
    f: initialState.g + initialH,
    seq: seqCounter,
    state: initialState,
    status: 'start',
  };
  seqCounter += 1;

  const heap = new MinHeap(compareNodes);
  heap.push(root);

  let nextId = 1;
  let nodesExpanded = 0;
  let maxFrontierSize = heap.size;

  const graphNodes = [
    {
      id: root.id,
      parentId: root.parentId,
      depth: root.depth,
      g: root.g,
      h: root.h,
      f: root.f,
      status: 'start',
      actionLabel: root.actionLabel,
      stateSummary: summarizeState(root.state, classes),
      assignments: root.state.assignments,
    },
  ];
  const graphEdges = [];
  const nodesById = new Map([[0, graphNodes[0]]]);
  const trace = [];

  let found = false;
  let limitReached = false;
  let goalNode = null;

  while (heap.size > 0) {
    if (nodesExpanded >= nodeLimit) {
      limitReached = true;
      break;
    }

    const current = heap.pop();
    nodesExpanded += 1;

    const isGoal = isGoalState(current.state, classes);
    const graphNode = nodesById.get(current.id);
    if (graphNode) {
      graphNode.status = isGoal ? 'goal' : current.id === 0 ? 'start' : 'expanded';
    }

    if (isGoal) {
      found = true;
      goalNode = current;
      if (trace.length < maxTraceEntries) {
        trace.push({
          step: trace.length + 1,
          nodeId: current.id,
          parentId: current.parentId,
          actionLabel: current.actionLabel,
          depth: current.depth,
          g: current.g,
          h: current.h,
          f: current.f,
          isGoal: true,
          stateSummary: summarizeState(current.state, classes),
          assignments: current.state.assignments,
          frontier: snapshotFrontier(heap, maxFrontierSnapshot),
        });
      }
      break;
    }

    // If no valid room exists for at least one remaining class, stop expanding this dead branch.
    if (!Number.isFinite(current.h)) {
      if (trace.length < maxTraceEntries) {
        trace.push({
          step: trace.length + 1,
          nodeId: current.id,
          parentId: current.parentId,
          actionLabel: current.actionLabel,
          depth: current.depth,
          g: current.g,
          h: current.h,
          f: current.f,
          isGoal: false,
          stateSummary: `${summarizeState(current.state, classes)} (unfeasible)`,
          assignments: current.state.assignments,
          frontier: snapshotFrontier(heap, maxFrontierSnapshot),
        });
      }
      continue;
    }

    const cls = classes[current.state.nextIndex];
    const actions = getValidActions(current.state, problem);

    for (const action of actions) {
      const nextState = applyAction(
        current.state,
        action,
        cls,
        current.state.nextIndex,
        classes,
        weights
      );
      const h = computeHeuristic(nextState, problem);
      const f = nextState.g + h;
      const actionLabel = buildActionLabel(cls, action);

      const child = {
        id: nextId,
        parentId: current.id,
        actionLabel,
        depth: nextState.nextIndex,
        g: nextState.g,
        h,
        f,
        seq: seqCounter,
        state: nextState,
        status: 'frontier',
      };
      nextId += 1;
      seqCounter += 1;

      heap.push(child);

      const childGraphNode = {
        id: child.id,
        parentId: child.parentId,
        depth: child.depth,
        g: child.g,
        h: child.h,
        f: child.f,
        status: 'frontier',
        actionLabel: child.actionLabel,
        stateSummary: summarizeState(child.state, classes),
        assignments: child.state.assignments,
      };
      graphNodes.push(childGraphNode);
      nodesById.set(child.id, childGraphNode);
      graphEdges.push({ from: current.id, to: child.id, label: actionLabel });
    }

    if (heap.size > maxFrontierSize) {
      maxFrontierSize = heap.size;
    }

    if (trace.length < maxTraceEntries) {
      trace.push({
        step: trace.length + 1,
        nodeId: current.id,
        parentId: current.parentId,
        actionLabel: current.actionLabel,
        depth: current.depth,
        g: current.g,
        h: current.h,
        f: current.f,
        isGoal: false,
        stateSummary: summarizeState(current.state, classes),
        assignments: current.state.assignments,
        frontier: snapshotFrontier(heap, maxFrontierSnapshot),
      });
    }
  }

  return {
    found,
    limitReached,
    nodeLimit,
    finalState: found ? goalNode.state : null,
    totalCost: found ? goalNode.g : null,
    nodesExpanded,
    maxFrontierSize,
    durationMs: Number((nowMs() - startTime).toFixed(3)),
    trace,
    graph: {
      nodes: graphNodes,
      edges: graphEdges,
      bestPathIds: found ? buildBestPathIds(goalNode.id, nodesById) : [],
    },
  };
}
