// Overview Hero screen ("Futuristic Glass Lab").
// Renders the staircase headline, animated glass orb search graph, 6 frosted-glass cards,
// and JS-drawn elbow connector lines calculated from actual card positions.

import { IT_TOWER_ROOMS } from '../../data/itTowerRooms.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Counts how many of the 16 IT Tower rooms are free at the first available day/slot.
function getDefaultFreeRoomSummary(state) {
  const day = state.days[0] || 'Mon';
  const slotEntry = state.slots[0];
  const slot = typeof slotEntry === 'string' ? slotEntry : slotEntry?.time || '08:30';
  const activeAssignments = state.activeTimetableSource?.finalState?.assignments || [];

  const busyIds = new Set(
    activeAssignments
      .filter((a) => a.day === day && a.slot === slot)
      .map((a) => a.roomId)
  );

  const freeCount = IT_TOWER_ROOMS.filter((room) => !busyIds.has(room.id)).length;
  return { freeCount, total: IT_TOWER_ROOMS.length, day, slot };
}

// Builds the inline SVG holographic search graph inside the central glass orb.
function buildOrbGraphSvg() {
  return `
    <svg viewBox="0 0 360 360" aria-label="Animated search graph orb">
      <defs>
        <radialGradient id="orbCoreGlow" cx="50%" cy="48%" r="48%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9" />
          <stop offset="35%" stop-color="#7be8ff" stop-opacity="0.58" />
          <stop offset="75%" stop-color="#3b82f6" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#7b61ff" stop-opacity="0.06" />
        </radialGradient>
        <filter id="iceGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <!-- Soft internal glow & latitude rings -->
      <circle cx="180" cy="180" r="160" fill="url(#orbCoreGlow)" />
      <ellipse cx="180" cy="180" rx="134" ry="52" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1" />
      <ellipse cx="180" cy="180" rx="112" ry="112" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="1" stroke-dasharray="4 6" />
      <ellipse cx="180" cy="180" rx="60" ry="138" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="1" />

      <!-- Search tree edges -->
      <g stroke="rgba(255,255,255,0.72)" stroke-width="1.6" fill="none" stroke-linecap="round">
        <path d="M180 70 L118 126" />
        <path d="M180 70 L180 128" />
        <path d="M180 70 L246 126" />
        <path d="M118 126 L86 196" />
        <path d="M118 126 L142 194" />
        <path d="M180 128 L142 194" />
        <path d="M180 128 L216 194" />
        <path d="M246 126 L216 194" />
        <path d="M246 126 L274 196" />
        <path d="M142 194 L118 258" />
        <path d="M216 194 L240 258" />
        <path d="M142 194 L180 264" />
      </g>

      <!-- Highlighted optimal path -->
      <path d="M180 70 L180 128 L216 194 L180 264"
            fill="none"
            stroke="#00f0ff"
            stroke-width="3.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            filter="url(#iceGlow)" />

      <!-- Subtle pulsing beacon ring on goal node -->
      <circle cx="180" cy="264" r="15" fill="none" stroke="#ff5ca8" stroke-width="1.8" opacity="0.85">
        <animate attributeName="r" values="11;22;11" dur="3.4s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.9;0.15;0.9" dur="3.4s" repeatCount="indefinite" />
      </circle>

      <!-- Start, expanded, frontier, and goal nodes -->
      <g filter="url(#iceGlow)">
        <!-- Start node -->
        <circle cx="180" cy="70" r="10" fill="#7b61ff" stroke="#ffffff" stroke-width="2.4" />
        <!-- Depth 1 -->
        <circle cx="118" cy="126" r="7.5" fill="#bae6fd" stroke="#ffffff" stroke-width="2" />
        <circle cx="180" cy="128" r="9" fill="#38bdf8" stroke="#ffffff" stroke-width="2.4" />
        <circle cx="246" cy="126" r="7.5" fill="#c7d2fe" stroke="#ffffff" stroke-width="2" />
        <!-- Depth 2 -->
        <circle cx="86" cy="196" r="6" fill="#e0e7ff" stroke="#ffffff" stroke-width="1.8" />
        <circle cx="142" cy="194" r="7.5" fill="#7dd3fc" stroke="#ffffff" stroke-width="2" />
        <circle cx="216" cy="194" r="9" fill="#38bdf8" stroke="#ffffff" stroke-width="2.4" />
        <circle cx="274" cy="196" r="6" fill="#e0e7ff" stroke="#ffffff" stroke-width="1.8" />
        <!-- Depth 3 -->
        <circle cx="118" cy="258" r="6" fill="#c7d2fe" stroke="#ffffff" stroke-width="1.8" />
        <circle cx="240" cy="258" r="6" fill="#c7d2fe" stroke="#ffffff" stroke-width="1.8" />
        <!-- Goal node -->
        <circle cx="180" cy="264" r="11" fill="#ff4599" stroke="#ffffff" stroke-width="2.6" />
      </g>

      <!-- Subtle floating telemetry particles -->
      <g fill="#ffffff" opacity="0.78">
        <circle cx="98" cy="96" r="2.2">
          <animate attributeName="opacity" values="0.3;1;0.3" dur="2.8s" repeatCount="indefinite" />
        </circle>
        <circle cx="268" cy="98" r="2">
          <animate attributeName="opacity" values="0.9;0.25;0.9" dur="3.6s" repeatCount="indefinite" />
        </circle>
        <circle cx="256" cy="232" r="2.2">
          <animate attributeName="opacity" values="0.4;1;0.4" dur="2.4s" repeatCount="indefinite" />
        </circle>
      </g>

      <!-- Minimal clean labels inside orb -->
      <text x="180" y="48" text-anchor="middle" fill="#1e293b" font-size="11" font-weight="600" opacity="0.75">s₀</text>
      <text x="180" y="294" text-anchor="middle" fill="#1e293b" font-size="11" font-weight="700" opacity="0.82">GOAL</text>
    </svg>
  `;
}

// Builds the radial tick progress ring for the Nodes Expanded hero card.
function buildProgressRingSvg(percent) {
  const ticks = 44;
  const filledTicks = Math.round((Math.max(0, Math.min(100, percent)) / 100) * ticks);
  const cx = 72;
  const cy = 72;
  const rInner = 54;
  const rOuter = 63;

  let lines = '';
  for (let i = 0; i < ticks; i += 1) {
    const angle = (i / ticks) * Math.PI * 2 - Math.PI / 2;
    const x1 = cx + Math.cos(angle) * rInner;
    const y1 = cy + Math.sin(angle) * rInner;
    const x2 = cx + Math.cos(angle) * rOuter;
    const y2 = cy + Math.sin(angle) * rOuter;
    const color = i < filledTicks ? '#b44be8' : 'rgba(130, 136, 164, 0.25)';
    lines += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="2" stroke-linecap="round" />`;
  }

  return `<svg viewBox="0 0 144 144" width="144" height="144" aria-hidden="true">${lines}</svg>`;
}

// Builds the g / h / f wave chart from the latest trace (or a clean idle wave before running).
function buildCostWaveSvg(trace) {
  const width = 205;
  const height = 62;

  if (!trace || trace.length < 2) {
    return `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" aria-hidden="true">
        <path d="M0 36 Q26 10 52 34 T104 34 T156 34 T205 24" fill="none" stroke="#ff4599" stroke-width="1.8" opacity="0.85" />
        <path d="M0 24 Q26 50 52 26 T104 28 T156 26 T205 38" fill="none" stroke="#7b61ff" stroke-width="1.8" opacity="0.85" />
        <path d="M0 44 Q52 20 104 32 T205 18" fill="none" stroke="#0ea5e9" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.85" />
      </svg>
    `;
  }

  const maxPoints = 28;
  const step = Math.max(1, Math.floor(trace.length / maxPoints));
  const sampled = trace.filter((_, idx) => idx % step === 0).slice(-maxPoints);
  if (sampled[sampled.length - 1] !== trace[trace.length - 1]) {
    sampled.push(trace[trace.length - 1]);
  }

  const allVals = sampled
    .flatMap((t) => [t.g, t.h, t.f])
    .filter((v) => Number.isFinite(v));
  const maxVal = Math.max(1, ...allVals);

  const toPath = (key) =>
    sampled
      .map((item, idx) => {
        const val = Number.isFinite(item[key]) ? item[key] : maxVal;
        const x = (idx / Math.max(1, sampled.length - 1)) * (width - 8) + 4;
        const y = height - 8 - (val / maxVal) * (height - 18);
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" aria-label="Cost trace chart for g, h, and f">
      <path d="${toPath('f')}" fill="none" stroke="#ff4599" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${toPath('g')}" fill="none" stroke="#7b61ff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${toPath('h')}" fill="none" stroke="#0ea5e9" stroke-width="1.5" stroke-dasharray="3 3" stroke-linecap="round" />
    </svg>
  `;
}

// Builds the mini frontier size sparkline chart for the right hero card.
function buildFrontierMiniSvg(trace) {
  const width = 200;
  const height = 84;

  const series = trace && trace.length > 1
    ? (() => {
        const step = Math.max(1, Math.floor(trace.length / 24));
        return trace
          .filter((_, i) => i % step === 0)
          .slice(-24)
          .map((t) => (t.frontier ? t.frontier.length : 0));
      })()
    : [2, 6, 11, 14, 18, 22, 19, 24, 21, 17, 13, 9];

  const maxVal = Math.max(1, ...series);
  const points = series.map((v, idx) => {
    const x = (idx / Math.max(1, series.length - 1)) * (width - 14) + 7;
    const y = height - 10 - (v / maxVal) * (height - 24);
    return { x, y };
  });

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L${points[points.length - 1].x.toFixed(1)} ${height - 6} L${points[0].x.toFixed(1)} ${height - 6} Z`;

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" aria-label="Frontier size mini chart">
      <defs>
        <linearGradient id="frontierGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#7b61ff" stop-opacity="0.06" />
        </linearGradient>
      </defs>
      <path d="${area}" fill="url(#frontierGrad)" />
      <path d="${line}" fill="none" stroke="#0284c7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${points[points.length - 1].x.toFixed(1)}" cy="${points[points.length - 1].y.toFixed(1)}" r="3.6" fill="#ff4599" stroke="#fff" stroke-width="1.5" />
    </svg>
  `;
}

// Draws crisp elbow connector lines from each card's bounding box to the orb perimeter.
function drawHeroConnectors(stage) {
  const svg = stage.querySelector('.hero-connectors');
  const orb = stage.querySelector('.hero-orb');
  if (!svg || !orb) return;

  // Hide connectors when stacked on mobile.
  if (window.innerWidth <= 960) {
    svg.innerHTML = '';
    return;
  }

  const stageRect = stage.getBoundingClientRect();
  const orbRect = orb.getBoundingClientRect();
  if (stageRect.width === 0 || orbRect.width === 0) return;

  const width = stageRect.width;
  const height = stageRect.height;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const orbCx = orbRect.left - stageRect.left + orbRect.width / 2;
  const orbCy = orbRect.top - stageRect.top + orbRect.height / 2;
  const orbR = orbRect.width / 2 - 4;

  const anchorSpecs = [
    { card: 'state', side: 'right', orbAngleDeg: -142 },
    { card: 'preview', side: 'right', orbAngleDeg: -178 },
    { card: 'expanded', side: 'right', orbAngleDeg: 148 },
    { card: 'finder', side: 'left', orbAngleDeg: -42 },
    { card: 'frontier', side: 'left', orbAngleDeg: 6 },
    { card: 'cost', side: 'top', orbAngleDeg: 58 },
  ];

  let markup = '';

  for (const spec of anchorSpecs) {
    const el = stage.querySelector(`.hero-card[data-card="${spec.card}"]`);
    if (!el) continue;
    const r = el.getBoundingClientRect();

    let sx = r.left - stageRect.left;
    let sy = r.top - stageRect.top + r.height / 2;

    if (spec.side === 'right') {
      sx = r.right - stageRect.left;
      sy = r.top - stageRect.top + r.height * 0.52;
    } else if (spec.side === 'left') {
      sx = r.left - stageRect.left;
      sy = r.top - stageRect.top + r.height * 0.45;
    } else if (spec.side === 'top') {
      sx = r.left - stageRect.left + r.width * 0.34;
      sy = r.top - stageRect.top;
    }

    const rad = (spec.orbAngleDeg * Math.PI) / 180;
    const ex = orbCx + Math.cos(rad) * orbR;
    const ey = orbCy + Math.sin(rad) * orbR;

    const midX = spec.side === 'top' ? sx : sx + (ex - sx) * 0.52;
    const midY = spec.side === 'top' ? ey : sy;

    markup += `
      <g>
        <polyline points="${sx.toFixed(1)},${sy.toFixed(1)} ${midX.toFixed(1)},${midY.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}"
                  fill="none"
                  stroke="rgba(255,255,255,0.92)"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round" />
        <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4.5" fill="#ffffff" stroke="rgba(123,97,255,0.45)" stroke-width="1.5" />
        <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="4" fill="#62e3ff" stroke="#ffffff" stroke-width="1.6" />
      </g>
    `;
  }

  svg.innerHTML = markup;
}

export function renderOverviewScreen(container, state, actions) {
  const result = state.activeResult;
  const expanded = result ? result.nodesExpanded : 0;
  const limit = result ? result.nodeLimit : state.nodeLimit;
  const percent = limit > 0 ? Math.min(100, Math.round((expanded / limit) * 100)) : 0;
  const algoLabel = (state.activeResultAlgo || state.algorithm || 'astar').toUpperCase().replace('ASTAR', 'A*');

  const statusPill = !result
    ? `${algoLabel} · Ready`
    : result.found
      ? `Goal · cost ${result.totalCost}`
      : result.limitReached
        ? 'Limit Reached'
        : 'No Solution';

  const latestTrace = result?.trace?.[result.trace.length - 1];
  const fReadout = latestTrace && Number.isFinite(latestTrace.f) ? `f=${latestTrace.f}` : 'Ready';
  const freeSummary = getDefaultFreeRoomSummary(state);

  container.innerHTML = `
    <section class="hero-stage" id="hero-stage">
      <svg class="hero-connectors" aria-hidden="true"></svg>

      <!-- Centerpiece glowing glass orb -->
      <div class="hero-orb-wrap">
        <div class="hero-orb">
          ${buildOrbGraphSvg()}
        </div>
      </div>

      <!-- 6 frosted-glass cards floating around the orb -->
      <div class="hero-cards">
        <!-- 1. Algorithm State -->
        <article class="glass-card hero-card" data-card="state">
          <div class="card-header-row">
            <span class="card-kicker">
              <span class="card-kicker-icon">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 18V8M10 18V4M16 18v-7M22 18v-4"/></svg>
              </span>
              Algorithm State
            </span>
            <span class="badge badge-violet">${escapeHtml(algoLabel)}</span>
          </div>
          <div style="position:relative;height:66px;display:flex;align-items:center;justify-content:center;">
            <svg viewBox="0 0 200 66" width="100%" height="66" aria-hidden="true">
              <path d="M4 58 C54 58, 72 8, 100 8 C128 8, 146 58, 196 58" fill="none" stroke="rgba(123,97,255,0.22)" stroke-width="1.5" />
              <path d="M12 58 C60 58, 78 20, 100 20 C122 20, 140 58, 188 58" fill="none" stroke="#ff4599" stroke-width="2" />
              <path d="M20 58 C68 58, 84 30, 100 30 C116 30, 132 58, 180 58" fill="none" stroke="#7b61ff" stroke-width="2" />
            </svg>
            <span class="hero-state-pill">${escapeHtml(statusPill)}</span>
          </div>
        </article>

        <!-- 2. Live Search Preview -->
        <article class="glass-card hero-card" data-card="preview">
          <div class="hero-preview-row">
            <div>
              <div class="card-kicker" style="margin-bottom:4px;">Live Search Preview</div>
              <p class="card-subtitle">Step through how AI search places each class without clashes.</p>
            </div>
            <button id="hero-play-btn" class="circle-btn-dark" title="Play search trace" aria-label="Play search trace">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z"/>
              </svg>
            </button>
          </div>
        </article>

        <!-- 3. Nodes Expanded ring -->
        <article class="glass-card hero-card hero-ring-card" data-card="expanded">
          ${buildProgressRingSvg(percent)}
          <div class="hero-ring-center">
            <span class="label">Nodes Expanded</span>
            <span class="value">${result ? percent + '%' : '0%'}</span>
            <span class="sub">${expanded.toLocaleString()} / ${limit.toLocaleString()}</span>
          </div>
        </article>

        <!-- 4. Room Finder -->
        <article class="glass-card hero-card" data-card="finder">
          <div class="card-header-row" style="margin-bottom:6px;">
            <span class="card-kicker">Room Finder</span>
            <span class="badge badge-ok">${freeSummary.freeCount}/${freeSummary.total} Free</span>
          </div>
          <p class="card-subtitle">IT Tower at <strong>${escapeHtml(freeSummary.day)} ${escapeHtml(freeSummary.slot)}</strong> from active timetable.</p>
          <form id="hero-finder-form" class="hero-quick-search">
            <input id="hero-finder-input" type="search" placeholder="Search room or feature..." aria-label="Search IT Tower rooms" />
            <button type="submit" class="circle-icon-btn" title="Open Room Finder" aria-label="Search rooms" style="width:28px;height:28px;flex-shrink:0;">
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.2-4.2"/></svg>
            </button>
          </form>
        </article>

        <!-- 5. Frontier Size mini chart -->
        <article class="glass-card hero-card" data-card="frontier">
          <div class="card-header-row">
            <span class="card-kicker" style="font-size:15px;">Frontier Size</span>
            <button id="hero-compare-btn" class="circle-btn-dark" style="width:32px;height:32px;" title="Compare BFS, DFS, and A*" aria-label="Open Compare screen">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 17 17 7M9 7h8v8"/></svg>
            </button>
          </div>
          <p class="card-subtitle" style="margin-bottom:10px;">
            ${result ? `Peak frontier: <strong>${result.maxFrontierSize.toLocaleString()}</strong> nodes queued.` : 'Compare queue, stack, and priority-queue growth side by side.'}
          </p>
          <div class="hero-chart-box">
            ${buildFrontierMiniSvg(result?.trace)}
          </div>
        </article>

        <!-- 6. Cost Trace (g, h, f wave chart) -->
        <article class="glass-card hero-card" data-card="cost">
          <div class="card-header-row" style="margin-bottom:6px;">
            <span class="card-kicker">
              <span class="card-kicker-icon">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12c2-6 4 6 6 0s4 6 6 0 4 4 6-2"/></svg>
              </span>
              Cost Trace
            </span>
            <span class="badge badge-ice">${escapeHtml(fReadout)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <div style="flex:1;min-width:0;">${buildCostWaveSvg(result?.trace)}</div>
            <div style="font-size:10.5px;color:var(--ink-muted);display:flex;flex-direction:column;gap:3px;white-space:nowrap;">
              <span><strong style="color:#7b61ff;">●</strong> g</span>
              <span><strong style="color:#0ea5e9;">●</strong> h</span>
              <span><strong style="color:#ff4599;">●</strong> f</span>
            </div>
          </div>
        </article>
      </div>

      <!-- Huge thin uppercase white staircase headline -->
      <h1 class="hero-headline">
        <span>Search</span>
        <span class="step-2">Your Timetable</span>
        <span class="step-3">In Motion <i class="hero-headline-stripe" aria-hidden="true"></i></span>
      </h1>

      <!-- Bottom-right chamfered notch with CTA -->
      <div class="hero-cta-notch">
        <p>Explore clash-free classroom schedules across SMIU's IT Tower — inspect every search step, heuristic, and cost in real time.</p>
        <button id="hero-start-btn" class="btn-pink-cut">Start Search Lab</button>
      </div>
    </section>
  `;

  const stage = container.querySelector('#hero-stage');
  drawHeroConnectors(stage);

  // Recalculate connector lines whenever the stage resizes (desktop <-> resize).
  const onResize = () => drawHeroConnectors(stage);
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
  if (observer) observer.observe(stage);
  window.addEventListener('resize', onResize);

  // Also run once after next paint to ensure card sizes are finalized.
  requestAnimationFrame(onResize);

  // Hook card actions.
  container.querySelector('#hero-start-btn')?.addEventListener('click', () => {
    actions.navigate('formulate');
  });
  container.querySelector('#hero-compare-btn')?.addEventListener('click', () => {
    actions.navigate('compare');
  });
  container.querySelector('#hero-play-btn')?.addEventListener('click', () => {
    if (!state.activeResult) {
      actions.runSearch(state.algorithm, { navigateTo: 'trace', autoPlay: true });
    } else {
      actions.openTraceAutoPlay();
    }
  });
  container.querySelector('#hero-finder-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = container.querySelector('#hero-finder-input')?.value || '';
    actions.openRoomFinderWithQuery(query);
  });

  // Cleanup listener/observer when switching away from Overview.
  return () => {
    window.removeEventListener('resize', onResize);
    if (observer) observer.disconnect();
  };
}
