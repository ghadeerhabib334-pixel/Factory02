// Shared by index.html and pattern.html. Pattern = 3x3 grid of colour names or null.
import { COLORS, STORAGE_KEY } from './config.js';

export const DEFAULT_PATTERN = [
  ['red', 'blue', 'red'],
  ['green', 'purple', 'green'],
  ['red', 'blue', 'red'],
];

export function isValidPattern(p) {
  return Array.isArray(p) && p.length === 3 && p.every(row =>
    Array.isArray(row) && row.length === 3 && row.every(c => c === null || COLORS.includes(c)));
}

export function clonePattern(p) { return p.map(r => r.slice()); }

export function loadPattern(storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (isValidPattern(p)) return p;
    }
  } catch { /* fall through */ }
  return clonePattern(DEFAULT_PATTERN);
}

export function savePattern(p, storage = globalThis.localStorage) {
  if (!isValidPattern(p)) throw new Error('Invalid pattern');
  storage.setItem(STORAGE_KEY, JSON.stringify(p));
}

export function onPatternChange(cb) {
  addEventListener('storage', e => { if (e.key === STORAGE_KEY) cb(loadPattern()); });
}

export function countColors(p) {
  const n = { red: 0, blue: 0, green: 0, purple: 0 };
  for (const row of p) for (const c of row) if (c) n[c]++;
  return n;
}

export const PRESETS = {
  'Checkerboard': [['red', 'blue', 'red'], ['blue', 'red', 'blue'], ['red', 'blue', 'red']],
  'Four colours': clonePattern(DEFAULT_PATTERN),
  'Rows by colour': [['red', 'red', 'red'], ['green', 'green', 'green'], ['purple', 'purple', 'purple']],
  'Columns': [['blue', 'green', 'purple'], ['blue', 'green', 'purple'], ['blue', 'green', 'purple']],
  'Diagonal': [['purple', 'red', 'red'], ['blue', 'purple', 'red'], ['blue', 'blue', 'purple']],
  'All empty': [[null, null, null], [null, null, null], [null, null, null]],
};

export function randomPattern(rng = Math.random) {
  return [0, 1, 2].map(() => [0, 1, 2].map(() => COLORS[Math.floor(rng() * 4)]));
}
