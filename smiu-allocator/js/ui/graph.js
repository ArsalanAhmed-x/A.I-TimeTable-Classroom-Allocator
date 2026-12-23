// Search Graph screen: interactive inline SVG tree layout.
// Shows start, expanded, frontier, goal, and best path in distinct colors; click any node to inspect.

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MAX_RENDERED_NODES = 260;

// Builds a manageable display slice when search graphs contain thousands of nodes.
// Always preserves start (0), bestPathIds, and earliest expanded/frontier nodes.
function selectGraphSlice(graph) {
  if (graph.nodes.length <= MAX_RENDERED_NODES) {
    return { nodes: graph.nodes, edges: graph.edges, truncated: false, total: graph.nodes.length };
  }

  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const keepIds = new Set([0, ...graph.bestPathIds]);

  // First prioritize expanded/goal nodes so the explored backbone is clear.
  for (const node of graph.nodes) {
    if (keepIds.size >= MAX_RENDERED_NODES) break;
    if (node.status === 'expanded' || node.status === 'goal' || node.status === 'start') {
      keepIds.add(node.id);
    }
  }
  // Fill remaining slots with frontier nodes so colors remain informative.
  for (const node of graph.nodes) {
    if (keepIds.size >= MAX_RENDERED_NODES) break;
    keepIds.add(node.id);
  }

  // Ensure parent chains for every kept node are included if available.
  const finalNodes = [...keepIds].map((id) => byId.get(id)).filter(Boolean);
  const finalEdges = graph.edges.filter((e) => keepIds.has(e.from) && keepIds.has(e.to));

  return { nodes: finalNodes, edges: finalEdges, truncated: true, total: graph.nodes.length };
}

// Assigns (x, y) coordinates by depth layer.
function computeTreeLayout(nodes) {
  const byDepth = new Map();
  let maxDepth = 0;

  for (const node of nodes) {
    if (!byDepth.has(node.depth)) byDepth.set(node.depth, []);
    byDepth.get(node.depth).push(node);
    if (node.depth > maxDepth) maxDepth = node.depth;
  }

  let widestLayer = 1;
  for (const layer of byDepth.values()) {
    layer.sort((a, b) => a.id - b.id);
    if (layer.length > widestLayer) widestLayer = layer.length;
  }

  const xSpacing = 44;
  const ySpacing = 92;
  const padX = 56;
  const padY = 50;

  const width = Math.max(760, widestLayer * xSpacing + padX * 2);
  const height = Math.max(420, (maxDepth + 1) * ySpacing + padY);
  const positions = new Map();

  for (const [depth, layer] of byDepth.entries()) {
    const rowWidth = (layer.length - 1) * xSpacing;
    const startX = width / 2 - rowWidth / 2;
    const y = padY + depth * ySpacing;

    layer.forEach((node, idx) => {
      positions.set(node.id, { x: startX + idx * xSpacing, y });
    });
  }

  return { width, height, positions };
}

function getNodeColor(node, bestSet) {
  if (node.status === 'goal') return '#0d9488';
  if (node.status === 'start' || node.id === 0) return '#7b61ff';
  if (bestSet.has(node.id)) return '#ff4599';
  if (node.status === 'expanded') return '#38bdf8';
  return '#a5b4fc';
}

export function renderGraphScreen(container, state, actions) {
  const result = state.activeResult;

  if (!result) {
    container.innerHTML = `
      <div class="page-shell">
        <div class="page-header">
          <div class="page-title-group">
            <h1>Search Graph</h1>
            <p>Run BFS, DFS, or A* to visualize explored nodes, frontier nodes, and the best path.</p>
          </div>
        </div>
        <div class="glass-card empty-state">
          <p>No search graph yet. Pick an algorithm to run:</p>
          <div class="algo-switch">
            <button data-run-graph="bfs">Run BFS</button>
            <button data-run-graph="dfs">Run DFS</button>
            <button data-run-graph="astar" class="is-active">Run A*</button>
          </div>
        </div>
      </div>
    `;
    container.querySelectorAll('[data-run-graph]').forEach((btn) => {
      btn.addEventListener('click', () => actions.runOrInspectAlgo(btn.getAttribute('data-run-graph'), 'graph'));
    });
    return;
  }

  const slice = selectGraphSlice(result.graph);
  const layout = computeTreeLayout(slice.nodes);
  const bestSet = new Set(result.graph.bestPathIds || []);
  const bestEdgeKeys = new Set();
  for (let i = 0; i < (result.graph.bestPathIds?.length || 0) - 1; i += 1) {
    bestEdgeKeys.add(`${result.graph.bestPathIds[i]}->${result.graph.bestPathIds[i + 1]}`);
  }

  const defaultNodeId = result.graph.bestPathIds?.length
    ? result.graph.bestPathIds[result.graph.bestPathIds.length - 1]
    : 0;
  let selectedId = state.selectedGraphNodeId ?? defaultNodeId;
  const nodeMap = new Map(result.graph.nodes.map((n) => [n.id, n]));
  if (!nodeMap.has(selectedId)) selectedId = defaultNodeId;

  let zoom = 1;

  const renderInspector = (nodeId) => {
    const inspector = container.querySelector('#graph-inspector');
    const node = nodeMap.get(nodeId);
    if (!inspector || !node) return;

    const statusBadgeClass =
      node.status === 'goal' ? 'badge-ok'
        : node.status === 'start' ? 'badge-violet'
          : bestSet.has(node.id) ? 'badge-pink'
            : node.status === 'expanded' ? 'badge-ice'
              : 'badge-neutral';

    inspector.innerHTML = `
      <div class="row-between">
        <span class="card-kicker">Node #${node.id}</span>
        <span class="badge ${statusBadgeClass}">${bestSet.has(node.id) && node.status !== 'goal' && node.status !== 'start' ? 'best path' : escapeHtml(node.status)}</span>
      </div>
      <div class="field-grid" style="grid-template-columns:repeat(3,1fr);">
        <div><div class="stat-label">g</div><div class="mono" style="font-size:16px;font-weight:600;">${node.g}</div></div>
        <div><div class="stat-label">h</div><div class="mono" style="font-size:16px;font-weight:600;">${Number.isFinite(node.h) ? node.h : '∞'}</div></div>
        <div><div class="stat-label">f</div><div class="mono" style="font-size:16px;font-weight:600;">${Number.isFinite(node.f) ? node.f : '∞'}</div></div>
      </div>
      <div style="font-size:12.5px;line-height:1.5;color:var(--ink-muted);">
        <div><strong>Depth:</strong> ${node.depth}</div>
        <div><strong>Parent:</strong> ${node.parentId === null ? 'None (root)' : `#${node.parentId}`}</div>
        <div><strong>Action:</strong> ${escapeHtml(node.actionLabel)}</div>
        <div><strong>Summary:</strong> ${escapeHtml(node.stateSummary)}</div>
      </div>
      <div class="card-kicker" style="margin-top:4px;">Placed Classes (${node.assignments.length})</div>
      ${node.assignments.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Class</th><th>Room</th><th>Slot</th><th>Cost</th></tr></thead><tbody>
            ${node.assignments.map((a) => `<tr><td><strong>${escapeHtml(a.code)}</strong></td><td class="mono">${escapeHtml(a.roomId)}</td><td>${escapeHtml(a.day)} ${escapeHtml(a.slot)}</td><td class="mono">${a.stepCost}</td></tr>`).join('')}
           </tbody></table></div>`
        : '<p class="card-subtitle">No classes placed yet (initial state s₀).</p>'}
    `;
  };

  const renderSvg = () => {
    const svgWrap = container.querySelector('#graph-svg-wrap');
    if (!svgWrap) return;

    const edgesMarkup = slice.edges
      .map((edge) => {
        const from = layout.positions.get(edge.from);
        const to = layout.positions.get(edge.to);
        if (!from || !to) return '';
        const isBest = bestEdgeKeys.has(`${edge.from}->${edge.to}`);
        return `<line x1="${from.x.toFixed(1)}" y1="${from.y.toFixed(1)}" x2="${to.x.toFixed(1)}" y2="${to.y.toFixed(1)}" stroke="${isBest ? '#ff4599' : 'rgba(108,114,140,0.32)'}" stroke-width="${isBest ? 3 : 1.2}" />`;
      })
      .join('');

    const nodesMarkup = slice.nodes
      .map((node) => {
        const pos = layout.positions.get(node.id);
        if (!pos) return '';
        const fill = getNodeColor(node, bestSet);
        const isSelected = node.id === selectedId;
        const r = node.status === 'goal' || node.status === 'start' ? 11 : bestSet.has(node.id) ? 9.5 : 7.5;
        return `
          <g class="graph-svg-node" data-node-id="${node.id}">
            ${isSelected ? `<circle cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="${r + 5}" fill="none" stroke="#151722" stroke-width="2" />` : ''}
            <circle cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="${r}" fill="${fill}" stroke="#ffffff" stroke-width="2">
              <title>Node #${node.id}: ${escapeHtml(node.actionLabel)} | g=${node.g} h=${Number.isFinite(node.h) ? node.h : '∞'} f=${Number.isFinite(node.f) ? node.f : '∞'}</title>
            </circle>
            ${node.id === 0 || node.status === 'goal' || bestSet.has(node.id)
              ? `<text x="${pos.x.toFixed(1)}" y="${(pos.y + r + 12).toFixed(1)}" text-anchor="middle" font-size="10" fill="#151722" font-weight="600">${node.id === 0 ? 's₀' : node.status === 'goal' ? 'GOAL' : '#' + node.id}</text>`
              : ''}
          </g>
        `;
      })
      .join('');

    svgWrap.innerHTML = `
      <svg width="${Math.round(layout.width * zoom)}" height="${Math.round(layout.height * zoom)}" viewBox="0 0 ${layout.width} ${layout.height}" role="img" aria-label="Search tree graph">
        ${edgesMarkup}
        ${nodesMarkup}
      </svg>
    `;

    svgWrap.querySelectorAll('[data-node-id]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedId = Number(el.getAttribute('data-node-id'));
        actions.setSelectedGraphNode(selectedId);
        renderSvg();
        renderInspector(selectedId);
      });
    });
  };

  container.innerHTML = `
    <div class="page-shell">
      <div class="page-header">
        <div class="page-title-group">
          <h1>Search Graph</h1>
          <p>Click any node to inspect its partial timetable and <code>(g, h, f)</code> costs.</p>
        </div>
        <div class="toolbar">
          <div class="algo-switch" aria-label="Switch or run algorithm">
            <button data-switch-graph="bfs" class="${state.activeResultAlgo === 'bfs' ? 'is-active' : ''}">BFS</button>
            <button data-switch-graph="dfs" class="${state.activeResultAlgo === 'dfs' ? 'is-active' : ''}">DFS</button>
            <button data-switch-graph="astar" class="${state.activeResultAlgo === 'astar' ? 'is-active' : ''}">A*</button>
          </div>
          <button id="zoom-out-btn" class="pill-btn-ghost">-</button>
          <span id="zoom-label" class="badge badge-neutral">100%</span>
          <button id="zoom-in-btn" class="pill-btn-ghost">+</button>
          <button id="zoom-reset-btn" class="pill-btn-ghost">Reset</button>
        </div>
      </div>

      ${result.limitReached
        ? `<div class="banner banner-warn"><span><strong>Node limit reached (${result.nodesExpanded.toLocaleString()} / ${result.nodeLimit.toLocaleString()}).</strong> Showing partial tree explored before halting.</span></div>`
        : ''}
      ${slice.truncated
        ? `<div class="banner banner-info"><span>Showing <strong>${slice.nodes.length}</strong> of <strong>${slice.total.toLocaleString()}</strong> total graph nodes (start, best path, and early explored/frontier layers kept visible for smooth rendering).</span></div>`
        : ''}

      <div class="glass-card graph-legend" style="padding:12px 16px;">
        <span><i class="legend-dot" style="background:var(--node-start);"></i>Start</span>
        <span><i class="legend-dot" style="background:var(--node-expanded);"></i>Expanded</span>
        <span><i class="legend-dot" style="background:var(--node-frontier);"></i>Frontier</span>
        <span><i class="legend-dot" style="background:var(--node-goal);"></i>Goal</span>
        <span><i class="legend-dot" style="background:var(--node-best);"></i>Best Path</span>
      </div>

      <div class="graph-layout">
        <div class="graph-viewport">
          <div id="graph-svg-wrap" style="padding:10px;display:inline-block;min-width:100%;"></div>
        </div>
        <aside id="graph-inspector" class="glass-card stack"></aside>
      </div>
    </div>
  `;

  renderSvg();
  renderInspector(selectedId);

  container.querySelectorAll('[data-switch-graph]').forEach((btn) => {
    btn.addEventListener('click', () => actions.runOrInspectAlgo(btn.getAttribute('data-switch-graph'), 'graph'));
  });
  const updateZoomLabel = () => {
    const label = container.querySelector('#zoom-label');
    if (label) label.textContent = `${Math.round(zoom * 100)}%`;
  };
  container.querySelector('#zoom-in-btn')?.addEventListener('click', () => {
    zoom = Math.min(2.4, zoom + 0.2);
    updateZoomLabel();
    renderSvg();
  });
  container.querySelector('#zoom-out-btn')?.addEventListener('click', () => {
    zoom = Math.max(0.4, zoom - 0.2);
    updateZoomLabel();
    renderSvg();
  });
  container.querySelector('#zoom-reset-btn')?.addEventListener('click', () => {
    zoom = 1;
    updateZoomLabel();
    renderSvg();
  });
}
