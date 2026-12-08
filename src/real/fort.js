import * as THREE from 'three';
import { M, PI, rng } from '../kit.js';
import { rmat, lod, mould, ring, PROF, archWall, archBand, bays, balustrade, rwin, pilaster, pediment, xform, block, post } from './arch.js';

// Fort William, rebuilt (1781; the Army's Eastern Command, no entry). Site frame: the fort's middle, the gate on its east side (+x).
// The octagon of curtain walls: battered red-brick scarps with a cordon, grass on the ramparts' tops and a parapet of merlons and
// embrasures; at every corner an arrowhead bastion with its sentry box. The east gate: a cream gatehouse with a rusticated arch and
// shut doors, paired pilasters, a cornice and pediment, two old cannons before it. Inside, six two-storey barracks round the parade
// ground: arcaded verandahs on two floors facing in, shuttered windows behind, red tiled hipped roofs. The flagstaff and the trees
// are the old site's. Every collider stands where the old one did (the same footprints and heights).

const RC = 100, RB = 108.24, CL = 85; // the curtains' middle line, the bastions' points' circle, a curtain's length

// a hipped roof w × d (w ≥ d), h high, its eaves at y 0
function hip(w, d, h) {
  const x0 = w / 2, z0 = d / 2, r = x0 - z0, A = [-x0, 0, -z0], B = [x0, 0, -z0], C = [x0, 0, z0], E = [-x0, 0, z0], R1 = [-r, h, 0], R2 = [r, h, 0];
  const t = [A, B, R2, A, R2, R1, C, E, R1, C, R1, R2, B, C, R2, E, A, R1], p = [], uv = [];
  for (const v of t) { p.push(...v); uv.push(v[0], v[2] + v[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
// an extruded plan (pts [x, z]) from y0 up h, its faces leaning in by batter over the height
function prism(pts, h, batter = 0, holes = []) {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const hp of holes) s.holes.push(new THREE.Path(hp.map(([x, z]) => new THREE.Vector2(x, -z))));
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-PI / 2), P = g.attributes.position;
  if (batter) for (let i = 0; i < P.count; i++) { const k = 1 - batter * P.getY(i) / h; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}

// a barrack, length along x, its verandahs facing -z (the parade ground)
function barrack(k, D, op) {
  const C = rmat('plasterY'), Wt = rmat('plasterW');
  k.box(C, 36, 8, 7.4, 0, 0, 1.8); block(k, 0, 0, 36, 11, 0, 8);
  // the arcade, two floors: piers and arches, the floor between, a balustrade upstairs; doors and shuttered windows behind
  archWall(k, C, 36, 8, .5, 0, 0, -5, 0, [...bays(36, 9, 2.6, 3.3, .5), ...bays(36, 9, 2.6, 2.7, 4.7)], null, 0, D);
  k.add(Wt, new THREE.BoxGeometry(36, .3, 3.6), 0, 4.4, -3.4); k.add(rmat('marbleIn'), new THREE.BoxGeometry(35.8, .5, 3.4), 0, .25, -3.4); // the verandah's raised floor
  balustrade(k, Wt, [-17.9, -5.3], [17.9, -5.3], 4.55, .95, D, 4);
  for (let i = 0; i < 9; i++) { const x = -16 + i * 4; k.add(rmat('void'), new THREE.PlaneGeometry(1.3, 2.6), x, 1.3, -1.89, PI); rwin(k, D, 1.3, 2.3, x, 5.1, -1.9, PI, { open: op() }); }
  ring(k, Wt, PROF.course(1), 36, 11, 0, 0, 4.2); ring(k, Wt, PROF.cornice(.9), 36, 11, 0, 0, 7.45); k.add(rmat('roof'), new THREE.BoxGeometry(35.8, .05, 10.8), 0, 8.02, 0);
  // the back and the ends: shuttered windows on both floors
  for (let i = 0; i < 9; i++) for (const y of [1.2, 5.1]) rwin(k, D, 1.3, 2.3, -16 + i * 4, y, 5.5, 0, { ped: y > 3 ? null : 'cornice', open: op() });
  for (const s of [-1, 1]) for (const z of [-1, 3]) for (const y of [1.2, 5.1]) rwin(k, D, 1.2, 2.2, s * 18, y, z, s * PI / 2, { open: op() });
  // the hipped roof of red tiles, two chimneys
  k.add(rmat('tiles'), hip(37.4, 12.4, 3.2), 0, 8.1, 0);
  for (const x of [-9, 9]) { k.add(C, new THREE.BoxGeometry(.8, 2.2, .8), x, 10.3, 2.2); k.add(Wt, new THREE.BoxGeometry(1, .2, 1), x, 11.45, 2.2); }
}

// the east gate (local +z out of the fort)
function gatehouse(k, D) {
  const C = rmat('plasterY'), Wt = rmat('plasterW'), H = 9.6;
  archWall(k, C, 14, H, 5, 0, 0, 2.5, 0, [{ x: 0, w: 4.2, h: 5.8, y: 0 }], null, 0, D); block(k, 0, .1, 14, 5.2, 0, 9.6);
  k.add(rmat('roof'), new THREE.BoxGeometry(13.8, .05, 4.8), 0, H + .03, 0);
  // the shut doors, studded, a metre in
  for (const s of [-1, 1]) { k.add(M.wood, new THREE.BoxGeometry(2.08, 5.8, .14), s * 1.05, 2.9, 1.4); if (D) for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) k.add(M.iron, new THREE.BoxGeometry(.08, .08, .05), s * (.35 + i * .45), .6 + j * .75, 1.49); }
  // the rustication, the voussoirs and keystone round the arch
  if (D) for (let y = .6; y < 5.8; y += .6) for (const s of [-1, 1]) k.add(rmat('void'), new THREE.BoxGeometry(4.6, .05, .04), s * 4.7, y, 2.51);
  k.add(Wt, new THREE.ExtrudeGeometry(archBand(4.2, 5.8, .55), { depth: .16, bevelEnabled: false, curveSegments: D ? 10 : 4 }), 0, 0, 2.5); k.add(Wt, new THREE.BoxGeometry(.7, .9, .3), 0, 5.75, 2.6);
  // paired pilasters, the cornice, the pediment with a roundel
  for (const x of [-6.3, -3.4, 3.4, 6.3]) pilaster(k, Wt, .7, x, 0, 2.5, 0, H - .7, D);
  mould(k, Wt, PROF.cornice(1.1), [7, 2.5], [-7, 2.5], H - .7); for (const s of [-1, 1]) mould(k, Wt, PROF.cornice(1.1), [s * 7, s > 0 ? -2.5 : 2.5], [s * 7, s > 0 ? 2.5 : -2.5], H - .7);
  pediment(k, Wt, C, 10.5, 2.6, 0, H, 2.3, 1.2, D); k.add(Wt, new THREE.CylinderGeometry(.6, .6, .15, D ? 20 : 8).rotateX(PI / 2), 0, H + .95, 2.35);
  // two old cannons before it on their carriages
  for (const s of [-1, 1]) { const x = s * 5.2, z = 5.2;
    k.add(M.iron, new THREE.CylinderGeometry(.16, .25, 2.4, D ? 12 : 6).rotateX(PI / 2 - .08), x, .95, z + .3); k.add(M.iron, new THREE.SphereGeometry(.2, 8, 6), x, .9, z - .9);
    for (const u of [-.3, .3]) k.add(M.wood, new THREE.BoxGeometry(.12, .5, 1.6), x + u, .55, z); for (const w of [-.6, .6]) k.add(M.iron, new THREE.CylinderGeometry(.35, .35, .1, D ? 14 : 6).rotateZ(PI / 2), x + w * .75, .35, z + .3);
    post(k, x, z, .7, 0, 1.2); }
}

function fort(k, D) {
  const Bk = rmat('brick'), Wt = rmat('plasterW'), q = rng(1781), op = () => (q() * 3) | 0;
  // the curtains: a scarp leaning back, a cordon, the rampart's top in grass, the parapet's merlons
  const scarp = [[0, 0], [6, 0], [5.3, 4.6], [5.55, 4.65], [5.55, 4.95], [5.3, 5], [5.3, 5.2], [0, 5.2]];
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4, c = Math.cos(a), s = Math.sin(a), tx = -s, tz = c, r2 = Math.atan2(-c, -s), ix = c * (RC - 3), iz = s * (RC - 3);
    for (const [u0, u1] of i ? [[-CL / 2, CL / 2]] : [[-CL / 2, -7], [7, CL / 2]]) mould(k, Bk, scarp, [ix + tx * u0, iz + tz * u0], [ix + tx * u1, iz + tz * u1], 0); // (broken for the gate)
    block(k, c * RC, s * RC, CL, 6, 0, 8, r2);
    k.add(M.grass, new THREE.BoxGeometry(CL, .06, 4.2), c * (RC - .9), 5.22, s * (RC - .9), r2);
    const n = 14; for (let j = 0; j < n; j++) { const u = -CL / 2 + (j + .5) * CL / n; if (!i && Math.abs(u) < 7.5) continue; k.add(Bk, new THREE.BoxGeometry(CL / n - 1.1, 1.3, 1), c * (RC + 1.8) + tx * u, 5.85, s * (RC + 1.8) + tz * u, r2); }
    k.add(Bk, new THREE.BoxGeometry(CL, .35, 1.1), c * (RC + 1.8), 5.37, s * (RC + 1.8), r2); // the embrasures' sills
    if (D && i % 2 === 0) for (const u of [-24, 24]) { k.add(rmat('void'), new THREE.PlaneGeometry(1.6, 1.6), c * (RC + 2.82) + tx * u, 1.4, s * (RC + 2.82) + tz * u, -a + PI / 2); } // drains in the scarp
  }
  // the bastions: arrowheads at the corners, battered, a cordon, a parapet ring, grass on top, a sentry box at the point
  const pl = [[7.4, 0], [1.4, 6.2], [-4.5, 5.4], [-4.5, -5.4], [1.4, -6.2]], inset = pl.map(([x, z]) => [x * .8 - .3, z * .8]);
  for (let i = 0; i < 8; i++) {
    const b = i * PI / 4 + PI / 8, x = Math.cos(b) * RB, z = Math.sin(b) * RB;
    k.add(Bk, prism(pl, 5.2, .06), x, 0, z, -b); post(k, x, z, 7, 0, 8);
    k.add(Bk, prism(pl.map(([u, v]) => [u * .97, v * .97]), .3), x, 4.8, z, -b);
    k.add(Bk, prism(pl.map(([u, v]) => [u * .95, v * .95]), 1.3, 0, [inset]), x, 5.2, z, -b);
    k.add(M.grass, prism(inset, .04), x, 5.2, z, -b);
    if (D) { const tx = x + Math.cos(b) * 6.6, tz = z + Math.sin(b) * 6.6;
      k.add(Wt, new THREE.CylinderGeometry(.6, .5, 1.8, 10), tx, 6.4, tz); k.add(Wt, new THREE.SphereGeometry(.65, 10, 5, 0, PI * 2, 0, PI / 2), tx, 7.3, tz); k.add(rmat('void'), new THREE.PlaneGeometry(.35, .8), tx + Math.cos(b) * .62, 6.6, tz + Math.sin(b) * .62, -b + PI / 2); }
  }
  // the gate, the barracks round the parade ground
  xform(k, PI / 2, kk => gatehouse(kk, D), 101, 0);
  for (let i = 0; i < 6; i++) { const a = i * PI / 3 + .4; xform(k, -a + PI / 2, kk => barrack(kk, D, op), Math.cos(a) * 52, Math.sin(a) * 52); }
}

export function fortWilliam(k) { lod(k, (kk, D) => fort(kk, D), 450); }
