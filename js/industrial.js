// Industrial cell hardware:
// - Interactive 3D operator push-button pedestal (Start, Stop, Reset/Replace, latching E-Stop)
// - Live 3-colour Andon stack light tower (Green / Amber / Red)
// - Overhead machine-vision camera gantry (2 industrial cameras + LED ring lights)
// - PLC electrical control cabinet with DIN rails, PLC CPU, 4 servo drives & clickable hinged door
import * as THREE from 'three';
import { TABLE, SHELF } from './config.js';
import { P } from './robot.js';

function tag(mesh, info, action = null) {
  mesh.userData.info = info;
  if (action) mesh.userData.action = action;
  return mesh;
}

const MAT = {
  alu: new THREE.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 0.7, roughness: 0.35 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x262f3d, metalness: 0.5, roughness: 0.55 }),
  cabBody: new THREE.MeshStandardMaterial({ color: 0x7b8794, metalness: 0.35, roughness: 0.55 }),
  cabDoor: new THREE.MeshStandardMaterial({ color: 0x8d99a6, metalness: 0.35, roughness: 0.5 }),
  backplate: new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.4, roughness: 0.6 }),
  dinRail: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.3 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xdbe2ea, metalness: 0.9, roughness: 0.15 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 }),
  black: new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.6, metalness: 0.3 }),
  plc: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.25 }),
  drive: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 }),
  psu: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.5 }),
  cam: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.4, metalness: 0.5 }),
  ringLed: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdbeafe, emissiveIntensity: 0.9 }),
};

export class IndustrialCell {
  constructor() {
    this.group = new THREE.Group();
    this._buildOperatorConsole();
    this._buildStackLight();
    this._buildVisionGantry();
    this._buildPlcCabinet();
  }

  _buildOperatorConsole() {
    const cg = new THREE.Group();
    // Place front-right of the output shelf, facing the operator
    cg.position.copy(P(720, SHELF.y - 30, 0));

    // Pedestal column down to floor + base plate
    const colH = TABLE.legHeight + 40;
    const col = new THREE.Mesh(new THREE.BoxGeometry(58, colH, 58), MAT.darkSteel);
    col.position.y = -TABLE.legHeight + colH / 2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(170, 14, 170), MAT.darkSteel);
    base.position.y = -TABLE.legHeight + 7;
    cg.add(col, base);

    // Angled control box
    const head = new THREE.Group();
    head.position.set(0, 65, 0);
    head.rotation.x = 0.52; // tilted toward front operator
    const box = new THREE.Mesh(new THREE.BoxGeometry(270, 48, 130), MAT.darkSteel);
    tag(box, { title: 'Operator Control Console', text: 'Local push-button station: click the 3D Start, Stop, Reset/Replace, or E-Stop buttons directly.' });
    const face = new THREE.Mesh(new THREE.BoxGeometry(256, 6, 116), MAT.cabBody);
    face.position.y = 25;
    head.add(box, face);

    // Push buttons along top face (y = 28)
    const mkBtn = (x, z, color, label, info, action) => {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(18, 20, 6, 20), MAT.black);
      bezel.position.set(x, 30, z);
      const capMat = new THREE.MeshStandardMaterial({ color, emissive: 0x000000, roughness: 0.35 });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 12, 20), capMat);
      cap.position.set(x, 36, z);
      tag(bezel, info, action); tag(cap, info, action);
      head.add(bezel, cap);
      return { cap, mat: capMat };
    };

    this.btnStart = mkBtn(-92, 16, 0x22c55e, 'START',
      { title: 'START Push Button (3D interactive)', text: 'Green illuminated momentary push button. Click to start or resume sorting.' }, 'start');
    this.btnStop = mkBtn(-36, 16, 0xef4444, 'STOP',
      { title: 'STOP Push Button (3D interactive)', text: 'Red stop push button. Click to pause the sorting cycle.' }, 'stop');
    this.btnReset = mkBtn(20, 16, 0xf59e0b, 'RESET / REPLACE',
      { title: 'RESET / REPLACE BOX Button (3D interactive)', text: 'Amber illuminated button. Click to replace a full box or reset an E-Stop.' }, 'reset');
    this._btnPress = { start: 0, stop: 0, reset: 0 };

    // Latching Red Mushroom E-STOP on yellow bezel
    const eBezel = new THREE.Mesh(new THREE.CylinderGeometry(28, 30, 6, 24), MAT.yellow);
    eBezel.position.set(88, 30, 8);
    const eStem = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 18, 16), MAT.black);
    eStem.position.set(88, 38, 8);
    this.eStopMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x000000, roughness: 0.3 });
    this.eStopCap = new THREE.Mesh(new THREE.CylinderGeometry(25, 21, 14, 24), this.eStopMat);
    this.eStopCap.position.set(88, 50, 8);
    const eInfo = { title: 'EMERGENCY STOP (E-STOP, 3D interactive)', text: 'Latching mushroom E-Stop (ISO 13850). Click to latch/halt both arms (4 servos) and cut vacuum pumps; click again to twist-release.' };
    tag(eBezel, eInfo, 'estop'); tag(eStem, eInfo, 'estop'); tag(this.eStopCap, eInfo, 'estop');
    head.add(eBezel, eStem, this.eStopCap);

    // Key selector switch (AUTO / MANUAL) — 3D interactive
    const keyBase = new THREE.Mesh(new THREE.CylinderGeometry(13, 14, 8, 16), MAT.black);
    keyBase.position.set(-92, 31, -30);
    this.keyTab = new THREE.Mesh(new THREE.BoxGeometry(5, 16, 20), MAT.chrome);
    this.keyTab.position.set(-92, 41, -30);
    this.keyTab.rotation.y = -0.55;
    this.modeLedMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, roughness: 0.3 });
    const modeLed = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 4, 14), this.modeLedMat);
    modeLed.position.set(-64, 30, -30);
    this.keyInfo = {
      title: 'Mode Selector (AUTO / MANUAL, 3D interactive)',
      text: 'Keyed selector switch currently set to MANUAL mode. Click to toggle automatic box replacement.',
    };
    tag(keyBase, this.keyInfo, 'mode');
    tag(this.keyTab, this.keyInfo, 'mode');
    tag(modeLed, this.keyInfo, 'mode');
    head.add(keyBase, this.keyTab, modeLed);

    cg.add(head);

    this.group.add(cg);
  }

  _buildStackLight() {
    const sg = new THREE.Group();
    sg.position.copy(P(975, 455, 0));

    const base = new THREE.Mesh(new THREE.CylinderGeometry(28, 34, 24, 18), MAT.darkSteel);
    base.position.y = 12;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 520, 14), MAT.chrome);
    pole.position.y = 280;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 14, 20), MAT.black);
    cap.position.y = 690;

    const mkSeg = (y, hex, name) => {
      const mat = new THREE.MeshStandardMaterial({ color: hex, emissive: 0x000000, transparent: true, opacity: 0.9, roughness: 0.25 });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, 46, 20), mat);
      m.position.y = y;
      tag(m, { title: `Andon Stack Light (${name})`, text: '3-colour industrial status tower: Green = Running, Amber = Idle / Box full, Red flashing = E-Stop active.' });
      sg.add(m);
      return mat;
    };
    this.ledGreen = mkSeg(565, 0x166534, 'Green');
    this.ledAmber = mkSeg(614, 0x92400e, 'Amber');
    this.ledRed   = mkSeg(663, 0x991b1b, 'Red');

    sg.add(base, pole, cap);
    this.group.add(sg);
  }

  _buildVisionGantry() {
    const vg = new THREE.Group();
    const archH = 660;

    // Two side columns bolted at table left/right edges (x = +/-990, y = 0)
    for (const sx of [-990, 990]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(44, archH, 44), MAT.alu);
      col.position.copy(P(sx, 0, archH / 2));
      tag(col, { title: 'Vision Gantry Column', text: '45×45 mm extruded aluminium support column for the overhead machine-vision cameras.' });
      vg.add(col);
    }

    // Overhead bridge beam spanning across trays
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2024, 44, 44), MAT.alu);
    beam.position.copy(P(0, 0, archH));
    tag(beam, { title: 'Machine-Vision Gantry Bridge', text: 'Rigid overhead bridge holding two calibrated industrial cameras that detect the 30–45 random chocolates on the trays.' });
    vg.add(beam);

    // 2 Industrial Machine-Vision Cameras + LED Ring Lights (left trays & right trays)
    for (const [cx, name, traysTxt] of [[-605, 'CAM-L', 'Red & Blue'], [605, 'CAM-R', 'Green & Purple']]) {
      const cam = new THREE.Group();
      cam.position.copy(P(cx, 0, archH - 44));
      const body = new THREE.Mesh(new THREE.BoxGeometry(48, 62, 48), MAT.cam);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 26, 16), MAT.black);
      lens.position.y = -42;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(28, 6, 10, 24), MAT.ringLed);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -46;
      const cInfo = {
        title: `Machine-Vision Camera ${name} (${traysTxt} trays)`,
        text: `5 MP industrial area-scan camera with white LED ring light. Detects the exact (x, y) coordinates of randomly scattered chocolates in the ${traysTxt} trays.`,
      };
      tag(body, cInfo); tag(lens, cInfo); tag(ring, cInfo);
      cam.add(body, lens, ring);
      vg.add(cam);
    }

    this.group.add(vg);
  }

  _buildPlcCabinet() {
    const cab = new THREE.Group();
    // Mounted centered at the back of the table facing outward (-Z) so the hinged door swings open freely
    cab.position.set(0, -TABLE.thickness - 260, -370);
    cab.rotation.y = Math.PI;

    const W = 540, H = 440, D = 260, t = 12;
    const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, t), MAT.cabBody);
    back.position.z = -D / 2;
    const top = new THREE.Mesh(new THREE.BoxGeometry(W, t, D), MAT.cabBody);
    top.position.y = H / 2;
    const bot = new THREE.Mesh(new THREE.BoxGeometry(W, t, D), MAT.cabBody);
    bot.position.y = -H / 2;
    const left = new THREE.Mesh(new THREE.BoxGeometry(t, H, D), MAT.cabBody);
    left.position.x = -W / 2;
    const right = new THREE.Mesh(new THREE.BoxGeometry(t, H, D), MAT.cabBody);
    right.position.x = W / 2;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(W - 36, H - 36, 6), MAT.backplate);
    plate.position.z = -D / 2 + 12;

    const cabInfo = { title: 'PLC Electrical Control Cabinet', text: 'IP54 steel control enclosure mounted on the back of the table housing the PLC CPU, 4 servo drives (M1A–M2B), 24 V DC PSU, and safety relay. Click the door to swing it open/closed.' };
    for (const m of [back, top, bot, left, right]) { tag(m, cabInfo); cab.add(m); }
    cab.add(plate);

    // 2 DIN rails
    for (const ry of [95, -80]) {
      const dr = new THREE.Mesh(new THREE.BoxGeometry(W - 60, 16, 10), MAT.dinRail);
      dr.position.set(0, ry, -D / 2 + 20);
      cab.add(dr);
    }

    // Top row: PLC CPU + 24 V PSU + Safety Relay
    const plc = new THREE.Mesh(new THREE.BoxGeometry(110, 110, 75), MAT.plc);
    plc.position.set(-165, 95, -D / 2 + 56);
    tag(plc, { title: 'Industrial PLC Controller', text: 'Main motion PLC coordinating both biglide arms (R1 & R2), box-zone interlock, vacuum pump control, and operator console I/O.' });
    this.plcLedMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a });
    const plcLed = new THREE.Mesh(new THREE.BoxGeometry(14, 14, 6), this.plcLedMat);
    plcLed.position.set(-165, 130, -D / 2 + 96);

    const psu = new THREE.Mesh(new THREE.BoxGeometry(90, 110, 80), MAT.psu);
    psu.position.set(-40, 95, -D / 2 + 58);
    tag(psu, { title: '24 V DC Power Supply (20 A)', text: 'Regulated 24 V DC DIN-rail PSU powering the PLC, 2 dedicated vacuum pumps (VP1–VP2), solenoid valves, and sensors.' });

    const safety = new THREE.Mesh(new THREE.BoxGeometry(52, 100, 72), MAT.yellow);
    safety.position.set(55, 95, -D / 2 + 54);
    tag(safety, { title: 'Safety Relay (ISO 13849 Cat. 4)', text: 'Dual-channel E-Stop safety relay that cuts Safe Torque Off (STO) to all 4 servo drives and disables vacuum pumps on E-Stop.' });

    cab.add(plc, plcLed, psu, safety);

    // Bottom row: 4 Servo Drives (M1A..M2B)
    this.driveLeds = [];
    const driveNames = ['M1A', 'M1B', 'M2A', 'M2B'];
    driveNames.forEach((dn, i) => {
      const dx = -135 + i * 90;
      const drv = new THREE.Mesh(new THREE.BoxGeometry(56, 130, 88), MAT.drive);
      drv.position.set(dx, -80, -D / 2 + 62);
      tag(drv, { title: `Servo Drive ${dn}`, text: `EtherCAT closed-loop servo amplifier driving axis ${dn} with Safe Torque Off (STO).` });
      const ledMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a });
      const led = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 6), ledMat);
      led.position.set(dx, -30, -D / 2 + 108);
      this.driveLeds.push(ledMat);
      cab.add(drv, led);
    });

    // Hinged front door with handle, hinges & yellow high-voltage badge (click to open/close)
    this.doorOpen = false;
    this.doorAngle = 0;
    this.doorPivot = new THREE.Group();
    this.doorPivot.position.set(-W / 2 + 4, 0, D / 2);

    // 2 visible hinge knuckles on the left edge
    for (const hy of [-140, 140]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 36, 12), MAT.black);
      hinge.position.set(0, hy, 4);
      this.doorPivot.add(hinge);
    }

    const doorInfo = {
      title: 'PLC Cabinet Door (3D interactive)',
      text: 'Click the cabinet door or handle to smoothly swing it open or closed and inspect the PLC CPU, 24 V PSU, safety relay, and 4 servo drives (M1A–M2B).',
    };
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(W - 8, H - 8, 10), MAT.cabDoor);
    doorMesh.position.set((W - 8) / 2, 0, 0);
    tag(doorMesh, doorInfo, 'toggleCabinetDoor');

    const handle = new THREE.Mesh(new THREE.BoxGeometry(16, 76, 22), MAT.black);
    handle.position.set(W - 46, 0, 12);
    tag(handle, doorInfo, 'toggleCabinetDoor');

    const hvBadge = new THREE.Mesh(new THREE.CircleGeometry(34, 3), MAT.yellow);
    hvBadge.rotation.z = Math.PI / 6;
    hvBadge.position.set(W / 2 - 144, 80, 7);
    tag(hvBadge, doorInfo, 'toggleCabinetDoor');

    this.doorPivot.add(doorMesh, handle, hvBadge);
    cab.add(this.doorPivot);

    this.group.add(cab);
  }

  setCabinetDoorOpen(open) {
    this.doorOpen = !!open;
  }

  triggerButtonPress(name) {
    if (name in this._btnPress) this._btnPress[name] = 0.16;
  }

  setCabinetDoorVisible(v) {
    this.doorOpen = !v;
    this.doorAngle = this.doorOpen ? -2.0 : 0;
    this.doorPivot.rotation.y = this.doorAngle;
  }

  update({ mode, playing, eStop, timeSec, dt = 0, autoSwap = false, conveyorPaused = false }) {
    // Smoothly swing hinged PLC cabinet door open (-115°) or closed (0°)
    const targetAngle = this.doorOpen ? -2.0 : 0;
    if (Math.abs(this.doorAngle - targetAngle) > 1e-4) {
      const step = Math.max(dt, 0.016) * 6.5;
      const diff = targetAngle - this.doorAngle;
      this.doorAngle += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
      this.doorPivot.rotation.y = this.doorAngle;
    }
    const blinkFast = Math.floor(timeSec * 4) % 2 === 0;
    const blinkSlow = Math.floor(timeSec * 1.8) % 2 === 0;

    // Mode selector key angle & indicator LED (Green = AUTO, Amber = MANUAL)
    this.keyTab.rotation.y = autoSwap ? 0.55 : -0.55;
    this.modeLedMat.color.setHex(autoSwap ? 0x22c55e : 0xf59e0b);
    this.modeLedMat.emissive.setHex(autoSwap ? 0x16a34a : 0xd97706);
    this.keyInfo.text = autoSwap
      ? 'Keyed selector switch set to AUTO mode — completed boxes are automatically pushed onto the conveyor and replaced from the under-table box store. Click to switch to MANUAL.'
      : 'Keyed selector switch set to MANUAL mode — click "Replace box" or the amber RESET button when a box is full. Click to switch to AUTO.';

    // Stack light
    const gOn = !eStop && !conveyorPaused && (playing || mode === 'swapping');
    const aOn = !eStop && !gOn && ((mode === 'boxFull' || conveyorPaused) ? blinkSlow : true);
    const rOn = eStop && blinkFast;
    this.ledGreen.emissive.setHex(gOn ? 0x22c55e : 0x000000);
    this.ledAmber.emissive.setHex(aOn ? 0xf59e0b : 0x000000);
    this.ledRed.emissive.setHex(rOn ? 0xef4444 : 0x000000);

    // Operator console buttons + physical push-in feedback
    const stepBtn = (key, btn) => {
      if (this._btnPress[key] > 0) this._btnPress[key] = Math.max(0, this._btnPress[key] - Math.max(dt, 0.016));
      btn.cap.position.y = this._btnPress[key] > 0 ? 31.5 : 36;
    };
    stepBtn('start', this.btnStart);
    stepBtn('stop', this.btnStop);
    stepBtn('reset', this.btnReset);

    this.btnStart.mat.emissive.setHex(gOn ? 0x16a34a : 0x000000);
    this.btnStop.mat.emissive.setHex(!gOn && !eStop ? 0x7f1d1d : 0x000000);
    this.btnReset.mat.emissive.setHex((mode === 'boxFull' || eStop) && blinkSlow ? 0xd97706 : 0x000000);
    this.eStopCap.position.y = eStop ? 41 : 50;
    this.eStopMat.emissive.setHex(eStop && blinkFast ? 0xef4444 : 0x000000);

    // Cabinet PLC + 4 servo drive LEDs
    this.plcLedMat.color.setHex(eStop ? 0xef4444 : 0x22c55e);
    this.plcLedMat.emissive.setHex(eStop ? 0xdc2626 : 0x16a34a);
    for (const m of this.driveLeds) {
      m.color.setHex(eStop ? 0xef4444 : 0x22c55e);
      m.emissive.setHex(eStop ? 0xb91c1c : 0x16a34a);
    }
  }
}
