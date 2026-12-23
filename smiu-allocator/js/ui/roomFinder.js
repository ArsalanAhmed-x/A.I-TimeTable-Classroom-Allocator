// Room Finder screen: displays ALL 16 real IT Tower rooms.
// Room availability always comes from the active valid timetable (explicitly stated on screen).
// Features are display-only and never affect search constraints.

import { IT_TOWER_ROOMS } from '../../data/itTowerRooms.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderRoomFinderScreen(container, state) {
  const activeSource = state.activeTimetableSource;
  const activeAssignments = activeSource?.finalState?.assignments || [];

  const defaultDay = state.days[0] || 'Mon';
  const defaultSlot = typeof state.slots[0] === 'string' ? state.slots[0] : state.slots[0]?.time || '08:30';

  let filterDay = defaultDay;
  let filterSlot = defaultSlot;
  let filterType = 'all';
  let filterFloor = 'all';
  let filterMinSeats = 0;
  let filterQuery = state.finderInitialQuery || '';

  const slotTimes = state.slots.map((s) => (typeof s === 'string' ? s : s.time));

  container.innerHTML = `
    <div class="page-shell">
      <div class="page-header">
        <div class="page-title-group">
          <h1>IT Tower Room Finder</h1>
          <p>Check availability across all <strong>16 real rooms</strong> (Floors 2–5; no ground or first floor rooms).</p>
        </div>
        <span id="rf-summary-badge" class="badge badge-ok"></span>
      </div>

      <!-- Explicit timetable source banner -->
      <div class="banner ${activeSource ? 'banner-ok' : 'banner-info'}">
        <span>
          ${activeSource
            ? `<strong>Availability source: Active timetable</strong> (${escapeHtml((activeSource.algorithm || 'search').toUpperCase().replace('ASTAR', 'A*'))}, total cost ${activeSource.totalCost}). Room features below are display-only and are not search constraints.`
            : '<strong>Availability source: Active timetable (None yet).</strong> No valid search timetable has been generated yet, so all 16 IT Tower rooms are currently shown as free. Room features are display-only.'}
        </span>
      </div>

      <!-- Filter controls -->
      <section class="glass-card">
        <div class="field-grid">
          <div class="field">
            <label for="rf-day">Day</label>
            <select id="rf-day" class="select">
              ${state.days.map((d) => `<option value="${escapeHtml(d)}" ${d === filterDay ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="rf-slot">Slot</label>
            <select id="rf-slot" class="select">
              ${slotTimes.map((t) => `<option value="${escapeHtml(t)}" ${t === filterSlot ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="rf-type">Room Type</label>
            <select id="rf-type" class="select">
              <option value="all">All Types</option>
              <option value="lab">Computer Lab</option>
              <option value="lecture">Lecture Hall</option>
            </select>
          </div>
          <div class="field">
            <label for="rf-floor">Floor</label>
            <select id="rf-floor" class="select">
              <option value="all">All Floors (2–5)</option>
              <option value="2">Floor 2 (Labs)</option>
              <option value="3">Floor 3</option>
              <option value="4">Floor 4</option>
              <option value="5">Floor 5</option>
            </select>
          </div>
          <div class="field">
            <label for="rf-seats">Min Seats</label>
            <input id="rf-seats" class="input" type="number" min="0" max="60" value="0" />
          </div>
          <div class="field">
            <label for="rf-query">Search</label>
            <input id="rf-query" class="input" type="search" value="${escapeHtml(filterQuery)}" placeholder="ID, name, or feature..." />
          </div>
        </div>
      </section>

      <!-- Room cards grid -->
      <div id="rf-grid" class="grid-4"></div>
    </div>
  `;

  const renderRooms = () => {
    const grid = container.querySelector('#rf-grid');
    const summaryBadge = container.querySelector('#rf-summary-badge');
    if (!grid || !summaryBadge) return;

    const busyMap = new Map();
    for (const a of activeAssignments) {
      if (a.day === filterDay && a.slot === filterSlot) {
        busyMap.set(a.roomId, a);
      }
    }

    const totalFreeAll16 = IT_TOWER_ROOMS.filter((room) => !busyMap.has(room.id)).length;
    summaryBadge.textContent = `${totalFreeAll16} / ${IT_TOWER_ROOMS.length} Free at ${filterDay} ${filterSlot}`;

    const q = filterQuery.trim().toLowerCase();
    const filtered = IT_TOWER_ROOMS.filter((room) => {
      if (filterType !== 'all' && room.type !== filterType) return false;
      if (filterFloor !== 'all' && String(room.floor) !== filterFloor) return false;
      if (room.capacity < filterMinSeats) return false;
      if (q) {
        const hay = `${room.id} ${room.name} ${room.type} ${room.features.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="glass-card empty-state" style="grid-column:1 / -1;"><p>No IT Tower rooms match the selected filters.</p></div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((room) => {
        const booking = busyMap.get(room.id);
        return `
          <article class="glass-card room-card ${booking ? 'is-busy' : 'is-free'}">
            <div class="row-between">
              <span class="mono" style="font-size:11.5px;font-weight:600;color:var(--ink-muted);">${escapeHtml(room.id)}</span>
              <span class="badge ${booking ? 'badge-err' : 'badge-ok'}">${booking ? 'Occupied' : 'Free'}</span>
            </div>
            <div>
              <strong style="font-size:15px;">${escapeHtml(room.name)}</strong>
              <div class="card-subtitle">Floor ${room.floor} · ${room.type === 'lab' ? 'Computer Lab' : 'Lecture Hall'} · ${room.capacity} seats</div>
            </div>
            ${booking
              ? `<div style="font-size:12px;padding:7px 9px;border-radius:10px;background:rgba(244,63,94,0.09);color:#881337;">
                   <strong>${escapeHtml(booking.code)}</strong> (${escapeHtml(booking.section)})<br/>
                   ${escapeHtml(booking.teacher)}
                 </div>`
              : `<div style="font-size:12px;padding:7px 9px;border-radius:10px;background:rgba(13,148,136,0.08);color:#115e59;">
                   Available on ${escapeHtml(filterDay)} at ${escapeHtml(filterSlot)}.
                 </div>`}
            <div class="chip-row" style="gap:5px;">
              ${room.features.map((f) => `<span class="feature-chip">${escapeHtml(f)}</span>`).join('')}
            </div>
          </article>
        `;
      })
      .join('');
  };

  renderRooms();

  container.querySelector('#rf-day')?.addEventListener('change', (e) => {
    filterDay = e.target.value;
    renderRooms();
  });
  container.querySelector('#rf-slot')?.addEventListener('change', (e) => {
    filterSlot = e.target.value;
    renderRooms();
  });
  container.querySelector('#rf-type')?.addEventListener('change', (e) => {
    filterType = e.target.value;
    renderRooms();
  });
  container.querySelector('#rf-floor')?.addEventListener('change', (e) => {
    filterFloor = e.target.value;
    renderRooms();
  });
  container.querySelector('#rf-seats')?.addEventListener('input', (e) => {
    filterMinSeats = Math.max(0, Number(e.target.value) || 0);
    renderRooms();
  });
  container.querySelector('#rf-query')?.addEventListener('input', (e) => {
    filterQuery = e.target.value;
    renderRooms();
  });
}
