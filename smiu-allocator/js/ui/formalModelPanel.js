// Formal Model screen: displays P = (S, A, T, s0, G, c), all 5 hard constraints,
// and the admissibility/consistency explanation with a live h(s0) breakdown table.

import { resolveScenarioRooms } from '../../data/sampleData.js';
import { computeMinClassCost, HEURISTIC_EXPLANATION } from '../engine/heuristic.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderFormalModelScreen(container, state) {
  const rooms = resolveScenarioRooms(state.roomIds);
  const rows = state.classes.map((cls, index) => {
    const minCost = computeMinClassCost(cls, rooms, state.slots, state.weights);
    return { index, cls, minCost };
  });
  const totalH0 = rows.reduce((acc, r) => acc + r.minCost, 0);

  container.innerHTML = `
    <div class="page-shell">
      <div class="page-header">
        <div class="page-title-group">
          <h1>Formal Search Model</h1>
          <p>Exact mathematical formulation <code>P = (S, A, T, s0, G, c)</code> powered by your current scenario.</p>
        </div>
        <span class="badge badge-violet mono">
          ${state.classes.length} classes · ${rooms.length} rooms · ${state.days.length} days × ${state.slots.length} slots
        </span>
      </div>

      <!-- P = (S, A, T, s0, G, c) cards -->
      <div class="grid-3">
        <article class="glass-card formula-card">
          <h3><span class="formula-symbol">S</span> State Space</h3>
          <p>A partial timetable <code>{ assignments, nextIndex, g }</code>. Classes are placed one at a time in a fixed order from index <code>0</code> to <code>${Math.max(0, state.classes.length - 1)}</code>.</p>
        </article>

        <article class="glass-card formula-card">
          <h3><span class="formula-symbol">A</span> Actions</h3>
          <p>Place the next class <code>classes[nextIndex]</code> into one valid <code>(room, day, slot)</code> from the <strong>${rooms.length}</strong> scenario rooms, <strong>${state.days.length}</strong> days, and <strong>${state.slots.length}</strong> slots.</p>
        </article>

        <article class="glass-card formula-card">
          <h3><span class="formula-symbol">T</span> Transition Function</h3>
          <p><code>applyAction(state, action)</code> returns a brand-new state object with the new assignment appended, <code>nextIndex + 1</code>, and updated path cost <code>g</code>. Old states are never mutated.</p>
        </article>

        <article class="glass-card formula-card">
          <h3><span class="formula-symbol">s₀</span> Initial State</h3>
          <p>Empty timetable: <code>{ assignments: [], nextIndex: 0, g: 0 }</code> with initial heuristic estimate <code>h(s0) = ${Number.isFinite(totalH0) ? totalH0 : '∞'}</code>.</p>
        </article>

        <article class="glass-card formula-card">
          <h3><span class="formula-symbol">G</span> Goal Test</h3>
          <p>True strictly when <code>state.nextIndex === ${state.classes.length}</code> — every class is placed with zero constraint violations.</p>
        </article>

        <article class="glass-card formula-card">
          <h3><span class="formula-symbol">c</span> Step Cost (&ge; 0)</h3>
          <p>
            <code>(capacity - students) × ${state.weights.emptySeatWeight}</code> +
            <code>${state.weights.awkwardSlotWeight}</code> (if awkward) +
            <code>idleSlots × ${state.weights.sectionGapWeight}</code> (charged only on a section's final class).
          </p>
        </article>
      </div>

      <!-- 5 Hard Constraints -->
      <section class="glass-card stack">
        <span class="card-kicker">5 Hard Constraints (every action must satisfy all 5)</span>
        <div class="grid-3">
          <div class="banner banner-info" style="padding:10px 12px;"><span><strong>1. Room Free:</strong> No two classes share the same <code>(room, day, slot)</code>.</span></div>
          <div class="banner banner-info" style="padding:10px 12px;"><span><strong>2. Capacity:</strong> <code>room.capacity &ge; cls.students</code>.</span></div>
          <div class="banner banner-info" style="padding:10px 12px;"><span><strong>3. Room Type:</strong> Lab classes only in labs; lectures only in lecture halls.</span></div>
          <div class="banner banner-info" style="padding:10px 12px;"><span><strong>4. Teacher Free:</strong> A teacher cannot teach two classes at the same <code>(day, slot)</code>.</span></div>
          <div class="banner banner-info" style="padding:10px 12px;"><span><strong>5. Section Free:</strong> A section cannot attend two classes at the same <code>(day, slot)</code>.</span></div>
        </div>
      </section>

      <!-- Heuristic admissibility & consistency proof -->
      <div class="grid-2">
        <section class="glass-card stack">
          <span class="card-kicker">Heuristic Function h(n)</span>
          <div class="banner banner-ok">
            <span><strong>Formula:</strong> ${escapeHtml(HEURISTIC_EXPLANATION.formula)}</span>
          </div>
          <div>
            <strong>Why h(n) is Admissible (Never Overestimates):</strong>
            <p class="card-subtitle" style="margin-top:4px;font-size:13px;">${escapeHtml(HEURISTIC_EXPLANATION.admissibility)}</p>
          </div>
          <div>
            <strong>Why h(n) is Consistent (Monotone):</strong>
            <p class="card-subtitle" style="margin-top:4px;font-size:13px;">${escapeHtml(HEURISTIC_EXPLANATION.consistency)}</p>
          </div>
          <div>
            <strong>Unfeasible Branch Rule:</strong>
            <p class="card-subtitle" style="margin-top:4px;font-size:13px;">${escapeHtml(HEURISTIC_EXPLANATION.infinityRule)}</p>
          </div>
        </section>

        <section class="glass-card stack">
          <div class="row-between">
            <span class="card-kicker">Live h(s₀) Lower-Bound Breakdown</span>
            <span class="badge badge-pink">h(s₀) = ${Number.isFinite(totalH0) ? totalH0 : '∞'}</span>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Class</th>
                  <th>Type</th>
                  <th>Students</th>
                  <th>minCost(i)</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map((r) => `
                  <tr>
                    <td class="mono">${r.index + 1}</td>
                    <td><strong>${escapeHtml(r.cls.code)}</strong></td>
                    <td>${escapeHtml(r.cls.type)}</td>
                    <td class="mono">${r.cls.students}</td>
                    <td class="mono">${Number.isFinite(r.minCost) ? r.minCost : '∞ (no room fits)'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  `;
}
