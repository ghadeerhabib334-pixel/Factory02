import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ik, fk } from '../js/kinematics.js';
import { ROBOTS } from '../js/config.js';

test('fk(ik(p)) == p for reachable points', () => {
  for (const r of ROBOTS) {
    for (let i = 0; i < 500; i++) {
      const p = { x: -700 + Math.random() * 1400, y: (Math.random() - 0.5) * 300 };
      const c = ik(p, r);
      if (!c) continue;
      const q = fk(c.x1, c.x2, r);
      assert.ok(Math.abs(q.x - p.x) < 1e-6 && Math.abs(q.y - p.y) < 1e-6, `${r.id} ${JSON.stringify(p)}`);
    }
  }
});

test('2-arm robots reach all 4 trays and all 9 central box slots', () => {
  for (const r of ROBOTS) {
    const yEdge = r.ySign > 0 ? 284 : -284;
    for (const x of [-859, -450, 0, 450, 859]) {
      for (const y of [0, yEdge]) {
        const c = ik({ x, y }, r);
        assert.ok(c !== null, `${r.id} cannot reach (${x}, ${y})`);
      }
    }
    for (const bx of [-40, 0, 40]) {
      for (const by of [-40, 0, 40]) {
        assert.ok(ik({ x: bx, y: by }, r) !== null, `${r.id} cannot reach box slot (${bx}, ${by})`);
      }
    }
  }
});

test('unreachable points return null', () => {
  const r = ROBOTS[0];
  assert.equal(ik({ x: 0, y: r.railY - 700 }, r), null);  // beyond link length (580)
  assert.equal(ik({ x: 1600, y: 0 }, r), null);            // carriage limit (1460)
});
