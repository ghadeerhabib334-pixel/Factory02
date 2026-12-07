import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPattern, savePattern, DEFAULT_PATTERN, isValidPattern, countColors } from '../js/pattern-store.js';

function mem() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), m }; }

test('save/load roundtrip', () => {
  const s = mem();
  const p = [['red', null, 'blue'], ['green', 'purple', null], [null, null, 'red']];
  savePattern(p, s);
  assert.deepEqual(loadPattern(s), p);
});

test('invalid data falls back to default', () => {
  const s = mem();
  s.setItem('chocoPattern', '{bad json');
  assert.deepEqual(loadPattern(s), DEFAULT_PATTERN);
  s.setItem('chocoPattern', JSON.stringify([['pink']]));
  assert.deepEqual(loadPattern(s), DEFAULT_PATTERN);
  assert.throws(() => savePattern([['x']], s));
  assert.equal(isValidPattern(DEFAULT_PATTERN), true);
});

test('countColors', () => {
  assert.deepEqual(countColors(DEFAULT_PATTERN), { red: 4, blue: 2, green: 2, purple: 1 });
});
