// Trace screen: play, pause, step forward/back, scrubber, trace table, frontier table,
// and honest node-limit warning explaining exponential branching growth.

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatNum(v) {
  return Number.isFinite(v) ? String(v) : '∞';
}

export function renderTraceScreen(container, state, actions) {
  const result = state.activeResult;

  if (!result || result.trace.length === 0) {
    container.innerHTML = `
      <div class="page-shell">
        <div class="page-header">
          <div class="page-title-group">
            <h1>Search Trace</h1>
            <p>Inspect every expanded node and frontier queue snapshot step by step.</p>
          </div>
        </div>
        <div class="glass-card empty-state">
          <p>No search trace yet. Pick an algorithm to run separately:</p>
          <div class="algo-switch">
            <button data-run-trace="bfs">Run BFS</button>
            <button data-run-trace="dfs">Run DFS</button>
            <button data-run-trace="astar" class="is-active">Run A*</button>
          </div>
        </div>
      </div>
    `;
    container.querySelectorAll('[data-run-trace]').forEach((btn) => {
      btn.addEventListener('click', () => actions.runOrInspectAlgo(btn.getAttribute('data-run-trace'), 'trace'));
    });
    return;
  }

  const trace = result.trace;
  const maxIndex = trace.length - 1;
  let currentIndex = Math.min(Math.max(0, state.traceIndex || 0), maxIndex);
  let isPlaying = Boolean(state.autoPlayTrace);
  let speedMs = 550;
  let timerId = null;

  container.innerHTML = `
    <div class="page-shell">
      <div class="page-header">
        <div class="page-title-group">
          <h1>Search Trace</h1>
          <p>Step through expanded nodes (${trace.length.toLocaleString()} steps recorded, peak frontier ${result.maxFrontierSize.toLocaleString()}).</p>
        </div>
        <div class="toolbar">
          <div class="algo-switch" aria-label="Switch or run algorithm">
            <button data-switch-trace="bfs" class="${state.activeResultAlgo === 'bfs' ? 'is-active' : ''}">BFS</button>
            <button data-switch-trace="dfs" class="${state.activeResultAlgo === 'dfs' ? 'is-active' : ''}">DFS</button>
            <button data-switch-trace="astar" class="${state.activeResultAlgo === 'astar' ? 'is-active' : ''}">A*</button>
          </div>
          ${result.found
            ? `<span class="badge badge-ok">Goal Found · cost ${result.totalCost}</span>`
            : result.limitReached
              ? `<span class="badge badge-warn">Node Limit (${result.nodesExpanded}/${result.nodeLimit})</span>`
              : `<span class="badge badge-err">No Solution</span>`}
        </div>
      </div>

      ${result.limitReached
        ? `<div class="banner banner-warn">
             <span>
               <strong>Node limit reached (${result.nodesExpanded.toLocaleString()} / ${result.nodeLimit.toLocaleString()}).</strong>
               The search stopped honestly before finding a goal because the timetable search space grows exponentially (valid rooms × days × slots per class). Try <strong>A*</strong>, reduce scenario rooms/classes, or increase the node limit.
             </span>
           </div>`
        : ''}

      <!-- Playback controls -->
      <section class="glass-card stack">
        <div class="row-between">
          <div class="toolbar">
            <button id="tr-reset" class="pill-btn-ghost">Reset</button>
            <button id="tr-prev" class="pill-btn-ghost">&larr; Step Back</button>
            <button id="tr-play" class="pill-btn-dark">Play</button>
            <button id="tr-next" class="pill-btn-ghost">Step Forward &rarr;</button>
          </div>
          <div class="row">
            <label for="tr-speed" style="font-size:12px;color:var(--ink-muted);font-weight:600;">Speed</label>
            <select id="tr-speed" class="select input-sm" style="width:92px;">
              <option value="1000">0.5x</option>
              <option value="550" selected>1x</option>
              <option value="220">2.5x</option>
              <option value="70">8x</option>
            </select>
            <span id="tr-step-label" class="badge badge-neutral mono"></span>
          </div>
        </div>
        <input id="tr-scrubber" type="range" min="0" max="${maxIndex}" value="${currentIndex}" style="width:100%;accent-color:var(--pink-strong);" aria-label="Trace step scrubber" />
      </section>

      <!-- Current step summary card -->
      <section id="tr-current-card" class="glass-card"></section>

      <!-- Trace table + Frontier table -->
      <div class="grid-2" style="align-items:start;">
        <section class="glass-card stack">
          <div class="row-between">
            <span class="card-kicker">Trace Table (window around active step)</span>
            <span id="tr-window-info" class="card-subtitle"></span>
          </div>
          <div class="table-wrap" style="max-height:420px;overflow:auto;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Step</th>
                  <th>Node</th>
                  <th>Action</th>
                  <th>d</th>
                  <th>g</th>
                  <th>h</th>
                  <th>f</th>
                </tr>
              </thead>
              <tbody id="tr-table-body"></tbody>
            </table>
          </div>
        </section>

        <section class="glass-card stack">
          <div class="row-between">
            <span class="card-kicker">Frontier Snapshot (next queued nodes)</span>
            <span id="tr-frontier-info" class="card-subtitle"></span>
          </div>
          <div class="table-wrap" style="max-height:420px;overflow:auto;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Node</th>
                  <th>Action Label</th>
                  <th>g</th>
                  <th>h</th>
                  <th>f</th>
                </tr>
              </thead>
              <tbody id="tr-frontier-body"></tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  `;

  const playBtn = container.querySelector('#tr-play');
  const scrubber = container.querySelector('#tr-scrubber');
  const stepLabel = container.querySelector('#tr-step-label');
  const currentCard = container.querySelector('#tr-current-card');
  const traceBody = container.querySelector('#tr-table-body');
  const windowInfo = container.querySelector('#tr-window-info');
  const frontierBody = container.querySelector('#tr-frontier-body');
  const frontierInfo = container.querySelector('#tr-frontier-info');

  const stopPlayback = () => {
    isPlaying = false;
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    if (playBtn) playBtn.textContent = 'Play';
  };

  const updateStepView = () => {
    const entry = trace[currentIndex];
    if (!entry) return;
    actions.setTraceIndex(currentIndex);

    scrubber.value = String(currentIndex);
    stepLabel.textContent = `Step ${entry.step} / ${trace.length}`;

    currentCard.innerHTML = `
      <div class="row-between" style="margin-bottom:10px;">
        <div>
          <span class="card-kicker">Step ${entry.step} — Node #${entry.nodeId}</span>
          <div style="font-size:15px;font-weight:600;margin-top:4px;">${escapeHtml(entry.actionLabel)}</div>
        </div>
        ${entry.isGoal ? '<span class="badge badge-ok">GOAL STATE REACHED</span>' : `<span class="badge badge-ice">${escapeHtml(entry.stateSummary)}</span>`}
      </div>
      <div class="grid-4">
        <div class="stat-card"><span class="stat-label">Depth</span><span class="stat-value">${entry.depth}</span></div>
        <div class="stat-card"><span class="stat-label">Path Cost g</span><span class="stat-value">${entry.g}</span></div>
        <div class="stat-card"><span class="stat-label">Heuristic h</span><span class="stat-value">${formatNum(entry.h)}</span></div>
        <div class="stat-card"><span class="stat-label">Priority f = g + h</span><span class="stat-value">${formatNum(entry.f)}</span></div>
      </div>
    `;

    // Show a smooth window of up to 40 rows around currentIndex so 5,000-step traces stay crisp.
    const windowSize = 40;
    const half = Math.floor(windowSize / 2);
    const start = Math.max(0, Math.min(currentIndex - half, trace.length - windowSize));
    const end = Math.min(trace.length, start + windowSize);
    windowInfo.textContent = `Showing steps ${start + 1}–${end} of ${trace.length}`;

    traceBody.innerHTML = trace
      .slice(start, end)
      .map((row, offset) => {
        const idx = start + offset;
        const active = idx === currentIndex;
        return `
          <tr class="is-clickable ${active ? 'is-active-row' : ''}" data-jump-step="${idx}">
            <td class="mono">${row.step}</td>
            <td class="mono">#${row.nodeId}</td>
            <td>${escapeHtml(row.actionLabel)}${row.isGoal ? ' <span class="badge badge-ok">GOAL</span>' : ''}</td>
            <td class="mono">${row.depth}</td>
            <td class="mono">${row.g}</td>
            <td class="mono">${formatNum(row.h)}</td>
            <td class="mono">${formatNum(row.f)}</td>
          </tr>
        `;
      })
      .join('');

    traceBody.querySelectorAll('[data-jump-step]').forEach((tr) => {
      tr.addEventListener('click', () => {
        stopPlayback();
        currentIndex = Number(tr.getAttribute('data-jump-step'));
        updateStepView();
      });
    });

    frontierInfo.textContent = `${entry.frontier.length} shown (snapshot cap: 25)`;
    frontierBody.innerHTML = entry.frontier.length
      ? entry.frontier
          .map((item, i) => `
            <tr>
              <td class="mono">${i + 1}</td>
              <td class="mono">#${item.nodeId}</td>
              <td>${escapeHtml(item.label)}</td>
              <td class="mono">${item.g}</td>
              <td class="mono">${formatNum(item.h)}</td>
              <td class="mono">${formatNum(item.f)}</td>
            </tr>
          `)
          .join('')
      : '<tr><td colspan="6" style="text-align:center;color:var(--ink-subtle);padding:16px;">Frontier is empty.</td></tr>';
  };

  const startPlayback = () => {
    if (currentIndex >= maxIndex) currentIndex = 0;
    isPlaying = true;
    playBtn.textContent = 'Pause';
    timerId = setInterval(() => {
      if (currentIndex >= maxIndex) {
        stopPlayback();
        return;
      }
      currentIndex += 1;
      updateStepView();
    }, speedMs);
  };

  container.querySelectorAll('[data-switch-trace]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopPlayback();
      actions.runOrInspectAlgo(btn.getAttribute('data-switch-trace'), 'trace');
    });
  });

  container.querySelector('#tr-play')?.addEventListener('click', () => {
    if (isPlaying) stopPlayback();
    else startPlayback();
  });
  container.querySelector('#tr-prev')?.addEventListener('click', () => {
    stopPlayback();
    currentIndex = Math.max(0, currentIndex - 1);
    updateStepView();
  });
  container.querySelector('#tr-next')?.addEventListener('click', () => {
    stopPlayback();
    currentIndex = Math.min(maxIndex, currentIndex + 1);
    updateStepView();
  });
  container.querySelector('#tr-reset')?.addEventListener('click', () => {
    stopPlayback();
    currentIndex = 0;
    updateStepView();
  });
  scrubber.addEventListener('input', () => {
    stopPlayback();
    currentIndex = Number(scrubber.value);
    updateStepView();
  });
  container.querySelector('#tr-speed')?.addEventListener('change', (e) => {
    speedMs = Number(e.target.value) || 550;
    if (isPlaying) {
      stopPlayback();
      startPlayback();
    }
  });

  updateStepView();
  if (isPlaying) {
    actions.clearAutoPlayFlag();
    startPlayback();
  }

  return () => stopPlayback();
}
