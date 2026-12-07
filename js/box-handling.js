// 3D mechanical box-handling system:
// - Under-table vertical box store (8 stacked empty 3x3 boxes) + push-up cylinder (CYL-3)
// - Back tabletop telescopic pneumatic pusher & clamp cylinder (CYL-1) with ] jaw
// - Side-mounted 90°-rotated straight barrier pneumatic cylinder (CYL-2) mounted directly on the table
import * as THREE from 'three';
import { TABLE, BOX, BOX_STORE, BOX_CLAMP } from './config.js';
import { P, makeLabel } from './robot.js';
export { computeBoxSwapState, conveyorSlotX, isConveyorFull, stepConveyorBoxes } from './box-handling-logic.js';

function tag(mesh, info) {
  mesh.userData.info = info;
  return mesh;
}

const MAT = {
  alu: new THREE.MeshStandardMaterial({ color: 0xaab4c2, metalness: 0.72, roughness: 0.32 }),
  barrel: new THREE.MeshStandardMaterial({ color: 0xbcc6d4, metalness: 0.65, roughness: 0.28 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x283242, metalness: 0.55, roughness: 0.5 }),
  endCap: new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.45 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xe6edf5, metalness: 0.92, roughness: 0.14 }),
  jaw: new THREE.MeshStandardMaterial({ color: 0xd0d8e4, metalness: 0.75, roughness: 0.28 }),
  pad: new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.9 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.2 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc89d3c, metalness: 0.75, roughness: 0.3 }),
  valve: new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.2 }),
};

/**
 * Build a machined U-shaped ] clamping/pusher jaw for CYL-1.
 * Local origin is at the inner contact face center (x = 0, y = jaw mid-height, z = 0).
 */
function makeUJaw(dir, info) {
  const g = new THREE.Group();
  const innerW = BOX.size + 2; // 134 mm inner gap for 132 mm box
  const t = BOX_CLAMP.jawThick;
  const h = BOX_CLAMP.jawHeight;
  const arm = BOX_CLAMP.jawArmLen;
  const outerW = innerW + 2 * t; // 154 mm total width

  const zSign = -dir;

  const back = new THREE.Mesh(new THREE.BoxGeometry(outerW, h, t), MAT.jaw);
  back.position.set(0, 0, -zSign * (t / 2));
  tag(back, info);
  g.add(back);

  const pad = new THREE.Mesh(new THREE.BoxGeometry(innerW - 8, h - 4, 2.5), MAT.pad);
  pad.position.set(0, 0, zSign * 1.25);
  tag(pad, info);
  g.add(pad);

  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(t, h, arm), MAT.jaw);
    side.position.set(sx * (innerW / 2 + t / 2), 0, zSign * (arm / 2));
    tag(side, info);
    g.add(side);
  }

  return g;
}

export class BoxHandlingSystem {
  constructor(makeBoxGroup) {
    this.group = new THREE.Group();
    this._liveState = { phase: 'clamped', stock: BOX_STORE.capacity, clamped: true };

    this._buildMagazine(makeBoxGroup);
    this._buildBackPusher();
    this._buildBarrierCylinder();
  }

  _buildMagazine(makeBoxGroup) {
    const mg = new THREE.Group();
    const ap = BOX_STORE.aperture;
    const topH = -TABLE.thickness;
    const botH = BOX_STORE.lifterBaseH;
    const frameH = topH - botH;

    const magInfo = {
      title: 'Under-Table Empty Box Store',
      text: `Vertical gravity-guided magazine under the central table aperture holding up to ${BOX_STORE.capacity} spare empty 3×3 boxes.`,
      live: () => `Stock: ${this._liveState.stock} / ${BOX_STORE.capacity} empty boxes · Phase: ${this._liveState.phase}`,
    };

    const base = new THREE.Mesh(new THREE.BoxGeometry(260, 14, 260), MAT.darkSteel);
    base.position.set(0, botH + 7, 0);
    tag(base, magInfo);
    mg.add(base);

    const postOff = ap / 2 + 12;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(20, frameH, 20), MAT.alu);
      post.position.set(sx * postOff, botH + frameH / 2, sz * postOff);
      tag(post, magInfo);
      mg.add(post);

      const guide = new THREE.Mesh(new THREE.BoxGeometry(10, 290, 10), MAT.yellow);
      guide.position.set(sx * (ap / 2 + 2), topH - 145, sz * (ap / 2 + 2));
      tag(guide, magInfo);
      mg.add(guide);
    }

    for (const ty of [topH - 14, -310]) {
      for (const sz of [-1, 1]) {
        const barX = new THREE.Mesh(new THREE.BoxGeometry(postOff * 2 + 20, 16, 14), MAT.darkSteel);
        barX.position.set(0, ty, sz * postOff);
        tag(barX, magInfo);
        mg.add(barX);
      }
      for (const sx of [-1, 1]) {
        const barZ = new THREE.Mesh(new THREE.BoxGeometry(14, 16, postOff * 2), MAT.darkSteel);
        barZ.position.set(sx * postOff, ty, 0);
        tag(barZ, magInfo);
        mg.add(barZ);
      }
    }

    const sens = new THREE.Mesh(new THREE.BoxGeometry(22, 16, 18), MAT.yellow);
    sens.position.set(postOff + 14, -100, 0);
    tag(sens, { title: 'Box Store Optical Sensor (B5)', text: 'Detects when empty boxes remain in the under-table magazine.' });
    mg.add(sens);

    const lbl = makeLabel('BOX STORE', 0xf59e0b);
    lbl.scale.set(145, 28, 1);
    lbl.position.set(0, -345, postOff + 18);
    mg.add(lbl);

    const liftInfo = {
      title: 'Push-Up Lift Cylinder (CYL-3)',
      text: 'Vertical pneumatic elevator cylinder underneath the box store. Pushes the stack upward to feed the next empty 3×3 box flush onto the tabletop.',
      live: () => `Phase: ${this._liveState.phase} · Stock: ${this._liveState.stock}/${BOX_STORE.capacity}`,
    };
    const bodyH = BOX_STORE.lifterBodyH;
    const cylBody = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, bodyH, 20), MAT.barrel);
    cylBody.position.set(0, botH + 14 + bodyH / 2, 0);
    tag(cylBody, liftInfo);
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(58, 18, 58), MAT.endCap);
    topCap.position.set(0, botH + 14 + bodyH, 0);
    tag(topCap, liftInfo);
    const botCap = new THREE.Mesh(new THREE.BoxGeometry(58, 18, 58), MAT.endCap);
    botCap.position.set(0, botH + 22, 0);
    tag(botCap, liftInfo);
    mg.add(cylBody, topCap, botCap);

    const liftValve = new THREE.Mesh(new THREE.BoxGeometry(22, 34, 20), MAT.valve);
    liftValve.position.set(-40, botH + bodyH - 20, 0);
    tag(liftValve, liftInfo);
    this.lifterLedMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x000000 });
    const liftLed = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), this.lifterLedMat);
    liftLed.position.set(-52, botH + bodyH - 12, 0);
    mg.add(liftValve, liftLed);

    this.lifterRodTopY = botH + 14 + bodyH;
    this.lifterRod = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 1, 16), MAT.chrome);
    tag(this.lifterRod, liftInfo);
    mg.add(this.lifterRod);

    this.lifterGuideRods = [];
    for (const gx of [-44, 44]) {
      const gr = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 1, 12), MAT.chrome);
      gr.position.x = gx;
      tag(gr, liftInfo);
      this.lifterGuideRods.push(gr);
      mg.add(gr);
    }

    this.elevatorPlate = new THREE.Group();
    const plateMesh = new THREE.Mesh(new THREE.BoxGeometry(BOX.size + 4, 10, BOX.size + 4), MAT.darkSteel);
    plateMesh.position.y = -5;
    tag(plateMesh, liftInfo);
    this.elevatorPlate.add(plateMesh);
    mg.add(this.elevatorPlate);

    this.stackBoxes = [];
    for (let i = 0; i < BOX_STORE.capacity; i++) {
      const b = makeBoxGroup({
        title: `Spare Empty Box #${i + 1}`,
        text: 'Empty 3×3 chocolate box staged in the under-table store, waiting to be pushed up to the tabletop.',
      });
      b.position.set(0, i * BOX_STORE.stackPitch, 0);
      this.stackBoxes.push(b);
      this.elevatorPlate.add(b);
    }

    this.group.add(mg);
  }

  _buildBackPusher() {
    const bg = new THREE.Group();
    const y0 = BOX_CLAMP.backBodyStartY;
    const y1 = BOX_CLAMP.backBodyEndY;
    const bodyLen = y1 - y0;
    const hMid = BOX_CLAMP.frontRaiseH;

    const info = {
      title: 'Back Clamping & Ejector Cylinder (CYL-1)',
      text: '2-stage telescopic pneumatic cylinder with ] U-jaw. Holds the box against the front straight barrier during filling, then extends forward to push the filled box onto the output conveyor belt.',
      live: () => `Phase: ${this._liveState.phase} · Clamped: ${this._liveState.clamped ? 'YES' : 'NO'}`,
    };

    const mount = new THREE.Mesh(new THREE.BoxGeometry(74, 8, bodyLen + 12), MAT.darkSteel);
    mount.position.copy(P(0, (y0 + y1) / 2, 4));
    tag(mount, info);
    bg.add(mount);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, bodyLen - 20, 20), MAT.barrel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.copy(P(0, (y0 + y1) / 2, hMid + 5));
    tag(barrel, info);
    bg.add(barrel);

    for (const cy of [y0 + 8, y1 - 8]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(44, 34, 16), MAT.endCap);
      cap.position.copy(P(0, cy, hMid + 5));
      tag(cap, info);
      const fit = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 12, 10), MAT.brass);
      fit.position.copy(P(16, cy, hMid + 24));
      bg.add(cap, fit);
    }

    const valve = new THREE.Mesh(new THREE.BoxGeometry(18, 22, 34), MAT.valve);
    valve.position.copy(P(-32, y0 + 55, hMid + 4));
    tag(valve, info);
    this.backLedMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x000000 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 8), this.backLedMat);
    led.position.copy(P(-32, y0 + 55, hMid + 18));
    bg.add(valve, led);

    this.backStage2 = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 1, 16), MAT.alu);
    this.backStage2.rotation.x = Math.PI / 2;
    tag(this.backStage2, info);
    this.backRod = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 1, 16), MAT.chrome);
    this.backRod.rotation.x = Math.PI / 2;
    tag(this.backRod, info);
    bg.add(this.backStage2, this.backRod);

    this.backJaw = makeUJaw(-1, info);
    bg.add(this.backJaw);

    this.group.add(bg);
  }

  _buildBarrierCylinder() {
    const fg = new THREE.Group();
    const x0 = BOX_CLAMP.barrierBodyStartX; // +100
    const x1 = BOX_CLAMP.barrierBodyEndX;   // +305
    const bodyLen = x1 - x0;                // 205 mm
    const by = BOX_CLAMP.barrierY;          // -74
    const hMid = BOX_CLAMP.frontRaiseH;     // 13

    const info = {
      title: 'Front Straight Barrier Cylinder (CYL-2)',
      text: 'Simple tabletop-mounted pneumatic stop cylinder (rotated 90° along X). Extends a straight barrier across the box front during filling and retracts clear to the right before ejection.',
      live: () => `Phase: ${this._liveState.phase} · Barrier: ${this._liveState.clamped ? 'CLOSED' : 'OPEN'}`,
    };

    // Flat mounting baseplate bolted directly on top of the table
    const mount = new THREE.Mesh(new THREE.BoxGeometry(bodyLen + 10, 6, 48), MAT.darkSteel);
    mount.position.copy(P((x0 + x1) / 2, by, 3));
    tag(mount, info);
    fg.add(mount);

    // Horizontal pneumatic cylinder barrel aligned along X
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, bodyLen - 16, 18), MAT.barrel);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.copy(P((x0 + x1) / 2, by, hMid + 3));
    tag(barrel, info);
    fg.add(barrel);

    // Left & right cylinder end caps + brass air fittings
    for (const cx of [x0 + 6, x1 - 6]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(12, 28, 32), MAT.endCap);
      cap.position.copy(P(cx, by, hMid + 3));
      tag(cap, info);
      const fit = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 10, 10), MAT.brass);
      fit.position.copy(P(cx, by - 10, hMid + 20));
      fg.add(cap, fit);
    }

    // Solenoid valve & status LED mounted neatly on front side of barrel
    const valve = new THREE.Mesh(new THREE.BoxGeometry(28, 18, 16), MAT.valve);
    valve.position.copy(P(x0 + 48, by - 24, hMid + 1));
    tag(valve, info);
    this.barrierLedMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x000000 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 8), this.barrierLedMat);
    led.position.copy(P(x0 + 48, by - 24, hMid + 13));
    fg.add(valve, led);

    // Straight extending barrier bar (scales cleanly from cylinder face x0 out to barrierTipX)
    this.barrierBar = new THREE.Mesh(
      new THREE.BoxGeometry(1, BOX_CLAMP.barrierHeight, BOX_CLAMP.barrierThick),
      MAT.jaw
    );
    tag(this.barrierBar, info);
    fg.add(this.barrierBar);

    // Rubber bumper strip along the +planY face of the barrier bar
    this.barrierPad = new THREE.Mesh(
      new THREE.BoxGeometry(1, BOX_CLAMP.barrierHeight - 4, 2.5),
      MAT.pad
    );
    tag(this.barrierPad, info);
    fg.add(this.barrierPad);

    // Yellow safety end-cap at the moving tip of the barrier
    this.barrierTip = new THREE.Mesh(
      new THREE.BoxGeometry(6, BOX_CLAMP.barrierHeight + 2, BOX_CLAMP.barrierThick + 2),
      MAT.yellow
    );
    tag(this.barrierTip, info);
    fg.add(this.barrierTip);

    this.group.add(fg);
  }

  /** Apply computed kinematic state to all 3D meshes. */
  apply(sw, { air = true, stock = BOX_STORE.capacity } = {}) {
    this._liveState = { phase: sw.phase, stock, clamped: sw.clamped };

    // 1. Under-table elevator plate, stacked empty boxes & CYL-3 rod
    this.elevatorPlate.position.set(0, sw.plateH, 0);
    for (let i = 0; i < this.stackBoxes.length; i++) {
      this.stackBoxes[i].visible = i < sw.visibleStackCount;
    }

    const rodLen = Math.max(4, sw.plateH - 8 - this.lifterRodTopY);
    const rodMidY = this.lifterRodTopY + rodLen / 2;
    this.lifterRod.scale.set(1, rodLen, 1);
    this.lifterRod.position.set(0, rodMidY, 0);
    for (const gr of this.lifterGuideRods) {
      gr.scale.set(1, rodLen, 1);
      gr.position.y = rodMidY;
    }

    // 2. Back telescopic pusher cylinder (CYL-1) & ] jaw
    const hMid = BOX_CLAMP.frontRaiseH;
    this.backJaw.position.copy(P(0, sw.backJawY, hMid));

    const barrelFrontY = BOX_CLAMP.backBodyStartY;
    const jawBackY = sw.backJawY + BOX_CLAMP.jawThick;
    const totalExt = Math.max(4, barrelFrontY - jawBackY);
    const stage2Ext = Math.min(totalExt * 0.55, 310);
    const stage2TipY = barrelFrontY - stage2Ext;

    this.backStage2.scale.set(1, Math.max(4, stage2Ext), 1);
    this.backStage2.position.copy(P(0, (barrelFrontY + stage2TipY) / 2, hMid + 2));

    const innerLen = Math.max(4, stage2TipY - jawBackY + 12);
    this.backRod.scale.set(1, innerLen, 1);
    this.backRod.position.copy(P(0, (stage2TipY + jawBackY) / 2, hMid + 2));

    // 3. Side-mounted straight barrier cylinder (CYL-2) along X
    const barStartX = BOX_CLAMP.barrierBodyStartX;
    const barLen = Math.max(12, barStartX - sw.barrierTipX);
    const barMidX = (barStartX + sw.barrierTipX) / 2;
    const by = BOX_CLAMP.barrierY;

    this.barrierBar.scale.set(barLen, 1, 1);
    this.barrierBar.position.copy(P(barMidX, by, hMid));

    this.barrierPad.scale.set(Math.max(4, barLen - 8), 1, 1);
    this.barrierPad.position.copy(P(barMidX, by + BOX_CLAMP.barrierThick / 2 + 1.25, hMid));

    this.barrierTip.position.copy(P(sw.barrierTipX - 3, by, hMid));

    // 4. Pneumatic solenoid LEDs
    const ledOn = air ? 0x00c8ff : 0x000000;
    const clampOn = air ? 0x22c55e : 0x000000;
    this.lifterLedMat.emissive.setHex(sw.lifterActive ? ledOn : 0x000000);
    this.backLedMat.emissive.setHex(sw.pusherActive ? ledOn : (sw.clamped ? clampOn : 0x000000));
    this.barrierLedMat.emissive.setHex(sw.barrierActive ? (sw.clamped ? clampOn : ledOn) : 0x000000);
  }
}
