import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCycle, stateAt, fullTrays, countTrayStock, pieceBelongsToRobot, canDisableRobot } from '../js/sequencer.js';
import { COLORS, ROBOTS, BOX, BOX_ZONE_RADIUS, TOOL, CARRIAGE_LIMIT, TRAY, TRAY_X, TRAY_COUNT } from '../js/config.js';
import { ik } from '../js/kinematics.js';
import { pairGap, CLEARANCE } from '../js/collision.js';
import { PRESETS, randomPattern } from '../js/pattern-store.js';

function makeRng(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

test('random trays have 30..45 non-overlapping chocolates reachable by their quadrant robot', () => {
  const rng = makeRng(42);
  for (let trial = 0; trial < 10; trial++) {
    const trays = fullTrays(rng);
    for (const color of COLORS) {
      const list = trays[color];
      assert.ok(list.length >= TRAY_COUNT.min && list.length <= TRAY_COUNT.max, `${color} count=${list.length}`);
      const cx = TRAY_X[color];
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        assert.ok(Math.abs(p.x - cx) <= TRAY.sizeX / 2 - TRAY.margin + 1e-6);
        assert.ok(Math.abs(p.y) <= TRAY.sizeY / 2 - TRAY.margin + 1e-6);
        const owner = ROBOTS.find(def => pieceBelongsToRobot(def, color, p));
        assert.ok(owner, `no quadrant owner for ${color} (${p.x},${p.y})`);
        assert.ok(ik({ x: p.x, y: p.y }, owner) !== null, `${owner.id} unreachable ${color} tray piece`);
        for (let j = i + 1; j < list.length; j++) {
          const d = Math.hypot(p.x - list[j].x, p.y - list[j].y);
          assert.ok(d >= TRAY.minGap - 1e-6, `overlap ${d.toFixed(1)}`);
        }
      }
    }
  }
});

const patterns = {
  ...PRESETS,
  allBlue: [['blue', 'blue', 'blue'], ['blue', 'blue', 'blue'], ['blue', 'blue', 'blue']],
  allRed: [['red', 'red', 'red'], ['red', 'red', 'red'], ['red', 'red', 'red']],
  allPurple: [['purple', 'purple', 'purple'], ['purple', 'purple', 'purple'], ['purple', 'purple', 'purple']],
  holes: [['red', null, 'green'], [null, 'blue', null], ['purple', null, 'red']],
};
const rng = makeRng(7);
for (let i = 0; i < 20; i++) patterns['random' + i] = randomPattern(rng);

for (const [name, pattern] of Object.entries(patterns)) {
  test(`pattern "${name}": correct, fast, safe, collision free`, () => {
    const trays = fullTrays(rng);
    const cyc = buildCycle(pattern, trays);
    const want = pattern.flat().filter(Boolean).length;
    assert.equal(cyc.pieces.length + cyc.missing.length, want);
    assert.equal(cyc.missing.length, 0);
    const ids = new Set(cyc.pieces.map(p => p.id));
    assert.equal(ids.size, cyc.pieces.length);
    for (const p of cyc.pieces) {
      assert.equal(pattern[p.slot.r][p.slot.c], p.color);
      assert.ok(p.pickT < p.placeT && p.placeT <= cyc.duration);
      const rbDef = ROBOTS.find(r => r.id === p.robot);
      assert.ok(pieceBelongsToRobot(rbDef, p.color, { x: p.trayX, y: p.trayY }), `${p.robot} picked outside its quadrant`);
    }

    // box mutex intervals never overlap
    const iv = Object.values(cyc.boxIntervals).flat().sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < iv.length; i++) assert.ok(iv[i][0] >= iv[i - 1][1] - 1e-9, 'box mutex overlap');

    // pneumatic order per robot
    for (const def of ROBOTS) {
      const segs = cyc.segments[def.id];
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (s.kind === 'vac') assert.equal(segs[i - 1].kind, 'zdown', 'vacuum only after Z down');
        if (s.kind === 'blow') assert.equal(segs[i - 1].kind, 'zdown', 'blow only after Z down');
        if (s.kind === 'move') assert.ok(s.z0 === TOOL.cupUp && s.z1 === TOOL.cupUp, 'move only with Z up');
        if (i) assert.ok(Math.abs(s.t0 - segs[i - 1].t1) < 1e-9, 'continuous timeline');
      }
    }

    // sampled geometric checks
    for (let t = 0; t <= cyc.duration; t += 0.02) {
      const st = stateAt(cyc, t);
      const inZone = [];
      for (const def of ROBOTS) {
        const s = st.robots[def.id];
        assert.ok(Number.isFinite(s.x1) && Number.isFinite(s.x2), `${def.id} unreachable at t=${t.toFixed(2)}`);
        assert.ok(s.x1 >= -CARRIAGE_LIMIT && s.x2 <= CARRIAGE_LIMIT);
        if (Math.hypot(s.x - BOX.center.x, s.y - BOX.center.y) < BOX_ZONE_RADIUS) inZone.push(def.id);
      }
      assert.ok(inZone.length <= 1, `two tools in box zone at t=${t.toFixed(2)}: ${inZone}`);

      for (let i = 0; i < ROBOTS.length; i++) for (let j = i + 1; j < ROBOTS.length; j++) {
        const A = ROBOTS[i], B = ROBOTS[j];
        const gap = pairGap(A, st.robots[A.id], B, st.robots[B.id]);
        assert.ok(gap >= CLEARANCE, `${A.id}/${B.id} collide at t=${t.toFixed(2)} gap=${gap.toFixed(1)}`);
      }
    }
  });
}

test('all-blue pattern uses both arms (R1 & R2) in parallel and completes fast', () => {
  const trays = fullTrays(makeRng(123));
  const cBlue = buildCycle(patterns.allBlue, trays);
  const cMix = buildCycle(PRESETS['Four colours'], trays);
  const usedArms = new Set(cBlue.pieces.map(p => p.robot));
  assert.deepEqual([...usedArms].sort(), ['R1', 'R2']);
  assert.ok(cBlue.duration < 12, `all-blue too slow: ${cBlue.duration.toFixed(2)}s`);
  assert.ok(cMix.duration < 14, `four-colours too slow: ${cMix.duration.toFixed(2)}s`);
  assert.equal(canDisableRobot('R1', patterns.allBlue, ['R1', 'R2']), true);
  assert.equal(canDisableRobot('R1', patterns.allBlue, ['R1']), false);
});

test('trays deplete across multiple boxes and report missing when empty', () => {
  const trays = fullTrays(makeRng(99));
  const startRed = countTrayStock(trays, 'red');
  const allRed = patterns.allRed;
  let cur = trays;
  const boxesToDrain = Math.floor(startRed / 9);
  for (let b = 0; b < boxesToDrain; b++) {
    const c = buildCycle(allRed, cur);
    assert.equal(c.missing.length, 0);
    cur = c.traysAfter;
  }
  const rem = countTrayStock(cur, 'red');
  const last = buildCycle(allRed, cur);
  assert.equal(last.pieces.length, rem);
  assert.equal(last.missing.length, 9 - rem);
  assert.equal(countTrayStock(trays, 'red'), startRed, 'original trays not mutated');
});
