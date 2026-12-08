// Collision: oriented boxes + circles in a spatial hash. Each shape spans heights y0..h.
// Anything whose top is within STEP of your feet is a floor you can step onto; anything higher blocks,
// unless it starts above your head. `nf` shapes (ponds) block at any height and are never a floor.
const CS = 40, cells = new Map(), EMPTY = [];
export const STEP = .55, HEAD = 1.75;
const key = (cx, cz) => cx * 8192 + cz;
function ins(o, x, z, rad) {
  for (let cx = Math.floor((x - rad) / CS); cx <= Math.floor((x + rad) / CS); cx++)
    for (let cz = Math.floor((z - rad) / CS); cz <= Math.floor((z + rad) / CS); cz++) {
      const k = key(cx, cz); let a = cells.get(k); if (!a) cells.set(k, a = []); a.push(o);
    }
}
export function addBox(x, z, w, d, ry = 0, h = 60, y0 = 0, nf = false) {
  ins({ x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), h, y0, nf }, x, z, Math.hypot(w, d) / 2 + 1.5);
}
export function addCirc(x, z, r, h = 60, y0 = 0, nf = false) { ins({ x, z, r, h, y0, nf }, x, z, r + 1.5); }
// Landmarks added after the city was laid out (metro.js, quest.js) stand where seeded houses stood. Everything placed while the city
// is built looks for walls (props, crowds), and some of it draws random numbers as it goes, so it must see the city as it was:
// the replaced houses stay solid as ghosts, and the new buildings' own shapes wait (late). settle(), once everything is built,
// takes the ghosts away and adds the waiting shapes.
const LATE = [];
export function ghostBox(x, z, w, d, ry = 0, h = 60, y0 = 0, nf = false) { ins({ x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), h, y0, nf, ghost: true }, x, z, Math.hypot(w, d) / 2 + 1.5); }
export function ghostCirc(x, z, r, h = 60, y0 = 0, nf = false) { ins({ x, z, r, h, y0, nf, ghost: true }, x, z, r + 1.5); }
export const late = f => LATE.push(f);
export function settle() { for (const a of cells.values()) for (let i = a.length - 1; i >= 0; i--) if (a[i].ghost) a.splice(i, 1); for (const f of LATE.splice(0)) f(); }
export const near = (x, z) => cells.get(key(Math.floor(x / CS), Math.floor(z / CS))) || EMPTY;

// does a shape stop a body whose feet are at y?
const blocks = (o, y) => o.y0 < y + HEAD && (o.nf || o.h > y + STEP);
// how far a circle (x, z, rad) overlaps a shape: > 0 means touching
function over(o, x, z, rad) {
  const dx = x - o.x, dz = z - o.z;
  if (o.r !== undefined) return o.r + rad - Math.hypot(dx, dz);
  const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
  return Math.min(o.hw + rad - Math.abs(lx), o.hd + rad - Math.abs(lz));
}

// push point p {x,z} out of every shape that blocks at feet height y (rad = body radius)
export function resolve(p, rad, y = 0) {
  for (const o of near(p.x, p.z)) {
    if (!blocks(o, y)) continue;
    const dx = p.x - o.x, dz = p.z - o.z;
    if (o.r !== undefined) {
      const d = Math.hypot(dx, dz), m = o.r + rad;
      if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; }
      continue;
    }
    let lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
    const px = o.hw + rad - Math.abs(lx), pz = o.hd + rad - Math.abs(lz);
    if (px > 0 && pz > 0) {
      if (px < pz) lx = Math.sign(lx || 1) * (o.hw + rad); else lz = Math.sign(lz || 1) * (o.hd + rad);
      p.x = o.x + lx * o.c + lz * o.s; p.z = o.z - lx * o.s + lz * o.c;
    }
  }
}
// would a body of radius rad standing at (x, z) with feet at y touch something it cannot step onto?
export function hits(x, z, rad, y = 0) {
  for (const o of near(x, z)) if (blocks(o, y) && over(o, x, z, rad) > 0) return true;
  return false;
}
// the height of the floor under (x, z) for feet at y: the highest top within a step up, else the ground
export function floorAt(x, z, y = 0, rad = .15) {
  let f = 0;
  for (const o of near(x, z)) if (!o.nf && o.h > f && o.h <= y + STEP && o.y0 <= y + STEP && over(o, x, z, rad) > 0) f = o.h;
  return f;
}
// is a point inside something solid? (used to keep the camera out of walls)
export function solid(x, y, z) {
  for (const o of near(x, z)) {
    if (y > o.h || y < o.y0) continue;
    const dx = x - o.x, dz = z - o.z;
    if (o.r !== undefined) { if (dx * dx + dz * dz < o.r * o.r) return true; continue; }
    if (Math.abs(dx * o.c - dz * o.s) < o.hw + .3 && Math.abs(dx * o.s + dz * o.c) < o.hd + .3) return true;
  }
  return false;
}
