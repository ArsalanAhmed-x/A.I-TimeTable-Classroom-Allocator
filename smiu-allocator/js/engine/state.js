// State representation, goal test, cost calculation, and immutable transitions.
// Pure module: never imports UI code and never touches browser globals.

// Ensures all cost weights are finite non-negative numbers.
// Keeping weights >= 0 preserves non-negative step costs and A* optimality.
export function normalizeWeights(weights = {}) {
  const clean = (value, fallback) => {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) return num < 0 ? 0 : fallback;
    return num;
  };
  return {
    emptySeatWeight: clean(weights.emptySeatWeight, 1),
    awkwardSlotWeight: clean(weights.awkwardSlotWeight, 10),
    sectionGapWeight: clean(weights.sectionGapWeight, 15),
  };
}

// Initial state s0: empty timetable with next class index 0 and path cost g = 0.
export function createInitialState() {
  return {
    assignments: [],
    nextIndex: 0,
    g: 0,
  };
}

// Goal test G: true only when every class in the fixed order has been placed.
export function isGoalState(state, classes) {
  return state.nextIndex === classes.length;
}

// Checks whether classes[classIndex] is the last class of its section in the fixed order.
export function isLastClassOfSection(classes, classIndex) {
  const section = classes[classIndex].section;
  for (let i = classIndex + 1; i < classes.length; i += 1) {
    if (classes[i].section === section) {
      return false;
    }
  }
  return true;
}

// Counts idle slots strictly between the earliest and latest class of a section on each day.
// Example: slots 0 and 2 on Mon -> span is 3 (0, 1, 2), 2 occupied -> 1 idle slot.
export function computeSectionIdleSlots(assignments, section) {
  const byDay = new Map();

  for (const item of assignments) {
    if (item.section !== section) continue;
    if (!byDay.has(item.day)) {
      byDay.set(item.day, []);
    }
    byDay.get(item.day).push(item.slotIndex);
  }

  let totalIdle = 0;
  for (const slotIndices of byDay.values()) {
    if (slotIndices.length <= 1) continue;
    const minSlot = Math.min(...slotIndices);
    const maxSlot = Math.max(...slotIndices);
    const uniqueCount = new Set(slotIndices).size;
    const idleOnDay = maxSlot - minSlot + 1 - uniqueCount;
    if (idleOnDay > 0) {
      totalIdle += idleOnDay;
    }
  }

  return totalIdle;
}

// Calculates section gap cost ONLY when placing the final class of that section.
export function computeGapCostIfFinal(assignmentsWithNew, cls, classIndex, classes, weights) {
  const w = normalizeWeights(weights);
  if (!isLastClassOfSection(classes, classIndex)) {
    return { idleSlots: 0, gapCost: 0 };
  }
  const idleSlots = computeSectionIdleSlots(assignmentsWithNew, cls.section);
  return {
    idleSlots,
    gapCost: idleSlots * w.sectionGapWeight,
  };
}

// Computes the full step cost c(s, a, s') for placing cls into action = { room, day, slot, slotIndex, awkward }.
export function computeStepCost(state, action, cls, classIndex, classes, weights) {
  const w = normalizeWeights(weights);
  const emptySeats = Math.max(0, action.room.capacity - cls.students);
  const emptySeatCost = emptySeats * w.emptySeatWeight;
  const awkwardCost = action.awkward ? w.awkwardSlotWeight : 0;

  const previewAssignment = {
    section: cls.section,
    day: action.day,
    slotIndex: action.slotIndex,
  };
  const { idleSlots, gapCost } = computeGapCostIfFinal(
    [...state.assignments, previewAssignment],
    cls,
    classIndex,
    classes,
    w
  );

  return {
    emptySeats,
    emptySeatCost,
    awkwardCost,
    idleSlots,
    gapCost,
    stepCost: emptySeatCost + awkwardCost + gapCost,
  };
}

// Transition function T(s, a): ALWAYS returns a new state and never mutates the old one.
export function applyAction(state, action, cls, classIndex, classes, weights) {
  const cost = computeStepCost(state, action, cls, classIndex, classes, weights);

  const newAssignment = {
    classIndex,
    code: cls.code,
    teacher: cls.teacher,
    section: cls.section,
    students: cls.students,
    classType: cls.type,
    roomId: action.room.id,
    roomName: action.room.name,
    roomCapacity: action.room.capacity,
    day: action.day,
    slot: action.slot,
    slotIndex: action.slotIndex,
    awkward: Boolean(action.awkward),
    emptySeats: cost.emptySeats,
    emptySeatCost: cost.emptySeatCost,
    awkwardCost: cost.awkwardCost,
    idleSlots: cost.idleSlots,
    gapCost: cost.gapCost,
    stepCost: cost.stepCost,
  };

  return {
    assignments: [...state.assignments, newAssignment],
    nextIndex: state.nextIndex + 1,
    g: state.g + cost.stepCost,
  };
}

// Short human-readable label for trace rows and graph node inspection.
export function summarizeState(state, classes) {
  return `${state.nextIndex}/${classes.length} placed | g=${state.g}`;
}

// Sums cost categories across any list of assignments for the Timetable breakdown.
export function computeTimetableCostBreakdown(assignments = []) {
  let emptySeatTotal = 0;
  let awkwardTotal = 0;
  let gapTotal = 0;

  for (const item of assignments) {
    emptySeatTotal += item.emptySeatCost || 0;
    awkwardTotal += item.awkwardCost || 0;
    gapTotal += item.gapCost || 0;
  }

  return {
    emptySeatTotal,
    awkwardTotal,
    gapTotal,
    total: emptySeatTotal + awkwardTotal + gapTotal,
  };
}
