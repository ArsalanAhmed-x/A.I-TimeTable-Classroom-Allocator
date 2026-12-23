// Main app controller: centralized state store, localStorage sync, routing, and screen wiring.
// Every state update reads the latest saved settings first so CSV import or edits never lose settings.

import {
  DEFAULT_WEIGHTS,
  DEFAULT_NODE_LIMIT,
  MAX_SCENARIO_ROOMS,
  DEMO_ROOM_IDS,
  SAMPLE_CLASSES,
  SCENARIOS,
  resolveScenarioRooms,
  cloneScenarioSchedule,
} from '../data/sampleData.js';
import { runBFS } from './engine/bfs.js';
import { runDFS } from './engine/dfs.js';
import { runAStar } from './engine/astar.js';
import { normalizeWeights } from './engine/state.js';

import { renderOverviewScreen } from './ui/heroOrb.js';
import { renderFormulateScreen } from './ui/formulatePanel.js';
import { renderFormalModelScreen } from './ui/formalModelPanel.js';
import { renderGraphScreen } from './ui/graph.js';
import { renderTraceScreen } from './ui/tracePanel.js';
import { renderTimetableScreen } from './ui/timetableGrid.js';
import { renderCompareScreen } from './ui/comparePanel.js';
import { renderRoomFinderScreen } from './ui/roomFinder.js';

const STORAGE_KEY = 'smiu_allocator_settings_v1';
const VALID_SCREENS = ['overview', 'formulate', 'model', 'graph', 'trace', 'timetable', 'compare', 'finder'];

const ALGO_RUNNERS = {
  bfs: runBFS,
  dfs: runDFS,
  astar: runAStar,
};

// Creates clean default persisted settings.
function createDefaultSettings() {
  const schedule = cloneScenarioSchedule('demo');
  return {
    scenarioId: 'demo',
    days: schedule.days,
    slots: schedule.slots,
    roomIds: [...DEMO_ROOM_IDS],
    classes: SAMPLE_CLASSES.map((c) => ({ ...c })),
    weights: { ...DEFAULT_WEIGHTS },
    nodeLimit: DEFAULT_NODE_LIMIT,
    algorithm: 'astar',
  };
}

// Safely reads the latest saved settings from localStorage (merged with defaults).
function readSavedSettings() {
  const defaults = createDefaultSettings();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;

    return {
      scenarioId: parsed.scenarioId && SCENARIOS[parsed.scenarioId] ? parsed.scenarioId : defaults.scenarioId,
      days: Array.isArray(parsed.days) && parsed.days.length > 0 ? parsed.days : defaults.days,
      slots: Array.isArray(parsed.slots) && parsed.slots.length > 0 ? parsed.slots : defaults.slots,
      roomIds: Array.isArray(parsed.roomIds) && parsed.roomIds.length > 0
        ? parsed.roomIds.slice(0, MAX_SCENARIO_ROOMS)
        : defaults.roomIds,
      classes: Array.isArray(parsed.classes) && parsed.classes.length > 0 ? parsed.classes : defaults.classes,
      weights: normalizeWeights(parsed.weights || defaults.weights),
      nodeLimit: Number.isFinite(Number(parsed.nodeLimit)) && Number(parsed.nodeLimit) > 0
        ? Number(parsed.nodeLimit)
        : defaults.nodeLimit,
      algorithm: ALGO_RUNNERS[parsed.algorithm] ? parsed.algorithm : defaults.algorithm,
    };
  } catch {
    return defaults;
  }
}

function writeSavedSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota/privacy errors gracefully.
  }
}

// Central runtime state (search traces stay in memory; editable settings persist in localStorage).
const appState = {
  ...readSavedSettings(),
  activeScreen: 'overview',
  resultsByAlgo: {},
  activeResult: null,
  activeResultAlgo: 'astar',
  activeTimetableSource: null,
  traceIndex: 0,
  autoPlayTrace: false,
  selectedGraphNodeId: null,
  finderInitialQuery: '',
};

let cleanupActiveScreen = null;
let toastTimer = null;

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2800);
}

// Always reads the latest saved settings from localStorage, applies patch, saves, and syncs memory.
function mutateSettings(mutator) {
  const latest = readSavedSettings();
  const next = mutator(structuredClone(latest));
  next.weights = normalizeWeights(next.weights);
  writeSavedSettings(next);

  appState.scenarioId = next.scenarioId;
  appState.days = next.days;
  appState.slots = next.slots;
  appState.roomIds = next.roomIds;
  appState.classes = next.classes;
  appState.weights = next.weights;
  appState.nodeLimit = next.nodeLimit;
  appState.algorithm = next.algorithm;
}

function buildCurrentProblem() {
  const latest = readSavedSettings();
  return {
    classes: latest.classes,
    rooms: resolveScenarioRooms(latest.roomIds),
    days: latest.days,
    slots: latest.slots,
    weights: normalizeWeights(latest.weights),
    nodeLimit: latest.nodeLimit,
    algorithm: latest.algorithm,
  };
}

function executeSingleSearch(algoKey) {
  const problem = buildCurrentProblem();
  const runner = ALGO_RUNNERS[algoKey] || runAStar;
  const result = runner(
    {
      classes: problem.classes,
      rooms: problem.rooms,
      days: problem.days,
      slots: problem.slots,
      weights: problem.weights,
    },
    { nodeLimit: problem.nodeLimit }
  );

  appState.resultsByAlgo[algoKey] = result;
  appState.activeResult = result;
  appState.activeResultAlgo = algoKey;
  appState.traceIndex = 0;
  appState.selectedGraphNodeId = result.graph.bestPathIds?.length
    ? result.graph.bestPathIds[result.graph.bestPathIds.length - 1]
    : 0;

  if (result.found) {
    appState.activeTimetableSource = {
      algorithm: algoKey,
      totalCost: result.totalCost,
      finalState: result.finalState,
    };
  }

  return result;
}

function renderActiveScreen() {
  if (typeof cleanupActiveScreen === 'function') {
    cleanupActiveScreen();
    cleanupActiveScreen = null;
  }

  const root = document.getElementById('screen-root');
  if (!root) return;

  // Lock desktop window height with zero overflow on Overview; allow normal vertical scroll on inner screens.
  document.body.classList.toggle('is-overview', appState.activeScreen === 'overview');

  // Update active nav highlight.
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    const isNav = btn.classList.contains('nav-link');
    if (isNav) {
      btn.classList.toggle('is-active', btn.getAttribute('data-nav') === appState.activeScreen);
    }
  });

  // Always hydrate latest persisted settings before rendering.
  const latest = readSavedSettings();
  Object.assign(appState, latest);

  const screen = appState.activeScreen;
  if (screen === 'overview') {
    cleanupActiveScreen = renderOverviewScreen(root, appState, actions) || null;
  } else if (screen === 'formulate') {
    cleanupActiveScreen = renderFormulateScreen(root, appState, actions) || null;
  } else if (screen === 'model') {
    cleanupActiveScreen = renderFormalModelScreen(root, appState, actions) || null;
  } else if (screen === 'graph') {
    cleanupActiveScreen = renderGraphScreen(root, appState, actions) || null;
  } else if (screen === 'trace') {
    cleanupActiveScreen = renderTraceScreen(root, appState, actions) || null;
  } else if (screen === 'timetable') {
    cleanupActiveScreen = renderTimetableScreen(root, appState, actions) || null;
  } else if (screen === 'compare') {
    cleanupActiveScreen = renderCompareScreen(root, appState, actions) || null;
  } else if (screen === 'finder') {
    cleanupActiveScreen = renderRoomFinderScreen(root, appState, actions) || null;
  }
}

function closeMobileDrawer() {
  const drawer = document.getElementById('mobile-drawer');
  const menuBtn = document.getElementById('mobile-menu-btn');
  if (drawer) drawer.hidden = true;
  if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
}

const actions = {
  navigate(screen) {
    const next = VALID_SCREENS.includes(screen) ? screen : 'overview';
    appState.activeScreen = next;
    closeMobileDrawer();
    if (location.hash !== `#${next}`) {
      history.replaceState(null, '', `#${next}`);
    }
    renderActiveScreen();
  },

  runSearch(algoOverride = null, opts = {}) {
    const algo = algoOverride && ALGO_RUNNERS[algoOverride] ? algoOverride : readSavedSettings().algorithm;
    const problem = buildCurrentProblem();
    if (problem.rooms.length === 0) {
      showToast('Select at least 1 scenario room first.');
      actions.navigate('formulate');
      return;
    }
    if (problem.classes.length === 0 || problem.days.length === 0 || problem.slots.length === 0) {
      showToast('Add at least 1 class, day, and slot before searching.');
      actions.navigate('formulate');
      return;
    }

    const res = executeSingleSearch(algo);
    const label = algo.toUpperCase().replace('ASTAR', 'A*');

    if (res.found) {
      showToast(`${label} found a clash-free timetable (cost ${res.totalCost}, ${res.nodesExpanded} nodes).`);
    } else if (res.limitReached) {
      showToast(`${label} hit the node limit (${res.nodesExpanded}/${res.nodeLimit}).`);
    } else {
      showToast(`${label} found no valid timetable with current constraints.`);
    }

    if (opts.autoPlay) {
      appState.autoPlayTrace = true;
    }
    actions.navigate(opts.navigateTo || 'trace');
  },

  runCompareAll() {
    const problem = buildCurrentProblem();
    if (problem.rooms.length === 0 || problem.classes.length === 0 || problem.days.length === 0 || problem.slots.length === 0) {
      showToast('Check your scenario rooms, classes, days, and slots first.');
      return;
    }
    executeSingleSearch('bfs');
    executeSingleSearch('dfs');
    executeSingleSearch('astar');
    showToast('Compared BFS, DFS, and A* on the current scenario.');
    actions.navigate('compare');
  },

  runSingleAlgo(algoKey, navigateTo = null) {
    if (!ALGO_RUNNERS[algoKey]) return;
    actions.runSearch(algoKey, { navigateTo: navigateTo || appState.activeScreen });
  },

  runOrInspectAlgo(algoKey, targetScreen) {
    if (!ALGO_RUNNERS[algoKey]) return;
    if (appState.resultsByAlgo[algoKey]) {
      actions.inspectAlgoResult(algoKey, targetScreen);
    } else {
      actions.runSearch(algoKey, { navigateTo: targetScreen });
    }
  },

  inspectAlgoResult(algoKey, targetScreen) {
    if (!appState.resultsByAlgo[algoKey]) return;
    appState.activeResult = appState.resultsByAlgo[algoKey];
    appState.activeResultAlgo = algoKey;
    appState.traceIndex = 0;
    appState.selectedGraphNodeId = appState.activeResult.graph.bestPathIds?.length
      ? appState.activeResult.graph.bestPathIds[appState.activeResult.graph.bestPathIds.length - 1]
      : 0;
    actions.navigate(targetScreen);
  },

  openTraceAutoPlay() {
    appState.autoPlayTrace = true;
    actions.navigate('trace');
  },

  clearAutoPlayFlag() {
    appState.autoPlayTrace = false;
  },

  setTraceIndex(index) {
    appState.traceIndex = index;
  },

  setSelectedGraphNode(id) {
    appState.selectedGraphNodeId = id;
  },

  openRoomFinderWithQuery(query) {
    appState.finderInitialQuery = query;
    actions.navigate('finder');
  },

  // Formulate mutations (always preserve unrelated saved settings!)
  updateSettings(patch) {
    mutateSettings((s) => ({ ...s, ...patch }));
    showToast('Settings saved.');
  },

  updateWeight(key, value) {
    mutateSettings((s) => {
      s.weights[key] = Math.max(0, Number(value) || 0);
      return s;
    });
    showToast('Weight updated.');
  },

  switchScenario(scenarioId) {
    const scenario = SCENARIOS[scenarioId];
    if (!scenario) return;
    const schedule = cloneScenarioSchedule(scenarioId);
    mutateSettings((s) => {
      s.scenarioId = scenarioId;
      s.days = schedule.days;
      s.slots = schedule.slots;
      s.roomIds = [...scenario.defaultRoomIds];
      return s;
    });
    showToast(`Switched to ${scenario.label} scenario (weights & classes kept).`);
    renderActiveScreen();
  },

  toggleScenarioRoom(roomId) {
    mutateSettings((s) => {
      const idx = s.roomIds.indexOf(roomId);
      if (idx >= 0) {
        s.roomIds.splice(idx, 1);
      } else {
        if (s.roomIds.length >= MAX_SCENARIO_ROOMS) {
          showToast(`Maximum ${MAX_SCENARIO_ROOMS} scenario rooms allowed.`);
          return s;
        }
        s.roomIds.push(roomId);
      }
      return s;
    });
    renderActiveScreen();
  },

  addDay(day) {
    mutateSettings((s) => {
      if (!s.days.includes(day)) s.days.push(day);
      return s;
    });
    renderActiveScreen();
  },

  removeDay(index) {
    mutateSettings((s) => {
      if (s.days.length <= 1) {
        showToast('Keep at least 1 day.');
        return s;
      }
      s.days.splice(index, 1);
      return s;
    });
    renderActiveScreen();
  },

  addSlot() {
    mutateSettings((s) => {
      s.slots.push({ time: '12:00', awkward: false });
      return s;
    });
    renderActiveScreen();
  },

  updateSlot(index, patch) {
    mutateSettings((s) => {
      if (s.slots[index]) {
        s.slots[index] = { ...s.slots[index], ...patch };
      }
      return s;
    });
  },

  removeSlot(index) {
    mutateSettings((s) => {
      if (s.slots.length <= 1) {
        showToast('Keep at least 1 slot.');
        return s;
      }
      s.slots.splice(index, 1);
      return s;
    });
    renderActiveScreen();
  },

  addClass() {
    mutateSettings((s) => {
      s.classes.push({
        code: `NEW-${s.classes.length + 1}`,
        teacher: 'Prof. A. Khan',
        section: 'BSCS-3A',
        students: 32,
        type: 'lecture',
      });
      return s;
    });
    renderActiveScreen();
  },

  updateClass(index, field, value) {
    mutateSettings((s) => {
      if (s.classes[index]) {
        s.classes[index][field] = value;
      }
      return s;
    });
  },

  removeClass(index) {
    mutateSettings((s) => {
      if (s.classes.length <= 1) {
        showToast('Keep at least 1 class.');
        return s;
      }
      s.classes.splice(index, 1);
      return s;
    });
    renderActiveScreen();
  },

  // CSV import updates ONLY classes; every other saved setting remains untouched.
  importClassesOnly(newClasses) {
    mutateSettings((s) => {
      s.classes = newClasses;
      return s;
    });
    showToast(`Imported ${newClasses.length} classes. All weights, days, slots & rooms preserved.`);
    renderActiveScreen();
  },

  resetDefaults() {
    const defaults = createDefaultSettings();
    writeSavedSettings(defaults);
    Object.assign(appState, defaults);
    appState.resultsByAlgo = {};
    appState.activeResult = null;
    appState.activeTimetableSource = null;
    showToast('Reset to Demo defaults.');
    renderActiveScreen();
  },
};

// Wire top navigation and global controls.
function bindGlobalControls() {
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.navigate(btn.getAttribute('data-nav'));
    });
  });

  document.getElementById('global-run-btn')?.addEventListener('click', () => {
    actions.runSearch(null, { navigateTo: 'trace' });
  });

  document.getElementById('mobile-menu-btn')?.addEventListener('click', () => {
    const drawer = document.getElementById('mobile-drawer');
    const menuBtn = document.getElementById('mobile-menu-btn');
    if (!drawer) return;
    const willOpen = drawer.hidden;
    drawer.hidden = !willOpen;
    menuBtn?.setAttribute('aria-expanded', String(willOpen));
  });

  window.addEventListener('hashchange', () => {
    const hash = location.hash.replace('#', '');
    if (VALID_SCREENS.includes(hash) && hash !== appState.activeScreen) {
      appState.activeScreen = hash;
      renderActiveScreen();
    }
  });
}

// Initial boot.
const initialHash = location.hash.replace('#', '');
if (VALID_SCREENS.includes(initialHash)) {
  appState.activeScreen = initialHash;
}
bindGlobalControls();
renderActiveScreen();
