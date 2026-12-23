// Depth-First Search (DFS) using a LIFO stack with backtracking.
// Reaches a deep solution quickly, but does not guarantee lowest total cost.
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

// Snapshots the top of the stack (next nodes to be popped first).
function snapshotFrontier(stack, limit) {
  const items = [];
  const start = Math.max(0, stack.length - limit);
  for (let i = stack.length - 1; i >= start; i -= 1) {
    const node = stack[i];
    items.push({
      nodeId: node.id,
      g: node.g,
      h: node.h,
      f: node.f,
      label: node.actionLabel,
    });
  }
  return items;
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

export function runDFS(problem, options = {}) {
  const startTime = nowMs();
  const nodeLimit = Number.isFinite(options.nodeLimit) ? Math.max(0, options.nodeLimit) : 5000;
  const maxTraceEntries = Number.isFinite(options.maxTraceEntries) ? options.maxTraceEntries : nodeLimit;
  const maxFrontierSnapshot = Number.isFinite(options.maxFrontierSnapshot) ? options.maxFrontierSnapshot : 25;

  const { classes, weights } = problem;
  const initialState = createInitialState();
  const initialH = computeHeuristic(initialState, problem);

  const root = {
    id: 0,
    parentId: null,
    actionLabel: 'Start',
    depth: 0,
    g: initialState.g,
    h: initialH,
    f: initialState.g + initialH,
    state: initialState,
    status: 'start',
  };

  const stack = [root];
  let nextId = 1;
  let nodesExpanded = 0;
  let maxFrontierSize = stack.length;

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

  while (stack.length > 0) {
    if (nodesExpanded >= nodeLimit) {
      limitReached = true;
      break;
    }

    const current = stack.pop();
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
          frontier: snapshotFrontier(stack, maxFrontierSnapshot),
        });
      }
      break;
    }

    const cls = classes[current.state.nextIndex];
    const actions = getValidActions(current.state, problem);

    // Push in reverse order so the first deterministic action sits on top of the stack.
    for (let i = actions.length - 1; i >= 0; i -= 1) {
      const action = actions[i];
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
        state: nextState,
        status: 'frontier',
      };
      nextId += 1;

      stack.push(child);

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

    if (stack.length > maxFrontierSize) {
      maxFrontierSize = stack.length;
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
        frontier: snapshotFrontier(stack, maxFrontierSnapshot),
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
