import * as THREE from 'three';
import { Kit, M, PI, rng, isLite } from './kit.js';
import { bankX } from './data.js';
import { nearestRoad } from './world.js';
import { hits, addBox, addCirc } from './collide.js';
import { gardenMats, seats, walks } from './gardens.js';
import { LM, inCut } from './landmarks.js';
import { plantTrees } from './trees.js';

// The east bank of the Hooghly, laid out as a riverside walk wherever the strip between the water and the houses was bare: an iron
// railing at the water's edge, a red laterite promenade along it, then a lawn with a flower border, Victorian lamps, benches
// facing the river (most with a couple sitting close, gardens.js seats → couples.js), flower beds where the lawn is deep enough,
// couples strolling hand in hand along the promenade (walks), and now and then a phuchka or jhalmuri seller with people round him
// (riverLife → streetlife.js). Not where a landmark stands (the ghats, the flower market, Millennium Park), nor too near a road.
// Its own seed: the city's R() is not touched. Built right after the world (houses are colliders by then), before the couples,
// props and street life, so they all know it is there. Drawn in pieces of about 160 m, hidden when far (update).
export const riverLife = [];
const STEP = 4, RAIL = .9, PATH0 = 1.3, PATH1 = 5.6, BENCH = 6.9, TREE = ['flame', 'palm', 'gold', 'rain', 'pink', 'palm', 'jarul', 'flame', 'rain'];

export function riverside(scene) {
  const q = rng(8080), lite = isLite(), G = gardenMats(), pieces = [], trees = [];
  // the bank every 4 m: where it is, its way, and how far inland the ground is free
  const S = [];
  for (let z = -1000; z <= 985; z += STEP) {
    const x = bankX(z), tx0 = bankX(z + 1) - bankX(z - 1), L = Math.hypot(tx0, 2), tx = tx0 / L, tz = 2 / L, nx = tz, nz = -tx; // n: inland
    const near = LM.some(l => Math.hypot(l.x - (x + nx * 15), l.z - (z + nz * 15)) < (l.r || 20) + 16);
    let w = 0; if (!near) for (let o = 2; o < 34; o += .5) { const px = x + nx * o, pz = z + nz * o; if (hits(px, pz, .8) || nearestRoad(px, pz).d < 4.5 || inCut(px, pz, 2)) break; w = o; }
    S.push({ x, z, tx, tz, nx, nz, w: w - 1.5 });
  }
  for (let i = 0; i < S.length; i++) { let m = S[i].w; for (let j = Math.max(0, i - 2); j <= Math.min(S.length - 1, i + 2); j++) m = Math.min(m, S[j].w); S[i].W = Math.min(m, 24); } // smoothed, at most 24 m deep
  // runs of free bank at least 13 m deep and 28 m long, cut into pieces
  const runs = []; let cur = null;
  for (const s of S) { if (s.W >= 13) { (cur || (cur = [])).push(s); } else { if (cur && cur.length >= 8) runs.push(cur); cur = null; } }
  if (cur && cur.length >= 8) runs.push(cur);
  const P = (s, o) => [s.x + s.nx * o, s.z + s.nz * o];
  for (const run of runs) {
    // couples strolling: a long loop along the promenade, out by the river and back a lane further in
    const out = run.map(s => P(s, 2.3)), back = run.map(s => P(s, 3.3)).reverse(), len = (run.length - 1) * STEP;
    if (len > 40) walks.push({ pts: [...out, ...back], n: Math.max(1, Math.round(len / 110)) });
    for (let a = 0; a < run.length - 1; a += 40) {
      const part = run.slice(a, Math.min(run.length, a + 41)), k = new Kit();
      // the ground: promenade and lawn as strips following the bank, the lawn as deep as the ground allows
      const strip = (o0, o1, y) => { const p = [], n = []; for (let i = 0; i < part.length - 1; i++) { const A = part[i], B = part[i + 1], a0 = P(A, o0), a1 = P(A, typeof o1 === 'function' ? o1(A) : o1), b0 = P(B, o0), b1 = P(B, typeof o1 === 'function' ? o1(B) : o1);
        p.push(a0[0], y, a0[1], b0[0], y, b0[1], b1[0], y, b1[1], a0[0], y, a0[1], b1[0], y, b1[1], a1[0], y, a1[1]); for (let j = 0; j < 6; j++) n.push(0, 1, 0); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; };
      // wound so they face up from either way round
      const up = g => { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) { const ux = p[i + 3] - p[i], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vz = p[i + 8] - p[i + 2]; if (uz * vx - ux * vz < 0) for (let j = 0; j < 3; j++) { const t = p[i + 3 + j]; p[i + 3 + j] = p[i + 6 + j]; p[i + 6 + j] = t; } } return g; };
      k.add(G.morrum, up(strip(PATH0, PATH1, .035))); k.add(G.lawn, up(strip(PATH1, s => s.W, .03)));
      // the railing at the water's edge: iron posts, two rails
      for (let i = 0; i < part.length - 1; i++) { const A = part[i], B = part[i + 1], a = P(A, RAIL), b = P(B, RAIL);
        k.cyl(M.iron, .035, .045, 1.05, a[0], 0, a[1], 6); for (const y of [.5, 1.0]) k.beam(M.iron, [a[0], y, a[1]], [b[0], y, b[1]], .035); }
      // along the lawn's front: lamps every 24 m, benches between them facing the water (most with a couple), now and then a seller
      // and his customers instead of a bench; a flower border in front of the benches, broken for the sellers
      const kind = [];
      for (let i = 0; i < part.length; i++) {
        const s = part[i], g = a + i, ry = Math.atan2(-s.nx, -s.nz); // facing the river
        if (g % 6 === 0) { const [x, z] = P(s, 6.2); lamp(k, x, z); addCirc(x, z, .22, 4.6); continue; }
        if (g % 2 !== 1 || i === part.length - 1) continue;
        if (q() < .13) { stall(q, s, P, ry); kind[i] = 'stall'; continue; }
        const [x, z] = P(s, BENCH); bench(k, x, z, ry); addBox(x, z, 1.9, .62, ry, .9);
        const who = q(); if (who < .8) seats.push({ x: x - s.nx * .02, z: z - s.nz * .02, ry: ry, y: 0, one: who > .66 });
      }
      for (let i = 0; i < part.length - 1; i++) { if ((a + i) % 6 === 0 || kind[i] || kind[i + 1]) continue; const A = part[i], B = part[i + 1], m = P(A, PATH1 + .45), m2 = P(B, PATH1 + .45), x = (m[0] + m2[0]) / 2, z = (m[1] + m2[1]) / 2;
        k.box(G.flowers[(a + i) % G.flowers.length], STEP * .9, .28, .7, x, 0, z, Math.atan2(-(m2[1] - m[1]), m2[0] - m[0])); }
      // beds deeper in the lawn, and between them flowering trees, palms and rain trees (trees.js)
      for (let i = 2; i < part.length - 2; i += 5) { const s = part[i]; if (s.W < 15.5) continue; const d = Math.min(3.4, s.W - 12), [x, z] = P(s, 10 + d / 2); bed(k, q, x, z, 5, d, G.flowers[(i + a) % G.flowers.length], Math.atan2(-s.tz, s.tx), lite); }
      for (let i = 0; i < part.length; i += 5) { const s = part[i]; if (s.W < 13) continue; const [x, z] = P(s, Math.min(s.W - 3.5, 11.5 + q() * 2)); trees.push([x, z, .85 + q() * .3, TREE[((a + i) / 5 | 0) % TREE.length]]); }
      const grp = k.build(!lite); scene.add(grp); const c = part[part.length >> 1]; pieces.push({ g: grp, x: c.x, z: c.z });
    }
  }
  plantTrees(scene, trees, lite);
  const far = lite ? 330 : 560;
  return { pieces, update(cam) { for (const p of pieces) p.g.visible = Math.hypot(p.x - cam.x, p.z - cam.z) < far; } };
}

// a seller with his customers, as the street life places them (streetlife.js draws them and adds their colliders): the frame's
// +z points at the river from the lawn's edge, so the seller stands on the grass and his customers on the promenade
function stall(q, s, P, ry) {
  const [ox, oz] = P(s, 6.9), yaw = ry, c = Math.cos(yaw), sn = Math.sin(yaw), at = (lx, lz) => [ox + c * lx + sn * lz, oz - sn * lx + c * lz];
  const things = [], folk = [], t = (n, lx, lz, r = 0) => { const [x, z] = at(lx, lz); things.push({ n, x, y: 0, z, ry: yaw + r, col: q(), chk: [] }); };
  const f = (pose, lx, lz, r = 0, woman = q() < .3) => { const [x, z] = at(lx, lz); folk.push({ pose, x, y: 0, z, ry: yaw + r, woman, seed: (q() * 2 ** 31) | 0 }); };
  if (q() < .6) { t('phuchka', 0, .95, (q() - .5) * .6); f('stand', 0, .35, 0, false); const n = 2 + (q() < .5); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .8; f('tea', Math.sin(a) * .85, .95 + Math.cos(a) * .7, PI + a, q() < .55); } }
  else { t('muri', 0, .9, (q() - .5) * .8); f('stand', .6, .55, -.7, false); f('stand', -.15, 1.65, PI, q() < .45); if (q() < .5) f('stand', .7, 1.75, PI - .4, q() < .5); }
  riverLife.push({ things, folk });
}
// a garden bench with cast-iron ends and wooden slats, facing ry
function bench(k, x, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (lx, lz) => [x + c * lx + s * lz, z - s * lx + c * lz];
  for (const e of [-.8, .8]) { let p = at(e, 0); k.box(M.iron, .06, .42, .52, p[0], 0, p[1], ry); p = at(e, -.27); k.box(M.iron, .06, .5, .05, p[0], .42, p[1], ry); }
  for (const lz of [-.17, 0, .17]) { const p = at(0, lz); k.box(M.wood, 1.84, .04, .13, p[0], .42, p[1], ry); }
  for (const y of [.58, .76]) { const p = at(0, -.28); k.box(M.wood, 1.84, .11, .035, p[0], y, p[1], ry); }
}
// a Victorian cast-iron lamp post with a glass lantern
function lamp(k, x, z) {
  k.cyl(M.iron, .17, .22, .55, x, 0, z, 8); k.cyl(M.iron, .065, .09, 3.25, x, .55, z, 8); k.cyl(M.iron, .15, .07, .2, x, 3.8, z, 8);
  k.box(M.lamp, .2, .36, .2, x, 4, z); k.pyr(M.iron, .42, .24, x, 4.36, z); k.cone(M.iron, .035, .22, x, 4.6, z, 6);
}
// a flower bed in a clipped hedge, the flowers heaped in mounds
function bed(k, q, x, z, w, d, fm, a, lite) {
  const G = gardenMats(), c = Math.cos(a), s = Math.sin(a), at = (lx, lz) => [x + c * lx + s * lz, z - s * lx + c * lz];
  k.box(fm, w - .5, .34, d - .5, x, 0, z, a);
  for (const sd of [-1, 1]) { let p = at(0, sd * (d / 2 - .16)); k.box(G.hedge, w, .5, .32, p[0], 0, p[1], a); p = at(sd * (w / 2 - .16), 0); k.box(G.hedge, .32, .5, d - .64, p[0], 0, p[1], a); }
  const n = lite ? 6 : 18; for (let i = 0; i < n; i++) { const p = at((q() - .5) * (w - 1), (q() - .5) * (d - 1)), r = .16 + q() * .14; k.add(fm, new THREE.IcosahedronGeometry(r, 0).scale(1, .7, 1), p[0], .3 + r * .3, p[1], q() * 3); }
}
