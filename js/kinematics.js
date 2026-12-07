// Biglide (2-link, 2-carriage) kinematics on a straight rail along x.
// Rail at y = rail.railY. Both links have length L and meet at the tip.
import { LINK_LENGTH, CARRIAGE_LIMIT, MIN_SPREAD } from './config.js';

// Inverse kinematics: tip (x, y) -> carriage positions x1 < x2, or null if unreachable.
export function ik(tip, rail, L = LINK_LENGTH) {
  const dy = tip.y - rail.railY;
  const s = L * L - dy * dy;
  if (s <= 0) return null;
  const d = Math.sqrt(s);
  const x1 = tip.x - d, x2 = tip.x + d;
  if (x1 < -CARRIAGE_LIMIT || x2 > CARRIAGE_LIMIT) return null;
  if (x2 - x1 < MIN_SPREAD) return null;
  return { x1, x2 };
}

// Forward kinematics: carriages -> tip. The tip is always on the table side of the rail.
export function fk(x1, x2, rail, L = LINK_LENGTH) {
  const half = (x2 - x1) / 2;
  const s = L * L - half * half;
  if (s < 0) return null;
  const towardTable = rail.railY > 0 ? -1 : 1;
  return { x: (x1 + x2) / 2, y: rail.railY + towardTable * Math.sqrt(s) };
}

export function reachable(tip, rail) {
  return ik(tip, rail) !== null;
}
