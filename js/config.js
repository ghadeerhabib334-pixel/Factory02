// All dimensions in millimetres, times in seconds.
// Plan coordinates: x = along the table (left -> right), y = across the table
// (positive = "top" of the sketch / back of the table), h = height above table top.

export const COLORS = ['red', 'blue', 'green', 'purple'];

export const COLOR_HEX = {
  red: 0xe0524f,
  blue: 0x4f8fe0,
  green: 0x56b85a,
  purple: 0x9a62c9,
};

export const TABLE = { length: 2060, width: 1000, thickness: 40, legHeight: 760 };

// Chocolate (round praline)
export const CHOC = { diameter: 28, height: 14 };

// Large trays matching 1.png proportions: 30..45 randomly scattered chocolates per tray
export const TRAY = {
  sizeX: 250, sizeY: 620, wall: 20, floor: 5,
  margin: 26,     // minimum distance from tray outer edge to chocolate centre
  minGap: 34,     // minimum centre-to-centre distance between chocolates (diameter 28 + 6 mm gap)
};
export const TRAY_X = { red: -760, blue: -450, green: 450, purple: 760 };
export const TRAY_COUNT = { min: 30, max: 45 };
export const MAX_PIECES_PER_TRAY = TRAY_COUNT.max;

// 3x3 box in the middle of the table
export const BOX = { pitch: 40, size: 132, wall: 25, floor: 5, center: { x: 0, y: 0 } };
// Only one tool may be inside this circle at any time (box mutex).
export const BOX_ZONE_RADIUS = 110;

// Output conveyor belt along the front of the table (operator collects boxes manually)
export const CONVEYOR = {
  y: -620,          // plan y (in front of the bottom rails at -470)
  xMin: -580,       // left (operator collection / discharge) end
  xMax: 240,        // right (infeed) end
  width: 190,       // belt + frame depth along Y
  beltSpeed: 220,   // mm/s belt transport speed
  pitchX: 165,      // spacing between queued boxes on the conveyor
  slot0X: -460,     // frontmost operator collection slot
  maxBeforePause: 3,// machine auto-pauses when > 3 boxes are on the conveyor
};

// Alias kept for compatibility with console positioning
export const SHELF = {
  maxVisible: 5,
  y: CONVEYOR.y,
  pitchX: CONVEYOR.pitchX,
};

// Under-table empty box magazine & vertical push-up lifter
export const BOX_STORE = {
  capacity: 8,        // max spare empty 3x3 boxes stacked under the table
  aperture: 144,      // square tabletop opening (mm) around the 132x132 box
  stackPitch: 28,     // vertical pitch per stacked box (25 mm wall + 3 mm clearance)
  stagingTopH: -44,   // height of topmost stored box's top edge at rest (4 mm under tabletop bottom)
  lifterBaseH: -760,  // floor level (matches -TABLE.legHeight)
  lifterBodyH: 390,   // pneumatic lift cylinder barrel height
};

// Tabletop back pusher cylinder (CYL-1) & 90°-rotated straight barrier cylinder (CYL-2)
export const BOX_CLAMP = {
  jawHeight: 22,      // jaw & barrier height (mm), sits at h = 2..24 mm (below TOOL.cupUp = 79 mm)
  jawThick: 10,       // U-jaw backplate & arm thickness
  jawArmLen: 36,      // inward return arm length on CYL-1
  backHomeY: 125,     // retracted position of back jaw face (clear of aperture y = +72)
  backBodyStartY: 150,// front face of back cylinder fixed barrel
  backBodyEndY: 495,  // rear face of back cylinder fixed barrel
  barrierY: -74,      // plan Y center of CYL-2 straight barrier (touches box front at y = -66)
  barrierHeight: 22,  // barrier height (mm)
  barrierThick: 12,   // barrier thickness along Y (mm)
  barrierClosedTipX: -68,  // extended tip X when blocking the box (spans +100..-68 across box)
  barrierOpenTipX: 82,     // retracted tip X when open (16 mm clear of box edge +66)
  barrierBodyStartX: 100,  // left face of CYL-2 fixed barrel mounted on flat tabletop
  barrierBodyEndX: 305,    // right face of CYL-2 fixed barrel (20 mm clear of Green tray at +325)
  frontRaiseH: 13,    // center height above tabletop
  swapDuration: 3.0,  // total pneumatic swap duration (s)
  refillLiftDuration: 1.1, // push-up + clamp duration when refilling an empty table
};

// Pneumatic tool
export const TOOL = {
  cupDown: BOX.floor + CHOC.height,    // cup bottom height when Z is extended (touching a chocolate)
  stroke: 60,                          // Z stroke
  bodyBottom: 140,                     // cylinder body bottom height
  columnRadius: 18,                    // used for collision checks
};
TOOL.cupUp = TOOL.cupDown + TOOL.stroke;

export const LINK_LENGTH = 580;
export const RAIL_HALF_LENGTH = 1500;  // compact rails for 4-quadrant workspaces (2.png)
export const CARRIAGE_LIMIT = 1460;
export const MIN_SPREAD = 120;         // min distance between the two carriages of a robot (singularity guard)

// 4 quadrant workspaces matching 2.png: each robot owns one quadrant (2 half-trays) + the central 3x3 box
export const ROBOTS = [
  { id: 'R1', name: 'Robot 1 (top-left)',     accent: 0x56b85a, homeX: -600, railY:  470, h: 310, side: 'top',    rail: 'outer',
    quadrant: { xMin: -900, xMax:  80, yMin: -65, yMax:  325 }, colors: ['red', 'blue'],     ySign:  1,
    wait: { x: -200, y:  75 }, park: { x: -600, y:  240 } },
  { id: 'R2', name: 'Robot 2 (top-right)',    accent: 0x4f8fe0, homeX:  600, railY:  400, h: 250, side: 'top',    rail: 'inner',
    quadrant: { xMin:  -80, xMax: 900, yMin: -65, yMax:  325 }, colors: ['green', 'purple'], ySign:  1,
    wait: { x:  200, y:  75 }, park: { x:  600, y:  240 } },
  { id: 'R3', name: 'Robot 3 (bottom-left)',  accent: 0xe0524f, homeX: -600, railY: -400, h: 250, side: 'bottom', rail: 'inner',
    quadrant: { xMin: -900, xMax:  80, yMin: -325, yMax:  65 }, colors: ['red', 'blue'],     ySign: -1,
    wait: { x: -200, y: -75 }, park: { x: -600, y: -240 } },
  { id: 'R4', name: 'Robot 4 (bottom-right)', accent: 0x9a62c9, homeX:  600, railY: -470, h: 310, side: 'bottom', rail: 'outer',
    quadrant: { xMin:  -80, xMax: 900, yMin: -325, yMax:  65 }, colors: ['green', 'purple'], ySign: -1,
    wait: { x:  200, y: -75 }, park: { x:  600, y: -240 } },
];

export const MOTION = {
  vmax: 2200,     // mm/s tool-tip speed in XY
  accel: 14000,   // mm/s^2
  zTime: 0.10,    // Z cylinder stroke time (each way)
  vacTime: 0.07,  // vacuum build-up until B1 (vacuum switch) confirms grip
  blowTime: 0.05, // blow-off pulse
  settle: 0.02,   // short settle before Z down
};

export const STORAGE_KEY = 'chocoPattern';
