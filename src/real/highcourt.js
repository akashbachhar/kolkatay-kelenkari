import * as THREE from 'three';
import { M, PI } from '../kit.js';
import { rmat, lod, mould, ring, PROF, archWall, finial, xform, block } from './arch.js';

// Calcutta High Court, rebuilt (1872, Walter Granville, after the Cloth Hall at Ypres): Gothic Revival in red brick with cream
// stone dressings. Site frame: +z its front. Two tiers of pointed arcades along the front, deep loggias behind them, a steep slate
// roof with gabled dormers and stepped brick gables; a square belfry tower in the middle, its great pointed doorway, lancets and
// belfry openings, battlements, four octagonal corner turrets with spires and a tall pyramid roof; corner pavilions with spires.

const G1 = 6.6, TOP = 13, W = 74, Z0 = -10, ZF = 13; // first floor, eaves, length, the back and the arcade's face

const slate = () => rmat('slate');
// a steep four-sided roof: s square at its foot, h tall, its foot at y
const pyramid = (k, mat, s, h, x, y, z) => k.add(mat, new THREE.ConeGeometry(s * .7072, h, 4, 1).rotateY(PI / 4), x, y + h / 2, z);
// battlements on a wall from a to b at y: merlons with gaps
function crenel(k, mat, a, b, y, h = .9) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), n = Math.max(2, Math.round(L / 1.2)), ry = Math.atan2(dz, dx);
  k.add(mat, new THREE.BoxGeometry(L, .35, .5), (a[0] + b[0]) / 2, y + .17, (a[1] + b[1]) / 2, -ry);
  for (let i = 0; i < n; i += 2) { const t = (i + .5) / n; k.add(mat, new THREE.BoxGeometry(L / n, h, .5), a[0] + dx * t, y + .35 + h / 2, a[1] + dz * t, -ry); }
}
// lancet windows in a brick veneer on a wall face (glass behind them): bays across w at sill y, each w0 wide and h0 tall
function lancets(k, D, w, n, w0, h0, ys, x, z, ry) {
  const op = ys.flatMap(y => Array.from({ length: n }, (_, i) => ({ x: -w / 2 + w * (i + .5) / n, w: w0, h: h0, y, arch: 'pointed' })));
  archWall(k, rmat('brick'), w, TOP, .35, x, 0, z, ry, op, rmat('glassD'), .3, D);
}

function court(k, D) {
  const Bk = rmat('brick'), St = rmat('plasterY');
  // the core, the loggia floors and ceilings, and the two-tier arcade in front
  k.box(Bk, W, TOP, ZF - .9 - Z0 - 2.1, 0, 0, (Z0 + ZF - 3) / 2);
  const n = 13, bw = W / n, open = [];
  for (let i = 0; i < n; i++) { const x = -W / 2 + bw * (i + .5); open.push({ x, w: 3.4, h: 5.4, y: 0, arch: 'pointed' }, { x, w: 3, h: 4.8, y: G1 + .5, arch: 'pointed' }); }
  archWall(k, Bk, W, TOP, .9, 0, 0, ZF, 0, open, null, 0, D);
  for (let i = 0; i <= n; i++) { const pw = i === 0 || i === n ? (bw - 3.4) / 2 : bw - 3.4, x = -W / 2 + bw * i + (i === 0 ? pw / 2 : i === n ? -pw / 2 : 0); block(k, x, ZF - .45, pw, .9, 0, G1); }
  k.add(St, new THREE.BoxGeometry(W, .45, 3), 0, G1 + .22, ZF - 1.5); k.add(rmat('marbleIn'), new THREE.BoxGeometry(W, .3, 3), 0, TOP - .15, ZF - 1.5);
  if (D) for (let i = 0; i < n; i++) { const x = -W / 2 + bw * (i + .5); k.add(St, new THREE.CylinderGeometry(.14, .16, 3.6, 8), x, G1 + .5 + 1.8, ZF - .45); } // a slender stone shaft dividing each upper arch
  // the inner wall seen through the arcade: doors below, pairs of lancets above
  for (let i = 0; i < n; i++) { const x = -W / 2 + bw * (i + .5), zf = ZF - 3;
    k.add(M.wood, new THREE.PlaneGeometry(1.8, 3.4), x, 1.7, zf + .02); for (const s of [-.55, .55]) k.add(rmat('glassD'), new THREE.ShapeGeometry(opening2(.8, 2.8), 4), x + s, G1 + 1.2, zf + .02); }
  // cream stone dressings: plinth, sill bands, the arches' springing, the cornice; the arches' hood moulds
  for (const y of [0, G1 - .2, TOP - .5]) mould(k, St, PROF.course(1.2), [W / 2, ZF], [-W / 2, ZF], y);
  if (D) for (const o of open) { const sp = o.y + o.h - .866 * o.w; k.add(St, new THREE.ExtrudeGeometry(hood(o.w, .22), { depth: .14, bevelEnabled: false, curveSegments: 6 }), o.x, sp, ZF); }
  crenel(k, St, [-W / 2, ZF - .25], [W / 2, ZF - .25], TOP);
  // the back and the ends: lancets on two floors in a brick veneer
  xform(k, PI, kk => lancets(kk, D, W, 13, 1.4, 3.8, [1.4, G1 + 1.2], 0, -Z0 + .35, 0));
  for (const s of [-1, 1]) xform(k, s * PI / 2, kk => lancets(kk, D, 14, 3, 1.4, 3.8, [1.4, G1 + 1.2], -s, W / 2 + .35, 0));
  // the steep slate roof, stepped brick gables at its ends, dormers along it
  const dep = ZF - Z0, cz = (Z0 + ZF) / 2, rh = 9;
  { const sh = new THREE.Shape(); sh.moveTo(-dep / 2 - .3, 0); sh.lineTo(dep / 2 + .3, 0); sh.lineTo(0, rh); sh.lineTo(-dep / 2 - .3, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: W - .4, bevelEnabled: false }).translate(0, 0, -(W - .4) / 2).rotateY(PI / 2); k.add(slate(), g, 0, TOP, cz); }
  for (const s of [-1, 1]) { const sh = new THREE.Shape(), st = 6; sh.moveTo(-dep / 2, 0); for (let i = 0; i < st; i++) { const x0 = -dep / 2 + i * dep / 2 / st, y = rh * (i + 1) / st + .6; sh.lineTo(x0, y); sh.lineTo(x0 + dep / 2 / st, y); }
    for (let i = st - 1; i >= 0; i--) { const x1 = dep / 2 - i * dep / 2 / st, y = rh * (i + 1) / st + .6; sh.lineTo(x1 - dep / 2 / st, y); sh.lineTo(x1, y); } sh.lineTo(dep / 2, 0); sh.lineTo(-dep / 2, 0);
    k.add(Bk, new THREE.ExtrudeGeometry(sh, { depth: .7, bevelEnabled: false }).translate(0, 0, -.35).rotateY(PI / 2), s * (W / 2 - .2), TOP, cz); finial(k, St, s * (W / 2 - .2), TOP + rh + .6, cz, 1.2, D); }
  for (let i = 0; i < 8; i++) { const x = -W / 2 + 6 + i * (W - 12) / 7; if (Math.abs(x) < 7) continue; const dz = ZF - 3.6;
    k.add(Bk, new THREE.BoxGeometry(2.4, 2.4, 2), x, TOP + 1.9, dz); { const sh = new THREE.Shape(); sh.moveTo(-1.4, 0); sh.lineTo(1.4, 0); sh.lineTo(0, 1.6); sh.lineTo(-1.4, 0); k.add(slate(), new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: false }).translate(0, 0, -1.3), x, TOP + 3.1, dz); }
    k.add(rmat('glassD'), new THREE.ShapeGeometry(opening2(1.2, 1.9), 4), x, TOP + 1, dz + 1.02); }
  // corner pavilions with spires
  for (const sx of [-1, 1]) for (const z of [ZF - 2, Z0 + 1]) { const x = sx * (W / 2 + 1.5);
    k.box(Bk, 6, 19, 6, x, 0, z); for (const y of [G1 - .2, TOP - .5]) ring(k, St, PROF.course(1), 6, 6, x, z, y); crenel(k, St, [x - 3, z + 3], [x + 3, z + 3], 19); crenel(k, St, [x - 3, z - 3], [x + 3, z - 3], 19);
    for (const [ry, fx, fz] of [[0, x, z + 3], [PI, x, z - 3], [PI / 2, x + 3, z], [-PI / 2, x - 3, z]]) for (const y of [1.6, G1 + 1.2, 14]) k.add(rmat('glassD'), new THREE.ShapeGeometry(opening2(1.2, y > 10 ? 3 : 3.6), 4), fx + Math.sin(ry) * .02, y, fz + Math.cos(ry) * .02, ry);
    pyramid(k, slate(), 6.4, 9, x, 19, z); finial(k, M.iron, x, 28, z, 1.4, D); }
  // the belfry tower in the middle
  const tz = ZF - 4.5, ts = 11, th = 36;
  k.box(Bk, ts, th, ts, 0, 0, tz);
  for (const y of [G1 - .2, TOP - .5, 24, th - .6]) ring(k, St, PROF.course(1.2), ts, ts, 0, tz, y);
  archWall(k, St, 6, 9, .5, 0, 0, tz + ts / 2 + .5, 0, [{ x: 0, w: 4.2, h: 8, y: 0, arch: 'pointed' }], rmat('void'), .45, D); // the great doorway in a stone frame
  for (const [ry, fx, fz] of [[0, 0, tz + ts / 2], [PI, 0, tz - ts / 2], [PI / 2, ts / 2, tz], [-PI / 2, -ts / 2, tz]]) {
    const nx = Math.sin(ry), nz = Math.cos(ry), ax = Math.cos(ry), az = -Math.sin(ry);
    for (const o of [-1.5, 1.5]) k.add(rmat('glassD'), new THREE.ShapeGeometry(opening2(1.6, 6.5), 4), fx + nx * .02 + ax * o, 15, fz + nz * .02 + az * o, ry); // tall lancets
    for (const o of [-3, 0, 3]) k.add(rmat('void'), new THREE.ShapeGeometry(opening2(1.8, 6), 4), fx + nx * .02 + ax * o, 26.5, fz + nz * .02 + az * o, ry); // the belfry's openings
    k.add(St, new THREE.CylinderGeometry(1.4, 1.4, .3, 24).rotateX(PI / 2), fx + nx * .15, 23.6, fz + nz * .15, ry); // a stone roundel
  }
  for (const [a, b] of [[[-ts / 2, tz + ts / 2], [ts / 2, tz + ts / 2]], [[-ts / 2, tz - ts / 2], [ts / 2, tz - ts / 2]], [[-ts / 2, tz - ts / 2], [-ts / 2, tz + ts / 2]], [[ts / 2, tz - ts / 2], [ts / 2, tz + ts / 2]]]) crenel(k, St, a, b, th);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (ts / 2 - .3), z = tz + sz * (ts / 2 - .3);
    k.add(Bk, new THREE.CylinderGeometry(1.1, 1.1, 8, 8), x, th - 2, z); k.add(St, new THREE.CylinderGeometry(1.25, 1.25, .4, 8), x, th + 2, z); k.add(slate(), new THREE.ConeGeometry(1.25, 6, 8), x, th + 5.2, z); finial(k, M.iron, x, th + 8.2, z, .8, D); }
  pyramid(k, slate(), ts - .6, 15, 0, th, tz); finial(k, M.iron, 0, th + 15, tz, 2.2, D);
  for (const [ry, fx, fz] of [[0, 0, tz + 2.4], [PI, 0, tz - 2.4], [PI / 2, 2.4, tz], [-PI / 2, -2.4, tz]]) { // gabled lucarnes on the pyramid
    k.add(slate(), new THREE.BoxGeometry(1.8, 2.6, 1.8), fx, th + 3.6, fz, ry); k.add(rmat('void'), new THREE.ShapeGeometry(opening2(1, 1.8), 4), fx + Math.sin(ry) * .92, th + 2.6, fz + Math.cos(ry) * .92, ry); }
}
// a pointed opening's outline, w wide and h tall from its foot (for glass and shadow set on a wall)
const opening2 = (w, h) => { const s = new THREE.Shape(), r = w / 2, sp = h - .866 * w; s.moveTo(-r, 0); s.lineTo(-r, sp); s.absarc(r, sp, w, PI, PI * 2 / 3, true); s.absarc(-r, sp, w, PI / 3, 0, true); s.lineTo(r, 0); s.lineTo(-r, 0); return s; };
// a hood mould over a pointed arch: a band following its curve, from the springing up
const hood = (w, t) => { const s = new THREE.Shape(), r = w / 2, R = w + t, th = Math.acos(-r / R); s.moveTo(-r - t, 0); s.absarc(r, 0, R, PI, th, true); s.absarc(-r, 0, R, PI - th, 0, true); s.lineTo(r, 0); s.absarc(-r, 0, w, 0, PI / 3, false); s.absarc(r, 0, w, PI * 2 / 3, PI, false); s.lineTo(-r - t, 0); return s; };

export function highCourt(k) { lod(k, (kk, D) => court(kk, D), 320); }
