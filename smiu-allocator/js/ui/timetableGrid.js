// Timetable Grid screen: days x slots per room, filters, cost breakdown, and clash highlighting.

import { IT_TOWER_ROOMS } from '../../data/itTowerRooms.js';
import { computeTimetableCostBreakdown } from '../engine/state.js';
import { findTimetableClashes } from '../engine/constraints.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const roomsById = new Map(IT_TOWER_ROOMS.map((r) => [r.id, r]));

export function renderTimetableScreen(container, state, actions) {
  const result = state.activeResult;
  const assignments = result?.finalState?.assignments || [];

  if (!result || !result.found) {
    container.innerHTML = `
      <div class="page-shell">
        <div class="page-header">
          <div class="page-title-group">
            <h1>Timetable Grid</h1>
            <p>View the generated clash-free schedule by room, day, and slot.</p>
          </div>
        </div>
        ${result?.limitReached
          ? `<div class="banner banner-warn"><span>Last search hit the node limit (${result.nodesExpanded.toLocaleString()} / ${result.nodeLimit.toLocaleString()}), so no completed timetable exists yet. Try <strong>A*</strong> or <strong>DFS</strong>.</span></div>`
          : ''}
        <div class="glass-card empty-state">
          <p>No completed timetable yet. Pick an algorithm to run separately:</p>
          <div class="algo-switch">
            <button data-run-tt="bfs">Run BFS</button>
            <button data-run-tt="dfs">Run DFS</button>
            <button data-run-tt="astar" class="is-active">Run A*</button>
          </div>
        </div>
      </div>
    `;
    container.querySelectorAll('[data-run-tt]').forEach((btn) => {
      btn.addEventListener('click', () => actions.runOrInspectAlgo(btn.getAttribute('data-run-tt'), 'timetable'));
    });
    return;
  }

  const breakdown = computeTimetableCostBreakdown(assignments);
  const clashes = findTimetableClashes(assignments, roomsById);
  const clashIndices = new Set(clashes.flatMap((c) => c.indices || [c.index]));

  const sections = [...new Set(assignments.map((a) => a.section))].sort();
  const teachers = [...new Set(assignments.map((a) => a.teacher))].sort();
  const usedRoomIds = [...new Set(assignments.map((a) => a.roomId))];
  const allDays = [...state.days];

  let filterRoom = 'all';
  let filterSection = 'all';
  let filterTeacher = 'all';
  let filterDay = 'all';

  container.innerHTML = `
    <div class="page-shell">
      <div class="page-header">
        <div class="page-title-group">
          <h1>Timetable Grid</h1>
          <p>Rooms × Days × Slots view for the active <strong>${escapeHtml((state.activeResultAlgo || state.algorithm).toUpperCase().replace('ASTAR', 'A*'))}</strong> timetable.</p>
        </div>
        <div class="toolbar">
          <div class="algo-switch" aria-label="Switch or run algorithm">
            <button data-switch-tt="bfs" class="${state.activeResultAlgo === 'bfs' ? 'is-active' : ''}">BFS</button>
            <button data-switch-tt="dfs" class="${state.activeResultAlgo === 'dfs' ? 'is-active' : ''}">DFS</button>
            <button data-switch-tt="astar" class="${state.activeResultAlgo === 'astar' ? 'is-active' : ''}">A*</button>
          </div>
          <span class="badge ${clashes.length === 0 ? 'badge-ok' : 'badge-err'}">
            ${clashes.length === 0 ? '0 Clashes Verified' : `${clashes.length} Clash(es) Detected`}
          </span>
        </div>
      </div>

      ${clashes.length > 0
        ? `<div class="banner banner-err"><span><strong>Clash Highlighted:</strong> ${clashes.map((c) => escapeHtml(c.message)).join(' | ')}</span></div>`
        : ''}

      <!-- Cost Breakdown tiles -->
      <div class="grid-4">
        <div class="glass-card stat-card">
          <span class="stat-label">Empty Seat Cost</span>
          <span class="stat-value">${breakdown.emptySeatTotal}</span>
          <span class="stat-sub">weight = ${state.weights.emptySeatWeight}</span>
        </div>
        <div class="glass-card stat-card">
          <span class="stat-label">Awkward Slot Cost</span>
          <span class="stat-value">${breakdown.awkwardTotal}</span>
          <span class="stat-sub">weight = ${state.weights.awkwardSlotWeight}</span>
        </div>
        <div class="glass-card stat-card">
          <span class="stat-label">Section Gap Cost</span>
          <span class="stat-value">${breakdown.gapTotal}</span>
          <span class="stat-sub">weight = ${state.weights.sectionGapWeight}</span>
        </div>
        <div class="glass-card stat-card">
          <span class="stat-label">Total Cost</span>
          <span class="stat-value">${breakdown.total}</span>
          <span class="stat-sub">${assignments.length} classes placed</span>
        </div>
      </div>

      <!-- Filters -->
      <section class="glass-card">
        <div class="field-grid">
          <div class="field">
            <label for="tt-filter-room">Room</label>
            <select id="tt-filter-room" class="select">
              <option value="all">All Rooms (${usedRoomIds.length})</option>
              ${usedRoomIds.map((id) => `<option value="${escapeHtml(id)}">${escapeHtml(id)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="tt-filter-section">Section</label>
            <select id="tt-filter-section" class="select">
              <option value="all">All Sections</option>
              ${sections.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="tt-filter-teacher">Teacher</label>
            <select id="tt-filter-teacher" class="select">
              <option value="all">All Teachers</option>
              ${teachers.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="tt-filter-day">Day</label>
            <select id="tt-filter-day" class="select">
              <option value="all">All Days</option>
              ${allDays.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')}
            </select>
          </div>
        </div>
      </section>

      <!-- Per-room schedules -->
      <div id="tt-grids-wrap" class="stack"></div>

      <!-- Per-class cost breakdown table -->
      <section class="glass-card stack">
        <span class="card-kicker">Per-Class Step Cost Breakdown</span>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Class</th>
                <th>Section</th>
                <th>Teacher</th>
                <th>Room (cap)</th>
                <th>Day / Slot</th>
                <th>Empty</th>
                <th>Awkward</th>
                <th>Gap</th>
                <th>Step Cost</th>
              </tr>
            </thead>
            <tbody>
              ${assignments.map((a, i) => `
                <tr>
                  <td class="mono">${i + 1}</td>
                  <td><strong>${escapeHtml(a.code)}</strong></td>
                  <td>${escapeHtml(a.section)}</td>
                  <td>${escapeHtml(a.teacher)}</td>
                  <td class="mono">${escapeHtml(a.roomId)} (${a.roomCapacity})</td>
                  <td>${escapeHtml(a.day)} ${escapeHtml(a.slot)}${a.awkward ? ' <span class="badge badge-warn">awkward</span>' : ''}</td>
                  <td class="mono">${a.emptySeatCost}</td>
                  <td class="mono">${a.awkwardCost}</td>
                  <td class="mono">${a.gapCost}${a.idleSlots ? ` (${a.idleSlots} idle)` : ''}</td>
                  <td class="mono"><strong>${a.stepCost}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;

  const renderRoomGrids = () => {
    const wrap = container.querySelector('#tt-grids-wrap');
    if (!wrap) return;

    const visibleRooms = filterRoom === 'all' ? usedRoomIds : [filterRoom];
    const visibleDays = filterDay === 'all' ? allDays : [filterDay];

    const filteredAssignments = assignments
      .map((a, index) => ({ ...a, _index: index }))
      .filter((a) => {
        if (filterSection !== 'all' && a.section !== filterSection) return false;
        if (filterTeacher !== 'all' && a.teacher !== filterTeacher) return false;
        if (filterDay !== 'all' && a.day !== filterDay) return false;
        return true;
      });

    wrap.innerHTML = visibleRooms
      .map((roomId) => {
        const room = roomsById.get(roomId);
        return `
          <section class="glass-card timetable-room-card">
            <div class="row-between">
              <div class="row">
                <strong style="font-size:15px;">${escapeHtml(room ? room.name : roomId)}</strong>
                <span class="badge badge-neutral mono">${escapeHtml(roomId)}</span>
                ${room ? `<span class="badge badge-ice">${room.type} · ${room.capacity} seats · Floor ${room.floor}</span>` : ''}
              </div>
            </div>
            <div class="table-wrap">
              <table class="timetable-table">
                <thead>
                  <tr>
                    <th style="width:96px;">Slot</th>
                    ${visibleDays.map((d) => `<th>${escapeHtml(d)}</th>`).join('')}
                  </tr>
                </thead>
                <tbody>
                  ${state.slots.map((slotObj) => {
                    const slotTime = typeof slotObj === 'string' ? slotObj : slotObj.time;
                    const isAwk = typeof slotObj === 'string' ? false : Boolean(slotObj.awkward);
                    return `
                      <tr>
                        <th class="mono" style="text-align:left;">
                          ${escapeHtml(slotTime)}
                          ${isAwk ? '<div style="font-size:10px;color:var(--status-warn);">awkward</div>' : ''}
                        </th>
                        ${visibleDays.map((day) => {
                          const matches = filteredAssignments.filter(
                            (a) => a.roomId === roomId && a.day === day && a.slot === slotTime
                          );
                          if (matches.length === 0) {
                            return `<td><div class="tt-cell-empty">Free</div></td>`;
                          }
                          return `
                            <td>
                              ${matches.map((item) => {
                                const isClash = clashIndices.has(item._index);
                                return `
                                  <div class="tt-entry ${item.awkward ? 'is-awkward' : ''} ${isClash ? 'is-clash' : ''}">
                                    <div class="row-between" style="gap:4px;">
                                      <strong>${escapeHtml(item.code)}</strong>
                                      <span class="mono" style="font-size:10.5px;">cost ${item.stepCost}</span>
                                    </div>
                                    <span>${escapeHtml(item.section)} · ${item.students} st.</span>
                                    <span style="color:var(--ink-muted);">${escapeHtml(item.teacher)}</span>
                                    ${isClash ? '<span class="badge badge-err">CLASH</span>' : ''}
                                  </div>
                                `;
                              }).join('')}
                            </td>
                          `;
                        }).join('')}
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </section>
        `;
      })
      .join('');
  };

  renderRoomGrids();

  container.querySelectorAll('[data-switch-tt]').forEach((btn) => {
    btn.addEventListener('click', () => actions.runOrInspectAlgo(btn.getAttribute('data-switch-tt'), 'timetable'));
  });
  container.querySelector('#tt-filter-room')?.addEventListener('change', (e) => {
    filterRoom = e.target.value;
    renderRoomGrids();
  });
  container.querySelector('#tt-filter-section')?.addEventListener('change', (e) => {
    filterSection = e.target.value;
    renderRoomGrids();
  });
  container.querySelector('#tt-filter-teacher')?.addEventListener('change', (e) => {
    filterTeacher = e.target.value;
    renderRoomGrids();
  });
  container.querySelector('#tt-filter-day')?.addEventListener('change', (e) => {
    filterDay = e.target.value;
    renderRoomGrids();
  });
}
