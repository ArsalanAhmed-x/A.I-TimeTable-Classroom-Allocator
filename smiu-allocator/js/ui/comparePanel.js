// Compare screen: runs BFS, DFS, and A* on the exact same scenario settings
// and presents side-by-side metrics plus inline SVG horizontal comparison bars.

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const ALGO_META = [
  { key: 'bfs', label: 'BFS', desc: 'FIFO Queue (shallowest first)', color: '#38bdf8' },
  { key: 'dfs', label: 'DFS', desc: 'LIFO Stack (backtracking)', color: '#7b61ff' },
  { key: 'astar', label: 'A*', desc: 'Priority Queue (f = g + h)', color: '#ff4599' },
];

function buildBarChartSvg(rows, valueGetter, unitSuffix = '') {
  const maxVal = Math.max(1, ...rows.map((r) => valueGetter(r) || 0));
  const width = 360;
  const barHeight = 20;
  const gap = 22;
  const height = rows.length * (barHeight + gap) + 8;

  const bars = rows
    .map((row, idx) => {
      const val = valueGetter(row);
      const safeVal = Number.isFinite(val) ? val : 0;
      const barW = safeVal > 0 ? Math.max(8, (safeVal / maxVal) * 230) : 0;
      const y = idx * (barHeight + gap) + 8;
      const textVal = val === null || val === undefined ? 'N/A' : `${safeVal.toLocaleString()}${unitSuffix}`;

      return `
        <text x="0" y="${y + 14}" font-size="12" font-weight="600" fill="#151722">${escapeHtml(row.label)}</text>
        <rect x="48" y="${y}" width="230" height="${barHeight}" rx="10" fill="rgba(108,114,140,0.12)" />
        <rect x="48" y="${y}" width="${barW.toFixed(1)}" height="${barHeight}" rx="10" fill="${row.color}" />
        <text x="286" y="${y + 14}" font-size="12" font-family="ui-monospace, monospace" fill="#151722">${escapeHtml(textVal)}</text>
      `;
    })
    .join('');

  return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img">${bars}</svg>`;
}

export function renderCompareScreen(container, state, actions) {
  const results = state.resultsByAlgo || {};
  const hasAny = ALGO_META.some((m) => Boolean(results[m.key]));

  const rows = ALGO_META.map((meta) => ({
    ...meta,
    result: results[meta.key] || null,
  }));

  let takeaway = 'Click "Run All 3 Algorithms" to benchmark BFS, DFS, and A* on your exact current scenario.';
  if (results.bfs && results.dfs && results.astar) {
    const parts = [];
    if (results.astar.found && results.dfs.found) {
      const diff = results.dfs.totalCost - results.astar.totalCost;
      if (diff > 0) {
        parts.push(`A* found an optimal cost of ${results.astar.totalCost}, beating DFS (${results.dfs.totalCost}) by ${diff} cost points.`);
      } else {
        parts.push(`A* achieved optimal cost ${results.astar.totalCost} (matching DFS ${results.dfs.totalCost} on this instance).`);
      }
    }
    if (results.bfs.limitReached) {
      parts.push(`BFS hit the ${results.bfs.nodeLimit.toLocaleString()}-node limit (frontier peaked at ${results.bfs.maxFrontierSize.toLocaleString()}) because breadth-first expansion grows exponentially.`);
    }
    if (results.astar.limitReached) {
      parts.push(`A* also hit the ${results.astar.nodeLimit.toLocaleString()}-node limit on this large scenario.`);
    }
    takeaway = parts.join(' ') || 'Comparison complete.';
  }

  container.innerHTML = `
    <div class="page-shell">
      <div class="page-header">
        <div class="page-title-group">
          <h1>Compare Algorithms</h1>
          <p>Run BFS, DFS, and A* separately or all together using your current rooms, classes, weights, and node limit (${state.nodeLimit.toLocaleString()}).</p>
        </div>
        ${hasAny ? '<button id="cmp-run-all" class="pill-btn-dark">Run All 3 Algorithms</button>' : ''}
      </div>

      <div class="banner banner-info"><span>${escapeHtml(takeaway)}</span></div>

      ${!hasAny
        ? `<div class="glass-card empty-state">
             <p>No comparison results yet. Run them all together or test one algorithm at a time:</p>
             <div class="toolbar">
               <button class="pill-btn-ghost" data-run-one="bfs">Run BFS</button>
               <button class="pill-btn-ghost" data-run-one="dfs">Run DFS</button>
               <button class="pill-btn-ghost" data-run-one="astar">Run A*</button>
               <button id="cmp-run-empty" class="pill-btn-dark">Run All 3 Algorithms</button>
             </div>
           </div>`
        : `
          <!-- Side-by-side cards -->
          <div class="grid-3">
            ${rows.map((row) => {
              const r = row.result;
              if (!r) {
                return `
                  <section class="glass-card stack">
                    <div class="row-between">
                      <div>
                        <strong style="font-size:18px;">${row.label}</strong>
                        <div class="card-subtitle">${escapeHtml(row.desc)}</div>
                      </div>
                      <span class="badge badge-neutral">Not run</span>
                    </div>
                    <button class="pill-btn-dark" data-run-one="${row.key}" style="align-self:flex-start;">Run ${row.label}</button>
                  </section>`;
              }
              const statusBadge = r.found
                ? '<span class="badge badge-ok">Goal Found</span>'
                : r.limitReached
                  ? '<span class="badge badge-warn">Limit Reached</span>'
                  : '<span class="badge badge-err">No Solution</span>';

              return `
                <section class="glass-card stack">
                  <div class="row-between">
                    <div>
                      <strong style="font-size:18px;">${row.label}</strong>
                      <div class="card-subtitle">${escapeHtml(row.desc)}</div>
                    </div>
                    ${statusBadge}
                  </div>
                  <div class="field-grid" style="grid-template-columns:repeat(2,1fr);">
                    <div><div class="stat-label">Total Cost</div><div class="stat-value" style="font-size:24px;">${r.found ? r.totalCost : '—'}</div></div>
                    <div><div class="stat-label">Expanded</div><div class="stat-value" style="font-size:24px;">${r.nodesExpanded.toLocaleString()}</div></div>
                    <div><div class="stat-label">Max Frontier</div><div class="mono" style="font-weight:600;">${r.maxFrontierSize.toLocaleString()}</div></div>
                    <div><div class="stat-label">Runtime</div><div class="mono" style="font-weight:600;">${r.durationMs} ms</div></div>
                  </div>
                  <div class="toolbar">
                    <button class="pill-btn-ghost" data-run-one="${row.key}" style="padding:5px 11px;font-size:12px;">Re-run</button>
                    <button class="pill-btn-ghost" data-inspect="${row.key}" data-target="graph" style="padding:5px 11px;font-size:12px;">Graph</button>
                    <button class="pill-btn-ghost" data-inspect="${row.key}" data-target="trace" style="padding:5px 11px;font-size:12px;">Trace</button>
                    ${r.found ? `<button class="pill-btn-ghost" data-inspect="${row.key}" data-target="timetable" style="padding:5px 11px;font-size:12px;">Timetable</button>` : ''}
                  </div>
                </section>
              `;
            }).join('')}
          </div>

          <!-- Comparison bar charts -->
          <div class="grid-3">
            <section class="glass-card stack">
              <span class="card-kicker">Nodes Expanded</span>
              ${buildBarChartSvg(rows, (row) => row.result?.nodesExpanded ?? 0)}
            </section>
            <section class="glass-card stack">
              <span class="card-kicker">Max Frontier Size</span>
              ${buildBarChartSvg(rows, (row) => row.result?.maxFrontierSize ?? 0)}
            </section>
            <section class="glass-card stack">
              <span class="card-kicker">Total Cost (lower is better)</span>
              ${buildBarChartSvg(rows, (row) => (row.result?.found ? row.result.totalCost : null))}
            </section>
          </div>

          <!-- Detailed comparison table -->
          <section class="glass-card stack">
            <span class="card-kicker">Comparison Summary Table</span>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Algorithm</th>
                    <th>Status</th>
                    <th>Total Cost</th>
                    <th>Nodes Expanded</th>
                    <th>Max Frontier</th>
                    <th>Duration (ms)</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows.map((row) => {
                    const r = row.result;
                    if (!r) return `<tr><td><strong>${row.label}</strong></td><td colspan="5">—</td></tr>`;
                    return `
                      <tr>
                        <td><strong>${row.label}</strong></td>
                        <td>${r.found ? 'Goal Found' : r.limitReached ? 'Limit Reached' : 'No Solution'}</td>
                        <td class="mono">${r.found ? r.totalCost : '—'}</td>
                        <td class="mono">${r.nodesExpanded.toLocaleString()} / ${r.nodeLimit.toLocaleString()}</td>
                        <td class="mono">${r.maxFrontierSize.toLocaleString()}</td>
                        <td class="mono">${r.durationMs}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </section>
        `}
    </div>
  `;

  container.querySelector('#cmp-run-all')?.addEventListener('click', () => actions.runCompareAll());
  container.querySelector('#cmp-run-empty')?.addEventListener('click', () => actions.runCompareAll());
  container.querySelectorAll('[data-run-one]').forEach((btn) => {
    btn.addEventListener('click', () => actions.runSingleAlgo(btn.getAttribute('data-run-one'), 'compare'));
  });

  container.querySelectorAll('[data-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const algo = btn.getAttribute('data-inspect');
      const target = btn.getAttribute('data-target');
      actions.inspectAlgoResult(algo, target);
    });
  });
}
