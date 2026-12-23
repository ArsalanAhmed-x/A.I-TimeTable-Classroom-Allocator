// Admissible and consistent heuristic h(n) for A* timetable search.
//
// Formula:
//   h(n) = sum over unplaced classes i of min(emptySeatCost(i, r) + awkwardCost(s))
//          over all scenario rooms r matching type & capacity and all scenario slots s.
//          Ignores clashes and section gap costs. Returns Infinity if no room fits.
//
// Why h(n) is ADMISSIBLE (never overestimates):
//   Every unplaced class must eventually be placed into some fitting room and slot.
//   The minimum empty-seat + awkward-slot cost is a lower bound for that single class.
//   Clashes only remove cheap options (making real cost higher or equal), and section
//   gap cost is always >= 0. Therefore h(n) <= h*(n) for every state n.
//
// Why h(n) is CONSISTENT (monotone):
//   When we take action a to place class i (moving from state n to state n'),
//   h(n) - h(n') equals exactly minCost(i). The real step cost c(n, a, n') is
//   emptySeatCost(i, r) + awkwardCost(s) + gapCost >= minCost(i) + 0 = h(n) - h(n').
//   So h(n) <= c(n, a, n') + h(n'), and h(goal) = 0.
//
// Pure module: never imports UI code and never touches browser globals.

import { normalizeWeights } from './state.js';

export const HEURISTIC_EXPLANATION = Object.freeze({
  formula:
    'h(n) = sum over unplaced classes of min((capacity - students) * emptySeatWeight + awkwardCost), ignoring clashes and section gaps.',
  admissibility:
    'Each remaining class must still be assigned a valid room of the right type and capacity in some slot. Because we take the absolute cheapest room and slot for each class and ignore extra gap costs (which are always >= 0), h(n) can never overestimate the true remaining cost h*(n).',
  consistency:
    'Placing class i transitions from state n to n\' and drops h by exactly minCost(i). The real step cost c(n, a, n\') pays at least minCost(i) plus non-negative gap cost, so h(n) <= c(n, a, n\') + h(n\') always holds, and h(goal) = 0.',
  infinityRule:
    'If any unplaced class has no scenario room matching both its type and student count (or there are no slots), h(n) returns Infinity.',
});

// Returns the cheapest possible (empty-seat + awkward-slot) cost for one class.
export function computeMinClassCost(cls, rooms, slots, weights) {
  if (!slots || slots.length === 0) {
    return Infinity;
  }

  const w = normalizeWeights(weights);

  // Cheapest slot awkwardness penalty available in the scenario.
  let minAwkwardCost = Infinity;
  for (const slotEntry of slots) {
    const awkward = typeof slotEntry === 'string' ? false : Boolean(slotEntry.awkward);
    const cost = awkward ? w.awkwardSlotWeight : 0;
    if (cost < minAwkwardCost) {
      minAwkwardCost = cost;
    }
  }

  // Cheapest empty-seat penalty among rooms that match type and fit all students.
  let minEmptySeatCost = Infinity;
  for (const room of rooms) {
    if (room.type !== cls.type || room.capacity < cls.students) {
      continue;
    }
    const cost = (room.capacity - cls.students) * w.emptySeatWeight;
    if (cost < minEmptySeatCost) {
      minEmptySeatCost = cost;
    }
  }

  if (!Number.isFinite(minEmptySeatCost) || !Number.isFinite(minAwkwardCost)) {
    return Infinity;
  }

  return minEmptySeatCost + minAwkwardCost;
}

// Computes h(n) by summing minCost across all classes not yet placed.
export function computeHeuristic(state, problem) {
  const { classes, rooms, slots, weights } = problem;
  if (state.nextIndex >= classes.length) {
    return 0;
  }

  let total = 0;
  for (let i = state.nextIndex; i < classes.length; i += 1) {
    const minCost = computeMinClassCost(classes[i], rooms, slots, weights);
    if (!Number.isFinite(minCost)) {
      return Infinity;
    }
    total += minCost;
  }

  return total;
}
