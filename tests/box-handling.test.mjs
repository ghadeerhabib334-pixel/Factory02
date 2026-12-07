import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOX, CONVEYOR, BOX_STORE, BOX_CLAMP, COLORS, TRAY_COUNT } from '../js/config.js';
import { fullSingleTray, fullTrays, buildCycle, canDisableRobot } from '../js/sequencer.js';
import {
  computeBoxSwapState,
  conveyorSlotX,
  isConveyorFull,
  stepConveyorBoxes,
  TOP_BOX_REST_H,
  PLATE_BOTTOM_H,
} from '../js/box-handling-logic.js';

const halfBox = BOX.size / 2;

test('idle/filling state holds active box against 90°-rotated straight barrier at (0, 0, 0)', () => {
  const sw = computeBoxSwapState(-1, { stock: 8, hasActiveBox: true });
  assert.equal(sw.phase, 'clamped');
  assert.equal(sw.boxVisible, true);
  assert.equal(sw.boxX, 0);
  assert.equal(sw.boxY, 0);
  assert.equal(sw.boxH, 0);
  assert.equal(sw.hideBoxPieces, false);
  assert.equal(sw.backJawY, halfBox);
  assert.equal(sw.barrierTipX, BOX_CLAMP.barrierClosedTipX);
  assert.ok(sw.barrierTipX < -halfBox, 'closed straight barrier spans past left edge of box');
  assert.equal(sw.clamped, true);
  assert.equal(sw.visibleStackCount, 8);
});

test('Phase 1 retracts straight barrier clear along +X before Phase 2 pushes box onto conveyor', () => {
  const endP1 = computeBoxSwapState(0.1199, { stock: 6, hasNextBox: true });
  assert.equal(endP1.phase, 'unclamp');
  assert.equal(endP1.boxY, 0);
  assert.ok(endP1.barrierTipX > halfBox + 10, `barrier retracted clear of box (+${halfBox}), got ${endP1.barrierTipX}`);

  for (let p = 0.12; p < 0.50; p += 0.03) {
    const sw = computeBoxSwapState(p, { stock: 6, hasNextBox: true });
    assert.equal(sw.phase, 'push');
    assert.equal(sw.barrierTipX, BOX_CLAMP.barrierOpenTipX, 'straight barrier stays open during push');
    assert.ok(Math.abs(sw.backJawY - (sw.boxY + halfBox)) < 1e-6, 'back jaw stays flush against box back wall');
    assert.equal(sw.hideBoxPieces, false, 'chocolates travel with the pushed box');
  }

  const endP2 = computeBoxSwapState(0.4999, { stock: 6, hasNextBox: true });
  assert.ok(Math.abs(endP2.boxY - CONVEYOR.y) < 0.5, `box reached conveyor y=${CONVEYOR.y}, got ${endP2.boxY}`);
});

test('Phase 3 clears back pusher before Phase 4 lifts next empty box from under-table store', () => {
  const endP3 = computeBoxSwapState(0.6799, { stock: 6, hasNextBox: true });
  assert.equal(endP3.phase, 'retract');
  assert.ok(endP3.backJawY > BOX_STORE.aperture / 2 + 40, 'back jaw cleared aperture');
  assert.equal(endP3.boxVisible, false);

  const startP4 = computeBoxSwapState(0.68, { stock: 6, hasNextBox: true });
  assert.equal(startP4.phase, 'lift');
  assert.equal(startP4.boxVisible, true);
  assert.equal(startP4.hideBoxPieces, true);
  assert.equal(startP4.visibleStackCount, 5);
  assert.ok(Math.abs(startP4.boxH - TOP_BOX_REST_H) < 1e-6);

  const endP4 = computeBoxSwapState(0.8599, { stock: 6, hasNextBox: true });
  assert.ok(Math.abs(endP4.boxH) < 0.5, `next box lifted flush to h=0, got ${endP4.boxH}`);
  assert.equal(endP4.barrierTipX, BOX_CLAMP.barrierOpenTipX);
});

test('Phase 5 closes straight barrier, locks back jaw onto new box, and lowers lifter', () => {
  const endP5 = computeBoxSwapState(1.0, { stock: 6, hasNextBox: true });
  assert.equal(endP5.phase, 'clamp');
  assert.equal(endP5.boxVisible, true);
  assert.equal(endP5.boxH, 0);
  assert.equal(endP5.backJawY, halfBox);
  assert.equal(endP5.barrierTipX, BOX_CLAMP.barrierClosedTipX);
  assert.equal(endP5.clamped, true);
  assert.equal(endP5.visibleStackCount, 5);
});

test('empty box store ejects filled box cleanly without lifting a phantom box', () => {
  const afterRetract = computeBoxSwapState(0.85, { stock: 0, hasNextBox: false });
  assert.equal(afterRetract.phase, 'empty');
  assert.equal(afterRetract.boxVisible, false);
  assert.equal(afterRetract.visibleStackCount, 0);
  assert.equal(afterRetract.plateH, PLATE_BOTTOM_H);
  assert.equal(afterRetract.barrierTipX, BOX_CLAMP.barrierOpenTipX);

  const idleEmpty = computeBoxSwapState(-1, { stock: 0, hasActiveBox: false });
  assert.equal(idleEmpty.phase, 'empty');
  assert.equal(idleEmpty.boxVisible, false);
  assert.equal(idleEmpty.clamped, false);
});

test('refillLift raises first box from freshly refilled store and closes straight barrier', () => {
  const start = computeBoxSwapState(0, { stock: 8, refillLift: true });
  assert.equal(start.phase, 'lift');
  assert.equal(start.boxVisible, true);
  assert.equal(start.boxH, TOP_BOX_REST_H);
  assert.equal(start.visibleStackCount, 7);

  const end = computeBoxSwapState(1, { stock: 8, refillLift: true });
  assert.equal(end.phase, 'clamp');
  assert.equal(end.boxH, 0);
  assert.equal(end.clamped, true);
  assert.equal(end.backJawY, halfBox);
  assert.equal(end.barrierTipX, BOX_CLAMP.barrierClosedTipX);
  assert.equal(end.visibleStackCount, 7);
});

test('conveyor auto-pause triggers strictly when > 3 boxes are on the belt', () => {
  assert.equal(isConveyorFull(0), false);
  assert.equal(isConveyorFull(1), false);
  assert.equal(isConveyorFull(2), false);
  assert.equal(isConveyorFull(3), false);
  assert.equal(isConveyorFull(4), true);
  assert.equal(isConveyorFull(5), true);
});

test('conveyor smoothly transports queued boxes and advances them after operator collection', () => {
  const boxes = [
    { num: 1, x: 0 },
    { num: 2, x: 0 },
  ];
  // Step enough time for both boxes to reach their slots
  let res;
  for (let i = 0; i < 60; i++) res = stepConveyorBoxes(boxes, 0.1);
  assert.equal(res.moving, false);
  assert.equal(boxes[0].x, conveyorSlotX(0));
  assert.equal(boxes[1].x, conveyorSlotX(1));

  // Operator collects frontmost box #1 -> box #2 advances to slot 0
  boxes.shift();
  const mid = stepConveyorBoxes(boxes, 0.1);
  assert.equal(mid.moving, true);
  for (let i = 0; i < 30; i++) stepConveyorBoxes(boxes, 0.1);
  assert.equal(boxes[0].x, conveyorSlotX(0));
  // Once settled, belt stops moving (moving === false)
  const settled = stepConveyorBoxes(boxes, 0.1);
  assert.equal(settled.moving, false);
});

test('fullSingleTray refills one color tray with 30..45 valid chocolates', () => {
  let seed = 123;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const color of COLORS) {
    const list = fullSingleTray(color, rng);
    assert.ok(list.length >= TRAY_COUNT.min && list.length <= TRAY_COUNT.max);
    assert.ok(list.every(p => p.present && p.id.startsWith(`${color}-`)));
  }
});

test('canDisableRobot blocks disabling the last robot serving a color in the active pattern', () => {
  const fourColor = [
    ['red', 'blue', 'green'],
    ['purple', 'red', 'blue'],
    ['green', 'purple', 'red'],
  ];
  const all4 = new Set(['R1', 'R2', 'R3', 'R4']);
  // With all 4 enabled, any single robot can be disabled because its partner on the same side stays ON
  assert.equal(canDisableRobot('R3', fourColor, all4), true);
  assert.equal(canDisableRobot('R4', fourColor, all4), true);

  // With R3 already OFF, R1 CANNOT be disabled because red/blue are in the pattern
  const noR3 = new Set(['R1', 'R2', 'R4']);
  assert.equal(canDisableRobot('R1', fourColor, noR3), false);
  // R4 can still be disabled because R2 serves green/purple
  assert.equal(canDisableRobot('R4', fourColor, noR3), true);

  // On an all-blue pattern, R2 and R4 can BOTH be disabled, but not both R1 and R3
  const allBlue = [
    ['blue', 'blue', 'blue'],
    ['blue', 'blue', 'blue'],
    ['blue', 'blue', 'blue'],
  ];
  assert.equal(canDisableRobot('R2', allBlue, new Set(['R1', 'R2', 'R3'])), true);
  assert.equal(canDisableRobot('R1', allBlue, new Set(['R1'])), false);
});

test('buildCycle with fewer enabled robots preserves strict quadrant limits and compares cycle times', () => {
  let seed = 77;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const trays = fullTrays(rng);
  const pattern = [
    ['red', 'blue', 'green'],
    ['purple', 'red', 'blue'],
    ['green', 'purple', 'red'],
  ];
  const cyc4 = buildCycle(pattern, trays, { enabledRobots: ['R1', 'R2', 'R3', 'R4'] });
  const cyc2 = buildCycle(pattern, trays, { enabledRobots: ['R1', 'R2'] });

  assert.equal(cyc4.missing.length, 0);
  assert.equal(cyc2.missing.length, 0);
  assert.equal(cyc2.pieces.length, 9);
  assert.ok(cyc2.pieces.every(p => p.robot === 'R1' || p.robot === 'R2'), 'only enabled robots pick');
  assert.ok(cyc4.duration < cyc2.duration, `4 robots (${cyc4.duration.toFixed(2)}s) should be faster than 2 robots (${cyc2.duration.toFixed(2)}s)`);
});

test('buildCycle with preFilled fills only the remaining missing slots after a tray refill', () => {
  let seed = 99;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const trays = fullTrays(rng);
  trays.red = []; // red tray starts empty
  const pattern = [
    ['red', 'blue', 'green'],
    ['purple', 'red', 'blue'],
    ['green', 'purple', 'red'],
  ];

  // First pass fills 6 non-red slots and leaves 3 red slots missing
  const partial = buildCycle(pattern, trays);
  assert.equal(partial.pieces.length, 6);
  assert.equal(partial.missing.length, 3);
  assert.ok(partial.missing.every(m => m.color === 'red'));

  // Refill red tray and continue filling the SAME box using preFilled
  const traysAfterRefill = { ...partial.traysAfter, red: fullSingleTray('red', rng) };
  const preFilled = partial.pieces.map(p => ({ id: p.id, color: p.color, slot: { ...p.slot } }));
  const cont = buildCycle(pattern, traysAfterRefill, { preFilled });
  assert.equal(cont.missing.length, 0);
  assert.equal(cont.pieces.length, 3, 'only the 3 missing red slots are picked');
  assert.ok(cont.pieces.every(p => p.color === 'red'));
  assert.equal(cont.preFilled.length, 6, 'all 6 previously placed chocolates remain in the box');
});
