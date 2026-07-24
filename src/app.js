"use strict";

import { createLife, CONWAY } from './life.js';
import * as patterns from './patterns.js';
import { createCamera } from './camera.js';
import { createRender } from './render.js';
import { createInput } from './input.js';

const SWATCHES = ['#007aff', '#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#af52de', '#ff2d55', '#ffffff', '#1c1c1e'];
const BASE_SCALE = 18; // must match camera.js's internal base scale, for the zoom % HUD readout
const RANDOM_DENSITY = 0.28;
const UNDO_CAP = 50;

const state = {
  running: false,
  speed: 8,
  theme: 'light',
  style: 'square',
  trails: false,
  cellColor: null,
  showGrid: true,
  showHud: true,
  sidebarOpen: false,
  menuOpen: false,
  menuLocked: false,
  sidebarTab: 'game',
  rleError: '',
};

// Tool/pattern live in input now; these two track only what the <select>
// should show and what "custom" resolves to — pure UI-sync bookkeeping.
let selectedShapeKey = 'none';
let customPattern = null;

let size = null; // { w, h, dpr }
let lastStep = 0;
let raf = null;
let _menuCloseTimer = null;

const life = createLife(CONWAY);
const camera = createCamera();

const canvasEl = document.getElementById('gol-canvas');
const render = createRender(canvasEl);

// --- undo ring: bounded, undo-only, no redo ---
const history = [];
function checkpoint() {
  history.push(life.snapshot());
  if (history.length > UNDO_CAP) history.shift();
}
function undo() {
  const s = history.pop();
  if (!s) return;
  life.restore(s);
  render.clearTrails();
  syncUI();
}

// --- app-owned commands, handed to input for keyboard shortcuts ---
const commands = {
  play() {
    state.running = !state.running;
    syncUI();
  },
  step() {
    const { died } = life.step();
    if (state.trails) render.recordStep(died);
    state.running = false;
    syncUI();
  },
  clear() {
    checkpoint();
    life.clear();
    render.clearTrails();
    state.running = false;
    syncUI();
  },
  random() {
    if (!size) return;
    checkpoint();
    life.randomize(camera.visibleRegion(), RANDOM_DENSITY);
    render.clearTrails();
    state.running = false;
    syncUI();
  },
  toggleGrid() {
    state.showGrid = !state.showGrid;
    syncUI();
  },
  undo() {
    undo();
  },
};

const input = createInput(canvasEl, { life, camera, checkpoint, commands, onChange: syncUI });

// --- small local helpers for the "auto" cell color swatch (mirrors render's palette) ---
function themeBg(theme) {
  if (theme === 'midnight') return '#0b0b0f';
  if (theme === 'graphite') return '#1c1c1e';
  return '#ffffff';
}
function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function getCellColor() {
  if (state.cellColor) return state.cellColor;
  const [br, bg, bb] = hexToRgb(themeBg(state.theme));
  return '#' + [255 - br, 255 - bg, 255 - bb].map((v) => v.toString(16).padStart(2, '0')).join('');
}

// --- resize ---
function measure() {
  const p = canvasEl.parentElement;
  const w = p.clientWidth, h = p.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  size = { w, h, dpr };
  camera.resize(w, h);
  render.resize(w, h, dpr);
}
const ro = new ResizeObserver(() => measure());
ro.observe(canvasEl.parentElement);

// --- rAF loop ---
function loop(t) {
  if (state.running && state.speed > 0) {
    if (t - lastStep >= 1000 / state.speed) {
      const { died } = life.step();
      if (state.trails) render.recordStep(died);
      lastStep = t;
    }
  }
  render.draw({
    life,
    camera,
    hover: input.hoverCell,
    pattern: input.pattern,
    appearance: { theme: state.theme, style: state.style, cellColor: state.cellColor, showGrid: state.showGrid },
  });
  updateHud();
  raf = requestAnimationFrame(loop);
}

function updateHud() {
  if (genEl) genEl.textContent = life.generation.toLocaleString();
  if (popEl) popEl.textContent = life.population.toLocaleString();
  if (zoomEl) zoomEl.textContent = Math.round((camera.scale / BASE_SCALE) * 100) + '%';
  if (coordEl) coordEl.textContent = input.hoverCell ? input.hoverCell.x + ', ' + input.hoverCell.y : '—';
  if (statusEl) statusEl.textContent = state.running ? 'Running' : 'Paused';
  if (dotEl) dotEl.style.background = state.running ? '#34c759' : '#c7c7cc';
}

// --- DOM references ---
const genEl = document.getElementById('gol-gen');
const popEl = document.getElementById('gol-pop');
const statusEl = document.getElementById('gol-status');
const dotEl = document.getElementById('gol-dot');
const zoomEl = document.getElementById('gol-zoom');
const coordEl = document.getElementById('gol-coord');
const hudEl = document.getElementById('gol-hud');

function buildSwatches() {
  const wrap = document.getElementById('gol-swatches');
  for (const hex of SWATCHES) {
    const b = document.createElement('button');
    b.className = 'swatch';
    b.setAttribute('data-color', hex);
    b.setAttribute('data-active', 'false');
    b.setAttribute('aria-label', 'Cell color');
    b.style.background = hex;
    b.style.color = hex;
    b.addEventListener('click', () => {
      state.cellColor = hex;
      syncUI();
    });
    wrap.appendChild(b);
  }
}

function setGroupActive(action, val) {
  document.querySelectorAll('[data-action="' + action + '"]').forEach((el) => {
    el.setAttribute('data-active', String(el.getAttribute('data-val') === val));
  });
}

function resolveShape(key) {
  selectedShapeKey = key;
  if (key === 'none') {
    input.setPattern(null);
  } else if (key === 'custom') {
    input.setPattern(customPattern);
  } else {
    input.setPattern(patterns.pattern(key));
  }
  syncUI();
}

function loadRle() {
  const text = document.getElementById('gol-rle').value;
  try {
    const pat = patterns.parse(text);
    customPattern = pat;
    selectedShapeKey = 'custom';
    state.rleError = '';
    input.setPattern(pat);
  } catch (err) {
    state.rleError = err.message;
  }
  syncUI();
}

let speedInputs, speedLabels, customColorInput, shapeSelect, rleErrorEl, stampHintEl, stampIconEl,
  sidebarEl, menuWrapEl, mPanelEl, mScrimEl, trailsTrack, trailsKnob;

function onMenuEnter(e) {
  if (e && e.pointerType !== 'mouse') return;
  clearTimeout(_menuCloseTimer);
  state.menuOpen = true;
  syncUI();
}
function onMenuLeave(e) {
  if (e && e.pointerType !== 'mouse') return;
  if (state.menuLocked) return;
  clearTimeout(_menuCloseTimer);
  _menuCloseTimer = setTimeout(() => {
    if (!state.menuLocked) {
      state.menuOpen = false;
      syncUI();
    }
  }, 300);
}

function wireControls() {
  const actions = {
    togglePlay: () => commands.play(),
    doStep: () => commands.step(),
    doClear: () => commands.clear(),
    doRandom: () => commands.random(),
    toggleGrid: () => commands.toggleGrid(),
    toggleHud: () => { state.showHud = !state.showHud; syncUI(); },
    zoomIn: () => camera.zoomIn(),
    zoomOut: () => camera.zoomOut(),
    doFit: () => camera.fit(life.bounds()),
    toggleSidebar: () => { state.sidebarOpen = !state.sidebarOpen; syncUI(); },
    closeSidebar: () => { state.sidebarOpen = false; syncUI(); },
    doLoadRle: () => loadRle(),
    resetColorAuto: () => { state.cellColor = null; syncUI(); },
    setAdd: () => input.setTool('add'),
    setErase: () => input.setTool('erase'),
    setPan: () => input.setTool('pan'),
    toggleFeelTrails: () => { state.trails = !state.trails; syncUI(); },
    toggleMenuLock: () => {
      clearTimeout(_menuCloseTimer);
      const locked = !state.menuLocked;
      state.menuLocked = locked;
      state.menuOpen = locked;
      syncUI();
    },
    closeMenu: () => {
      clearTimeout(_menuCloseTimer);
      state.menuOpen = false;
      state.menuLocked = false;
      syncUI();
    },
  };
  document.querySelectorAll('[data-action]').forEach((el) => {
    const a = el.getAttribute('data-action');
    if (actions[a]) { el.addEventListener('click', actions[a]); return; }
    if (a === 'setSidebarTab') el.addEventListener('click', () => { state.sidebarTab = el.getAttribute('data-val'); syncUI(); });
    else if (a === 'setFeelTheme') el.addEventListener('click', () => { state.theme = el.getAttribute('data-val'); syncUI(); });
    else if (a === 'setFeelStyle') el.addEventListener('click', () => { state.style = el.getAttribute('data-val'); syncUI(); });
    else if (a === 'onSelectShape') el.addEventListener('change', () => resolveShape(el.value));
    else if (a === 'onCustomColor') el.addEventListener('input', () => { state.cellColor = el.value; syncUI(); });
    else if (a === 'onSpeed') {
      el.addEventListener('input', () => { state.speed = +el.value; syncUI(); });
      el.addEventListener('change', () => { state.speed = +el.value; syncUI(); });
    }
  });

  menuWrapEl = document.getElementById('gol-menu-wrap');
  menuWrapEl.addEventListener('pointerenter', onMenuEnter);
  menuWrapEl.addEventListener('pointerleave', onMenuLeave);

  speedInputs = document.querySelectorAll('input[data-action="onSpeed"]');
  speedLabels = document.querySelectorAll('[data-bind="speed"]');
  customColorInput = document.getElementById('gol-custom-color');
  shapeSelect = document.getElementById('gol-shape');
  rleErrorEl = document.getElementById('gol-rle-error');
  stampHintEl = document.getElementById('gol-stamp-hint');
  stampIconEl = document.getElementById('gol-stamp-icon');
  sidebarEl = document.getElementById('gol-sidebar');
  mPanelEl = document.querySelector('.m-panel');
  mScrimEl = document.getElementById('mobile-scrim');
  trailsTrack = document.getElementById('gol-trails-track');
  trailsKnob = document.getElementById('gol-trails-knob');
}

function syncUI() {
  const st = state;

  // tabs
  setGroupActive('setSidebarTab', st.sidebarTab);
  document.querySelector('[data-tab-panel="game"]').style.display = st.sidebarTab === 'game' ? '' : 'none';
  document.querySelector('[data-tab-panel="appearance"]').style.display = st.sidebarTab === 'appearance' ? '' : 'none';

  // tool
  document.querySelector('[data-action="setAdd"]').setAttribute('data-active', String(input.tool === 'add'));
  document.querySelector('[data-action="setErase"]').setAttribute('data-active', String(input.tool === 'erase'));
  document.querySelector('[data-action="setPan"]').setAttribute('data-active', String(input.tool === 'pan'));

  // feel
  setGroupActive('setFeelTheme', st.theme);
  setGroupActive('setFeelStyle', st.style);
  trailsTrack.style.background = st.trails ? '#34c759' : 'var(--fill-3)';
  trailsKnob.style.transform = st.trails ? 'translateX(18px)' : 'translateX(0)';

  // color
  document.querySelector('[data-action="resetColorAuto"]').setAttribute('data-active', String(!st.cellColor));
  document.querySelectorAll('#gol-swatches .swatch').forEach((el) => {
    el.setAttribute('data-active', String(el.getAttribute('data-color') === st.cellColor));
  });
  customColorInput.value = getCellColor();

  // pattern select + stamp hint
  shapeSelect.value = selectedShapeKey;
  const hasShape = selectedShapeKey !== 'none' && !!input.pattern;
  stampHintEl.textContent = hasShape ? 'Click the canvas to stamp it.' : 'Pick a pattern to stamp cells.';
  stampIconEl.style.color = input.tool === 'stamp' && hasShape ? '#007aff' : 'rgba(60,60,67,0.3)';

  // rle error
  if (st.rleError) { rleErrorEl.style.display = ''; rleErrorEl.textContent = st.rleError; }
  else rleErrorEl.style.display = 'none';

  // grid / hud toggles
  document.querySelectorAll('[data-action="toggleGrid"]').forEach((el) => el.setAttribute('data-active', String(st.showGrid)));
  document.querySelectorAll('[data-action="toggleHud"]').forEach((el) => el.setAttribute('data-active', String(st.showHud)));
  hudEl.style.display = st.showHud ? '' : 'none';

  // play / pause icon swap
  document.querySelectorAll('[data-when="running"]').forEach((el) => { el.style.display = st.running ? 'inline-flex' : 'none'; });
  document.querySelectorAll('[data-when="paused"]').forEach((el) => { el.style.display = st.running ? 'none' : 'inline-flex'; });

  // speed
  speedInputs.forEach((el) => { if (+el.value !== st.speed) el.value = st.speed; });
  speedLabels.forEach((el) => { el.textContent = st.speed + ' gen/s'; });

  // sidebar drawer + scrim
  sidebarEl.setAttribute('data-open', String(st.sidebarOpen));
  document.getElementById('gol-scrim').style.pointerEvents = st.sidebarOpen ? 'auto' : 'none';

  // mobile menu
  menuWrapEl.setAttribute('data-open', String(st.menuOpen));
  mPanelEl.setAttribute('data-open', String(st.menuOpen));
  mScrimEl.setAttribute('data-show', String(st.menuLocked));
}

// --- init ---
function init() {
  measure();

  const gun = patterns.pattern('gun');
  if (gun) life.stamp(gun.cells, 0, 0);

  buildSwatches();
  wireControls();
  syncUI();

  requestAnimationFrame(() => camera.fit(life.bounds()));
  raf = requestAnimationFrame(loop);
}

init();
