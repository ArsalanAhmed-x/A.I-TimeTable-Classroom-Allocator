// Formulate screen: scenario picker, days & slots, scenario rooms (max 6),
// editable classes, CSV import (preserves all other settings), weights, node limit, algorithm.

import { IT_TOWER_ROOMS } from '../../data/itTowerRooms.js';
import { SCENARIOS, MAX_SCENARIO_ROOMS } from '../../data/sampleData.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Parses CSV text with expected header: code,teacher,section,students,type
function parseClassesCsv(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { ok: false, error: 'CSV file is empty.' };
  }

  const parsed = [];
  let startRow = 0;
  const firstLower = lines[0].toLowerCase();
  if (firstLower.includes('code') && firstLower.includes('teacher')) {
    startRow = 1;
  }

  for (let i = startRow; i < lines.length; i += 1) {
    const parts = lines[i].split(',').map((p) => p.trim());
    if (parts.length < 5) {
      return { ok: false, error: `Line ${i + 1} needs 5 comma-separated values: code,teacher,section,students,type.` };
    }
    const [code, teacher, section, studentsRaw, typeRaw] = parts;
    const students = Number(studentsRaw);
    const type = typeRaw.toLowerCase();

    if (!code || !teacher || !section) {
      return { ok: false, error: `Line ${i + 1} has an empty code, teacher, or section.` };
    }
    if (!Number.isFinite(students) || students <= 0) {
      return { ok: false, error: `Line ${i + 1} has invalid student count "${studentsRaw}".` };
    }
    if (type !== 'lab' && type !== 'lecture') {
      return { ok: false, error: `Line ${i + 1} type must be "lab" or "lecture" (got "${typeRaw}").` };
    }

    parsed.push({ code, teacher, section, students: Math.round(students), type });
  }

  if (parsed.length === 0) {
    return { ok: false, error: 'No class rows found in CSV.' };
  }

  return { ok: true, classes: parsed };
}

export function renderFormulateScreen(container, state, actions) {
  const selectedIds = new Set(state.roomIds);
  const selectedRooms = IT_TOWER_ROOMS.filter((r) => selectedIds.has(r.id));

  container.innerHTML = `
    <div class="page-shell">
      <div class="page-header">
        <div class="page-title-group">
          <h1>Formulate Problem</h1>
          <p>Configure scenarios, IT Tower rooms (max ${MAX_SCENARIO_ROOMS}), classes, weights, and search settings.</p>
        </div>
        <div class="toolbar">
          <button id="form-reset-btn" class="pill-btn-ghost">Reset Defaults</button>
          <button id="form-compare-btn" class="pill-btn-dark">Run All 3 (Compare)</button>
        </div>
      </div>

      <!-- Scenario, Algorithm & Weights -->
      <div class="grid-2">
        <section class="glass-card stack">
          <div class="card-header-row" style="margin-bottom:0;">
            <span class="card-kicker">Scenario &amp; Algorithm</span>
            <span class="badge badge-violet">${escapeHtml(SCENARIOS[state.scenarioId]?.label || 'Custom')}</span>
          </div>

          <div class="row">
            <button id="scenario-demo-btn" class="pill-btn-ghost ${state.scenarioId === 'demo' ? 'is-selected' : ''}">
              Demo (Mon–Tue, 4 rooms)
            </button>
            <button id="scenario-week-btn" class="pill-btn-ghost ${state.scenarioId === 'fullWeek' ? 'is-selected' : ''}">
              Full Week (Mon–Fri, 5 rooms)
            </button>
          </div>
          <p class="card-subtitle">
            Demo removes <code>IT-301</code> so A* solves all 7 classes optimally within 5,000 nodes (1,114 expanded). Full Week keeps all 5 default rooms; BFS and A* may hit the node limit there.
          </p>

          <div class="field-grid">
            <div class="field">
              <label for="algo-select">Default Algorithm (for top "Run Search" pill)</label>
              <select id="algo-select" class="select">
                <option value="astar" ${state.algorithm === 'astar' ? 'selected' : ''}>A* (Optimal with admissible h)</option>
                <option value="bfs" ${state.algorithm === 'bfs' ? 'selected' : ''}>BFS (Breadth-First, FIFO queue)</option>
                <option value="dfs" ${state.algorithm === 'dfs' ? 'selected' : ''}>DFS (Depth-First, LIFO stack)</option>
              </select>
            </div>
            <div class="field">
              <label for="node-limit-input">Node Limit</label>
              <input id="node-limit-input" class="input" type="number" min="1" max="50000" step="100" value="${state.nodeLimit}" />
            </div>
          </div>

          <div class="row">
            <span class="card-subtitle" style="font-weight:600;">Run separately:</span>
            <button type="button" class="pill-btn-ghost" data-run-algo="bfs">Run BFS</button>
            <button type="button" class="pill-btn-ghost" data-run-algo="dfs">Run DFS</button>
            <button type="button" class="pill-btn-ghost" data-run-algo="astar">Run A*</button>
          </div>
        </section>

        <section class="glass-card stack">
          <div class="card-header-row" style="margin-bottom:0;">
            <span class="card-kicker">Cost Weights (always &ge; 0)</span>
            <span class="badge badge-neutral">Saved automatically</span>
          </div>
          <div class="field-grid">
            <div class="field">
              <label for="w-empty">Empty Seat Weight</label>
              <input id="w-empty" class="input" type="number" min="0" step="1" value="${state.weights.emptySeatWeight}" />
            </div>
            <div class="field">
              <label for="w-awkward">Awkward Slot Weight</label>
              <input id="w-awkward" class="input" type="number" min="0" step="1" value="${state.weights.awkwardSlotWeight}" />
            </div>
            <div class="field">
              <label for="w-gap">Section Gap Weight</label>
              <input id="w-gap" class="input" type="number" min="0" step="1" value="${state.weights.sectionGapWeight}" />
            </div>
          </div>
          <p class="card-subtitle">
            Step cost = <code>(capacity - students) * emptySeatWeight + awkwardSlotWeight + sectionGapCost</code>.
            Gap cost is charged only when placing the last class of a section.
          </p>
        </section>
      </div>

      <!-- Scenario Room Selector (16 IT Tower rooms, max 6 selectable) -->
      <section class="glass-card stack">
        <div class="row-between">
          <span class="card-kicker">Scenario Rooms (active: ${selectedRooms.length} / ${MAX_SCENARIO_ROOMS} max)</span>
          <span class="card-subtitle">${selectedRooms.length ? selectedRooms.map((r) => escapeHtml(r.id)).join(', ') : 'Select at least 1 room'}</span>
        </div>
        <div class="chip-row" id="room-selector-grid">
          ${IT_TOWER_ROOMS.map((room) => {
            const active = selectedIds.has(room.id);
            return `
              <button type="button"
                      class="room-chip room-chip-toggle ${active ? 'is-active' : ''}"
                      data-room-id="${escapeHtml(room.id)}"
                      title="Floor ${room.floor} · ${room.type} · ${room.capacity} seats">
                <span>${escapeHtml(room.id)}</span>
                <span style="opacity:0.72;">${room.type === 'lab' ? 'Lab' : 'Lec'} ${room.capacity}</span>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <!-- Editable Days & Slots -->
      <div class="grid-2">
        <section class="glass-card stack">
          <div class="row-between">
            <span class="card-kicker">Days (${state.days.length})</span>
            <form id="add-day-form" class="row" style="gap:6px;">
              <input id="new-day-input" class="input input-sm" type="text" placeholder="e.g. Wed" style="width:100px;" />
              <button type="submit" class="pill-btn-ghost">+ Add Day</button>
            </form>
          </div>
          <div class="chip-row">
            ${state.days.map((day, i) => `
              <span class="room-chip">
                ${escapeHtml(day)}
                <button type="button" data-remove-day="${i}" style="border:none;background:none;cursor:pointer;color:var(--status-err);font-weight:700;" aria-label="Remove ${escapeHtml(day)}">&times;</button>
              </span>
            `).join('')}
          </div>
        </section>

        <section class="glass-card stack">
          <div class="row-between">
            <span class="card-kicker">Time Slots per Day (${state.slots.length})</span>
            <button type="button" id="add-slot-btn" class="pill-btn-ghost">+ Add Slot</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Time</th>
                  <th>Awkward?</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${state.slots.map((slot, i) => `
                  <tr>
                    <td class="mono">${i}</td>
                    <td><input type="text" class="input input-sm" data-slot-time="${i}" value="${escapeHtml(slot.time)}" style="width:110px;" /></td>
                    <td>
                      <label class="row" style="gap:6px;font-size:12px;cursor:pointer;">
                        <input type="checkbox" data-slot-awkward="${i}" ${slot.awkward ? 'checked' : ''} />
                        Awkward
                      </label>
                    </td>
                    <td style="text-align:right;">
                      <button type="button" class="pill-btn-ghost" data-remove-slot="${i}" style="padding:4px 9px;font-size:11.5px;">Remove</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <!-- Editable Classes + CSV Import -->
      <section class="glass-card stack">
        <div class="row-between">
          <div>
            <span class="card-kicker">Classes (${state.classes.length} — fixed placement order)</span>
            <p class="card-subtitle">Importing a CSV updates only this class list; weights, days, slots, rooms, and node limit stay intact.</p>
          </div>
          <div class="toolbar">
            <label class="pill-btn-ghost" style="cursor:pointer;">
              Import CSV
              <input id="csv-import-input" type="file" accept=".csv,text/csv" hidden />
            </label>
            <button type="button" id="add-class-btn" class="pill-btn-ghost">+ Add Class</button>
          </div>
        </div>

        <div id="csv-status" hidden></div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Code</th>
                <th>Teacher</th>
                <th>Section</th>
                <th>Students</th>
                <th>Type</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${state.classes.map((cls, i) => `
                <tr>
                  <td class="mono">${i + 1}</td>
                  <td><input class="input input-sm" data-cls-field="code" data-cls-idx="${i}" value="${escapeHtml(cls.code)}" style="min-width:90px;" /></td>
                  <td><input class="input input-sm" data-cls-field="teacher" data-cls-idx="${i}" value="${escapeHtml(cls.teacher)}" style="min-width:130px;" /></td>
                  <td><input class="input input-sm" data-cls-field="section" data-cls-idx="${i}" value="${escapeHtml(cls.section)}" style="min-width:95px;" /></td>
                  <td><input class="input input-sm" type="number" min="1" max="100" data-cls-field="students" data-cls-idx="${i}" value="${cls.students}" style="width:76px;" /></td>
                  <td>
                    <select class="select input-sm" data-cls-field="type" data-cls-idx="${i}" style="min-width:95px;">
                      <option value="lecture" ${cls.type === 'lecture' ? 'selected' : ''}>lecture</option>
                      <option value="lab" ${cls.type === 'lab' ? 'selected' : ''}>lab</option>
                    </select>
                  </td>
                  <td style="text-align:right;">
                    <button type="button" class="pill-btn-ghost" data-remove-class="${i}" style="padding:4px 9px;font-size:11.5px;">Delete</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;

  // Action buttons
  container.querySelector('#form-compare-btn')?.addEventListener('click', () => actions.runCompareAll());
  container.querySelector('#form-reset-btn')?.addEventListener('click', () => actions.resetDefaults());
  container.querySelectorAll('[data-run-algo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const algo = btn.getAttribute('data-run-algo');
      actions.updateSettings({ algorithm: algo });
      actions.runSearch(algo, { navigateTo: 'trace' });
    });
  });

  // Scenario buttons
  container.querySelector('#scenario-demo-btn')?.addEventListener('click', () => actions.switchScenario('demo'));
  container.querySelector('#scenario-week-btn')?.addEventListener('click', () => actions.switchScenario('fullWeek'));

  // Algorithm & node limit
  container.querySelector('#algo-select')?.addEventListener('change', (e) => {
    actions.updateSettings({ algorithm: e.target.value });
  });
  container.querySelector('#node-limit-input')?.addEventListener('change', (e) => {
    const val = Math.max(1, Number(e.target.value) || 5000);
    actions.updateSettings({ nodeLimit: val });
  });

  // Weights
  const bindWeight = (id, key) => {
    container.querySelector(id)?.addEventListener('change', (e) => {
      const val = Math.max(0, Number(e.target.value) || 0);
      actions.updateWeight(key, val);
    });
  };
  bindWeight('#w-empty', 'emptySeatWeight');
  bindWeight('#w-awkward', 'awkwardSlotWeight');
  bindWeight('#w-gap', 'sectionGapWeight');

  // Room toggles (enforces max 6 rooms)
  container.querySelectorAll('[data-room-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.toggleScenarioRoom(btn.getAttribute('data-room-id'));
    });
  });

  // Day management
  container.querySelector('#add-day-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = container.querySelector('#new-day-input');
    const day = input.value.trim();
    if (!day) return;
    actions.addDay(day);
  });
  container.querySelectorAll('[data-remove-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.removeDay(Number(btn.getAttribute('data-remove-day')));
    });
  });

  // Slot management
  container.querySelector('#add-slot-btn')?.addEventListener('click', () => actions.addSlot());
  container.querySelectorAll('[data-slot-time]').forEach((input) => {
    input.addEventListener('change', () => {
      actions.updateSlot(Number(input.getAttribute('data-slot-time')), { time: input.value.trim() || '12:00' });
    });
  });
  container.querySelectorAll('[data-slot-awkward]').forEach((box) => {
    box.addEventListener('change', () => {
      actions.updateSlot(Number(box.getAttribute('data-slot-awkward')), { awkward: box.checked });
    });
  });
  container.querySelectorAll('[data-remove-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.removeSlot(Number(btn.getAttribute('data-remove-slot')));
    });
  });

  // Class list management
  container.querySelector('#add-class-btn')?.addEventListener('click', () => actions.addClass());
  container.querySelectorAll('[data-cls-field]').forEach((el) => {
    el.addEventListener('change', () => {
      const idx = Number(el.getAttribute('data-cls-idx'));
      const field = el.getAttribute('data-cls-field');
      const value = field === 'students' ? Math.max(1, Number(el.value) || 1) : el.value.trim();
      actions.updateClass(idx, field, value);
    });
  });
  container.querySelectorAll('[data-remove-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.removeClass(Number(btn.getAttribute('data-remove-class')));
    });
  });

  // CSV Import (strictly updates classes only — preserves all other settings!)
  container.querySelector('#csv-import-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseClassesCsv(text);
    const statusBox = container.querySelector('#csv-status');

    if (!parsed.ok) {
      statusBox.hidden = false;
      statusBox.className = 'banner banner-err';
      statusBox.textContent = `CSV Import Error: ${parsed.error}`;
      e.target.value = '';
      return;
    }

    actions.importClassesOnly(parsed.classes);
    e.target.value = '';
  });
}
