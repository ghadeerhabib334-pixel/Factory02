import { COLORS, COLOR_HEX, TRAY_COUNT } from './config.js';
import {
  loadPattern, savePattern, clonePattern, countColors, PRESETS, randomPattern,
} from './pattern-store.js';
import { bindThemeToggle } from './theme.js';

const $ = id => document.getElementById(id);
bindThemeToggle($('btnTheme'));
const colorCSS = c => '#' + COLOR_HEX[c].toString(16).padStart(6, '0');

let pattern = loadPattern();
let brush = 'red';

function renderPalette() {
  const wrap = $('palette');
  wrap.innerHTML = '';
  const items = [
    ...COLORS.map(c => ({ id: c, label: c[0].toUpperCase() + c.slice(1), color: colorCSS(c) })),
    { id: null, label: 'Empty slot', color: 'var(--empty-cell)' },
  ];
  for (const it of items) {
    const b = document.createElement('button');
    b.className = 'pal-btn' + (brush === it.id ? ' on' : '');
    b.innerHTML = `<i class="dot" style="background:${it.color};border:1px solid #475569"></i>${it.label}`;
    b.addEventListener('click', () => { brush = it.id; renderPalette(); });
    wrap.appendChild(b);
  }
}

function renderGrid() {
  const wrap = $('grid');
  wrap.innerHTML = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const val = pattern[r][c];
    const cell = document.createElement('div');
    cell.className = 'box-cell';
    cell.innerHTML = val
      ? `<div class="choc-disc" style="background:${colorCSS(val)}"></div><div class="cell-coord">(${r + 1},${c + 1}) · ${val}</div>`
      : `<div class="dim" style="font-size:12px">empty</div><div class="cell-coord">(${r + 1},${c + 1})</div>`;
    cell.addEventListener('click', () => {
      pattern[r][c] = brush;
      $('saveMsg').textContent = '';
      renderGrid();
      renderSummary();
    });
    cell.addEventListener('contextmenu', e => {
      e.preventDefault();
      pattern[r][c] = null;
      $('saveMsg').textContent = '';
      renderGrid();
      renderSummary();
    });
    wrap.appendChild(cell);
  }
}

function renderSummary() {
  const counts = countColors(pattern);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const sum = $('summary');
  sum.innerHTML = COLORS.map(c => `
    <span><i class="dot" style="background:${colorCSS(c)};margin-right:6px"></i>${c[0].toUpperCase() + c.slice(1)}</span>
    <span class="mono">${counts[c]} pcs <span class="dim">(tray ${TRAY_COUNT.min}–${TRAY_COUNT.max})</span></span>
  `).join('') + `<span><b>Total filled</b></span><span class="mono"><b>${total} / 9</b></span>`;

  $('warn').textContent = '';
}

function renderPresets() {
  const wrap = $('patternPresets');
  for (const [name, p] of Object.entries(PRESETS)) {
    const b = document.createElement('button');
    b.textContent = name;
    b.addEventListener('click', () => {
      pattern = clonePattern(p);
      $('saveMsg').textContent = '';
      renderGrid();
      renderSummary();
    });
    wrap.appendChild(b);
  }
  const rnd = document.createElement('button');
  rnd.textContent = 'Random mix';
  rnd.addEventListener('click', () => {
    pattern = randomPattern();
    $('saveMsg').textContent = '';
    renderGrid();
    renderSummary();
  });
  wrap.appendChild(rnd);
}

$('btnSave').addEventListener('click', () => {
  savePattern(pattern);
  $('saveMsg').textContent = 'Saved! Applied to the station (starts on the next box if a run is in progress).';
});

renderPalette();
renderGrid();
renderSummary();
renderPresets();
