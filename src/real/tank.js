import * as THREE from 'three';
import { M, PI } from '../kit.js';
import { rmat, lod, finial, block } from './arch.js';

// The city's old tanks (dighis), rebuilt: College Square's Goldighi and Lal Dighi in BBD Bagh. Each: still green water behind a stone
// embankment with a moss line at the water, a cast-iron railing of spear-headed bars on a plastered plinth between masonry piers with
// ball caps, gate piers with urns and closed iron gates over the ghats' steps going down into the water, and the city's trident lamp
// posts. College Square: a paved walk all round outside the railing (in the corporation's blue and white), concrete benches, the
// swimming club's diving tower and springboards and its lane ropes. Lal Dighi: black railings on a red plinth at the edge of a grass
// margin, the ghat facing the Writers' Building.

let MT;
const mats = () => MT || (MT = {
  blue: new THREE.MeshStandardMaterial({ color: '#3d82c4', roughness: .45, metalness: .35 }),
  moss: new THREE.MeshStandardMaterial({ color: '#3b4733', roughness: .9 }),
  float: [new THREE.MeshStandardMaterial({ color: '#d8342b', roughness: .5 }), new THREE.MeshStandardMaterial({ color: '#f2f0ea', roughness: .5 })],
  conc: new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: .85 }),
});

// along a→b: [ry, length, mid x, mid z, unit x, unit z]
const seg = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return [Math.atan2(-dz, dx), L, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dx / L, dz / L]; };
// a rectangle's four sides, each [a, b], anticlockwise seen from above starting at the -z side
const sides = (w, d) => { const p = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]; return p.map((a, i) => [a, p[(i + 1) % 4]]); };
// a side cut by its gates' gaps ({ s: side, t: 0…1 along it, w }): the runs of railing left between them
function runs(a, b, gates) {
  const [, L, , , ux, uz] = seg(a, b), cut = gates.map(g => [g.t * L - g.w / 2, g.t * L + g.w / 2]).sort((p, q) => p[0] - q[0]), out = []; let s = 0;
  for (const [g0, g1] of cut) { if (g0 > s) out.push([s, g0]); s = g1; } if (s < L) out.push([s, L]);
  return out.map(([s0, s1]) => [[a[0] + ux * s0, a[1] + uz * s0], [a[0] + ux * s1, a[1] + uz * s1]]);
}

// a run of railing: the plinth (blocks you), its coping, the rails, the spear-headed bars
function rail(k, D, P, a, b) {
  const [ry, L, mx, mz, ux, uz] = seg(a, b); if (L < .2) return;
  k.box(P.plinth, L, .6, .42, mx, 0, mz, ry); k.add(P.cope, new THREE.BoxGeometry(L, .1, .54), mx, .65, mz, ry); block(k, mx, mz, L, .42, 0, 1.9, ry);
  for (const y of [.84, 1.5]) k.add(P.iron, new THREE.BoxGeometry(L, .055, .05), mx, y, mz, ry);
  if (!D) return;
  const n = Math.max(1, Math.floor(L / .14));
  for (let i = 0; i < n; i++) { const t = (i + .5) / n * L, x = a[0] + ux * t, z = a[1] + uz * t;
    k.add(P.iron, new THREE.BoxGeometry(.022, .92, .022), x, 1.16, z, ry); k.add(P.iron, new THREE.ConeGeometry(.038, .13, 4, 1, true), x, 1.68, z, PI / 4); }
  for (let t = .9; t < L - .5; t += 1.8) k.add(P.iron, new THREE.TorusGeometry(.12, .018, 4, 10), a[0] + ux * t, 1.3, a[1] + uz * t, ry); // the scroll in every panel
}
// a pier: plinth, shaft, cap, ball
function pier(k, D, P, x, z) {
  k.box(P.pier, .66, .3, .66, x, 0, z); k.box(P.pier, .56, 1.6, .56, x, .3, z);
  k.add(P.cope, new THREE.BoxGeometry(.72, .12, .72), x, 1.96, z); k.add(P.cope, new THREE.SphereGeometry(.19, D ? 12 : 6, D ? 8 : 4), x, 2.2, z);
}
// a gate over a ghat: tall piers with urns, the closed iron leaves (blocking the gap), and the steps on the far side going down into the water
function gate(k, D, P, a, b, w, ghat) {
  const [ry, L, , , ux, uz] = seg(a, b), nx = -uz, nz = ux; // (into the rectangle's middle: the sides run anticlockwise)
  const t = P.at * L, cx = a[0] + ux * t, cz = a[1] + uz * t;
  for (const s of [-1, 1]) { const x = cx + ux * s * (w / 2 + .45), z = cz + uz * s * (w / 2 + .45);
    k.box(P.pier, .95, .35, .95, x, 0, z); k.box(P.pier, .8, 2.45, .8, x, .35, z); k.add(P.cope, new THREE.BoxGeometry(.98, .16, .98), x, 2.88, z); finial(k, P.cope, x, 2.96, z, .9, D); }
  k.add(P.cope, new THREE.BoxGeometry(w, .14, .5), cx, .07, cz, ry); block(k, cx, cz, w, .3, 0, 1.9, ry); // the sill; the gate's shut
  for (const y of [.2, 1.05, 1.9]) k.add(P.iron, new THREE.BoxGeometry(w, .06, .05), cx, y, cz, ry);
  if (D) { const n = Math.round(w / .12); for (let i = 0; i < n; i++) { const s = (i + .5) / n * w - w / 2, x = cx + ux * s, z = cz + uz * s, h = 1.85 + .25 * Math.sin((i + .5) / n * PI);
      k.add(P.iron, new THREE.BoxGeometry(.024, h, .024), x, .17 + h / 2, z, ry); k.add(P.iron, new THREE.ConeGeometry(.04, .14, 4, 1, true), x, .2 + h, z, PI / 4); }
    k.add(P.iron, new THREE.BoxGeometry(.05, 1.9, .06), cx, 1.05, cz, ry); }
  if (!ghat) return;
  // the ghat: steps from the walk down into the water, low walls either side
  const o = ghat.o ?? 0, gx = cx + nx * o, gz = cz + nz * o;
  for (let j = 0; j < 5; j++) { const y = .5 - j * .1, dd = .42, off = .4 + j * dd;
    k.add(P.step, new THREE.BoxGeometry(w + .6, y, dd), gx + nx * (off + dd / 2), y / 2, gz + nz * (off + dd / 2), ry); }
  for (const s of [-1, 1]) { const x = gx + ux * s * (w / 2 + .45) + nx * 1.5, z = gz + uz * s * (w / 2 + .45) + nz * 1.5;
    k.add(P.plinth, new THREE.BoxGeometry(.3, .7, 2.4), x, .35, z, ry); k.add(P.cope, new THREE.BoxGeometry(.38, .08, 2.5), x, .74, z, ry); }
}
// the corporation's trident lamp post (the trishul light)
function trident(k, D, P, x, z, ry) {
  k.cyl(P.lampP, .16, .2, .5, x, 0, z, 8); k.cyl(P.lampP, .07, .11, 5.4, x, .5, z, D ? 10 : 6);
  if (D) for (const y of [1.4, 2.6]) k.add(rmat('plasterW'), new THREE.CylinderGeometry(.1, .1, .18, 10), x, y, z);
  const c = Math.cos(ry), s = Math.sin(ry), at = u => [x + c * u, z - s * u];
  k.add(P.lampP, new THREE.BoxGeometry(1.3, .07, .07), x, 5.7, z, ry);
  for (const u of [-.62, .62]) { const [px, pz] = at(u); k.add(P.lampP, new THREE.CylinderGeometry(.035, .035, .7, 6), px, 6.03, pz); }
  k.add(P.lampP, new THREE.CylinderGeometry(.04, .05, 1.1, 6), x, 6.35, z);
  for (const [u, y] of [[-.62, 6.38], [0, 6.9], [.62, 6.38]]) { const [px, pz] = at(u); k.add(M.lamp, new THREE.CylinderGeometry(.11, .07, .3, D ? 10 : 5), px, y + .15, pz); k.add(P.lampP, new THREE.ConeGeometry(.12, .16, D ? 10 : 5), px, y + .38, pz); }
}
// a concrete park bench, facing ry
function bench(k, x, z, ry) {
  const C = mats().conc, c = Math.cos(ry), s = Math.sin(ry);
  for (const u of [-.75, .75]) k.add(C, new THREE.BoxGeometry(.14, .42, .45), x + c * u, .21, z - s * u, ry);
  k.add(C, new THREE.BoxGeometry(1.9, .08, .48), x, .46, z, ry); k.add(C, new THREE.BoxGeometry(1.9, .36, .07), x + s * -.24, .7, z + c * -.24, ry); block(k, x - s * .03, z - c * .03, 1.9, .56, 0, .88, ry);
}

// ── one tank: water pw × pd; the railing round rw × rd (the water's edge when they're the same); gates { s, t, w, ghat }; lamps, benches
function tank(k, D, o) {
  const P = o.P, mm = mats();
  k.box(M.pond, o.pw, .12, o.pd, 0, 0, 0); if (k.cl) k.cl.push([true, 0, 0, o.pw, o.pd, 0, 0, 60, true]); // (too low to collide by itself: a pond's, blocking at any height)
  // the embankment: a stone edge down to the water, the moss line at it (where the railing doesn't stand on the edge itself)
  for (const [a, b] of sides(o.pw, o.pd)) { const [ry, L, mx, mz, ux, uz] = seg(a, b), nx = -uz, nz = ux;
    if (o.edge) { k.box(P.plinth, L + .5, .5, .5, mx - nx * .05, 0, mz - nz * .05, ry); k.add(P.cope, new THREE.BoxGeometry(L + .62, .08, .62), mx - nx * .05, .54, mz - nz * .05, ry); }
    k.add(mm.moss, new THREE.BoxGeometry(L, .22, .03), mx + nx * (o.edge ? .21 : .05), .22, mz + nz * (o.edge ? .21 : .05), ry); }
  // the railing and its piers, broken by the gates
  const S = sides(o.rw, o.rd);
  S.forEach(([a, b], i) => {
    const gs = o.gates.filter(g => g.s === i), [, L, , , ux, uz] = seg(a, b);
    for (const [p, q] of runs(a, b, gs.map(g => ({ t: g.t, w: g.w + 1.8 })))) {
      rail(k, D, P, p, q); const [, l] = seg(p, q), n = Math.max(1, Math.round(l / o.sp));
      for (let j = 0; j <= n; j++) pier(k, D, P, p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n);
    }
    for (const g of gs) gate(k, D, { ...P, at: g.t }, a, b, g.w, g.ghat);
  });
}

// College Square (the Goldighi): water 40 × 62, the walk round it to 48 × 72
function collegeSq(k, D) {
  const mm = mats(), P = { plinth: rmat('plasterW'), cope: rmat('plasterW'), pier: rmat('plasterW'), iron: mm.blue, step: rmat('sandstone'), lampP: mm.blue };
  const pw = 40, pd = 62, ww = 48, wd = 72;
  // the walk: a paved ring, its kerb
  for (const s of [-1, 1]) { k.box(M.stone, ww, .35, (wd - pd) / 2, 0, 0, s * (pd + wd) / 4); k.box(M.stone, (ww - pw) / 2, .35, pd, s * (pw + ww) / 4, 0, 0);
    k.add(rmat('plasterW'), new THREE.BoxGeometry(ww + .3, .42, .3), 0, .21, s * (wd / 2 + .02)); k.add(rmat('plasterW'), new THREE.BoxGeometry(.3, .42, wd), s * (ww / 2 + .02), .21, 0); }
  tank(k, D, { P, pw, pd, rw: pw + .5, rd: pd + .5, sp: 5, gates: [{ s: 0, t: .5, w: 3, ghat: {} }, { s: 2, t: .5, w: 3, ghat: {} }, { s: 1, t: .3, w: 2.4, ghat: {} }] });
  // trident lamps round the walk's outer edge, benches between them facing the water
  for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { const z = -28 + i * 14; trident(k, D, P, s * 23.3, z, PI / 2); if (D && i < 4) bench(k, s * 23.2, z + 7, s > 0 ? -PI / 2 : PI / 2); }
    for (const x of [-12, 12]) { trident(k, D, P, x, s * 35.3, 0); if (D) bench(k, x * .5, s * 35.2, s > 0 ? PI : 0); } }
  // the swimming club: a diving tower at the north end, springboards off the wall, lane ropes down the length
  const Wt = rmat('plasterW'), tz = -26.5;
  for (const x of [-1.5, 1.5]) for (const z of [tz - 1, tz + 1]) k.add(Wt, new THREE.BoxGeometry(.45, 10.4, .45), x, 5.2, z);
  for (const [y, x, l] of [[10, 0, 5.5], [7.5, -1.1, 4.6], [5, 1.1, 4], [3, -.9, 3.2]]) {
    k.add(Wt, new THREE.BoxGeometry(1.9, .26, l), x, y - .13, tz - 1.2 + l / 2);
    if (D) for (const s of [-1, 1]) { k.add(mm.blue, new THREE.BoxGeometry(.05, .05, l - 1), x + s * .9, y + 1, tz - 1.2 + (l - 1) / 2);
      for (let j = 0; j <= Math.floor(l - 1); j++) k.add(mm.blue, new THREE.BoxGeometry(.05, 1, .05), x + s * .9, y + .5, tz - 1.2 + j); }
  }
  k.add(Wt, new THREE.BoxGeometry(3.5, .3, 2.5), 0, 10.4, tz); // its roof over the top platform's back
  if (D) for (let y = .4; y < 10; y += .32) k.add(mm.blue, new THREE.BoxGeometry(.7, .04, .04), 0, y, tz - 1.35); // the ladder up its back
  if (D) for (const s of [-1, 1]) k.add(mm.blue, new THREE.BoxGeometry(.05, 10, .05), s * .35, 5, tz - 1.35);
  for (const x of [-8, 8]) { k.add(Wt, new THREE.BoxGeometry(.9, 1, 1.2), x, .6, -pd / 2 + .4); k.add(mm.conc, new THREE.BoxGeometry(.5, .07, 4.6), x, 1.1, -pd / 2 + 2.6); }
  if (D) for (let i = 0; i < 5; i++) { const x = -12 + i * 6; for (let j = 0; j < 46; j++) k.add(mm.float[j % 4 < 2 ? 0 : 1], new THREE.CylinderGeometry(.08, .08, .98, 6, 1, true).rotateX(PI / 2), x, .25, -22 + j + .5); }
}
// Lal Dighi: water 54 × 54 inside a stone edge, a grass margin, the railing at 60 × 60
function lalDighi(k, D) {
  const mm = mats(), P = { plinth: rmat('red'), cope: rmat('plasterW'), pier: rmat('red'), iron: M.iron, step: rmat('sandstone'), lampP: mm.blue };
  for (const s of [-1, 1]) { k.box(M.grass, 60, .1, 3, 0, 0, s * 28.5); k.box(M.grass, 3, .1, 54, s * 28.5, 0, 0); }
  tank(k, D, { P, pw: 54, pd: 54, rw: 59.6, rd: 59.6, sp: 6, edge: true, gates: [{ s: 0, t: .5, w: 3.4, ghat: { o: 2.6 } }] });
  // the path from the gate to the ghat over the grass
  k.add(rmat('sandstone'), new THREE.BoxGeometry(4.2, .12, 2.6), 0, .06, -28.5);
  for (const [x, z] of [[-28.4, -28.4], [28.4, -28.4], [-28.4, 28.4], [28.4, 28.4], [-8, -28.6], [8, -28.6]]) trident(k, D, P, x, z, 0);
}

export function collegeSquare(k) { lod(k, (kk, D) => collegeSq(kk, D), 260); }
export function lalDighiTank(k) { lod(k, (kk, D) => lalDighi(kk, D), 260); }
