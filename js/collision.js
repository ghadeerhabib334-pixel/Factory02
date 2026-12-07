// Plan-view collision geometry shared by the planner and the tests.
// Same-height robots: links vs links and tool vs tool.
// Different heights: the higher robot's vertical tool column passes through
// the lower robot's link plane, so check high tool vs low links (+ tool vs tool).
import { ROBOTS, TOOL } from './config.js';

export const LINK_HALF_WIDTH = 10;
export const CLEARANCE = 15;

export function segDist(p, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const L2 = vx * vx + vy * vy;
  let u = L2 ? ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2 : 0;
  u = Math.max(0, Math.min(1, u));
  return Math.hypot(p.x - (a.x + u * vx), p.y - (a.y + u * vy));
}

export function segSegDist(a, b, c, d) {
  const cr = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  if (cr(c, d, a) * cr(c, d, b) < 0 && cr(a, b, c) * cr(a, b, d) < 0) return 0;
  return Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
}

function links(def, s) {
  const tip = { x: s.x, y: s.y };
  return [[{ x: s.x1, y: def.railY }, tip], [{ x: s.x2, y: def.railY }, tip]];
}

/** Minimum free gap (mm) between robots A and B in poses a, b ({x,y,x1,x2}). */
export function pairGap(A, a, B, b) {
  let g = Math.hypot(a.x - b.x, a.y - b.y) - 2 * TOOL.columnRadius;
  if (A.h === B.h) {
    for (const la of links(A, a)) for (const lb of links(B, b))
      g = Math.min(g, segSegDist(la[0], la[1], lb[0], lb[1]) - 2 * LINK_HALF_WIDTH);
  } else {
    const [hs, lo, ls] = A.h > B.h ? [a, B, b] : [b, A, a];
    for (const l of links(lo, ls))
      g = Math.min(g, segDist(hs, l[0], l[1]) - TOOL.columnRadius - LINK_HALF_WIDTH);
  }
  return g;
}

export const robotDef = id => ROBOTS.find(r => r.id === id);
