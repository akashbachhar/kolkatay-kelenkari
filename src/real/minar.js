import * as THREE from 'three';
import { M, PI } from '../kit.js';
import { rmat, lod, balustrade, domeL, finial, archShape, post } from './arch.js';

// Shaheed Minar (the Ochterlony Monument, 1828, J. P. Parker), rebuilt: a stepped round platform; the Egyptian pedestal, its walls
// leaning in, a roll at the foot and the flaring gorge cornice, a doorway with a battered frame on the south (+z); the fluted shaft
// rising from a moulded base; the first balcony on corbels with its railing; the slimmer upper stage with slit windows; the second
// balcony; the Turkish cupola: an eight-sided kiosk of open arches, its eave, the dome and a gilt finial. 48 m to the tip.

// a fluted shaft: r0 at the foot to r1 at the top, h tall, n flutes cut d deep
function fluted(r0, r1, h, n, d, D) {
  const rs = D ? n * 4 : 16, g = new THREE.CylinderGeometry(r1, r0, h, rs, D ? 6 : 1, true).translate(0, h / 2, 0), p = g.attributes.position;
  if (D) for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), k = 1 - d / r * Math.max(0, Math.cos(a * n)) ** 2; p.setX(i, x * k); p.setZ(i, z * k); }
  g.computeVertexNormals(); return g;
}
const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

function minar(k, D) {
  const Wt = rmat('plasterW'), St = rmat('sandstone'), seg = D ? 40 : 16, dark = rmat('void');
  // the platform, two steps
  k.cyl(St, 10.5, 10.6, .4, 0, 0, 0, seg); k.cyl(St, 9.8, 9.9, .8, 0, 0, 0, seg);
  // the pedestal: a roll at the foot, the battered drum, a torus, the gorge cornice and its fillet
  k.add(Wt, lathe([[7.15, 0], [7.15, .2], [7.3, .35], [7.15, .5], [6.95, .55], [6.2, 4.6], [6.3, 4.7], [6.3, 4.85], [6.15, 4.95], [6.6, 5.4], [7.2, 5.75], [7.25, 5.95], [7.25, 6.15], [6.9, 6.2], [3.9, 6.2]], seg), 0, .8, 0); post(k, 0, 0, 7.2, .8, 60);
  // the doorway on the south: a dark opening in a battered frame, a lintel with the winged disc's band
  const dz = 6.92, ry = 0;
  k.add(dark, new THREE.PlaneGeometry(1.7, 2.8).translate(0, 1.4, 0), 0, .8 + .55, dz - .2, ry);
  const fr = new THREE.Shape(); fr.moveTo(-1.6, 0); fr.lineTo(1.6, 0); fr.lineTo(1.35, 3.8); fr.lineTo(-1.35, 3.8); fr.lineTo(-1.6, 0);
  const hole = new THREE.Path(); hole.moveTo(-.85, 0); hole.lineTo(.85, 0); hole.lineTo(.85, 2.8); hole.lineTo(-.85, 2.8); hole.lineTo(-.85, 0); fr.holes.push(hole);
  k.add(Wt, new THREE.ExtrudeGeometry(fr, { depth: .45, bevelEnabled: false }), 0, 1.35, dz - .3); k.box(Wt, 3.4, .5, .6, 0, 5.1, dz - .05);
  // the shaft: a moulded base, the fluted column, a necking
  const y0 = 7; k.add(Wt, lathe([[3.9, 0], [4.05, .15], [4.05, .4], [3.85, .55], [3.95, .75], [3.75, .9], [3.7, 1]], seg), 0, y0, 0);
  k.add(Wt, fluted(3.7, 2.75, 23.5, 20, .16, D), 0, y0 + 1, 0); k.cyl(Wt, 2.85, 2.85, .3, 0, y0 + 24.5, 0, seg);
  // a balcony: corbels under a slab, the railing round it
  const balcony = (y, r, rb) => {
    k.add(Wt, lathe([[rb, 0], [rb + .15, .2], [r - .2, 1.05], [r, 1.15], [r, 1.45], [rb, 1.45]], seg), 0, y, 0);
    if (D) for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; k.add(Wt, new THREE.BoxGeometry(.3, 1, (r - rb) * .9).translate(0, .5, (r - rb) * .45), Math.cos(a) * rb, y, Math.sin(a) * rb, PI / 2 - a); }
    const n = D ? 24 : 10, rr = r - .15;
    for (let i = 0; i < n; i++) { const a0 = i / n * PI * 2, a1 = (i + 1) / n * PI * 2; balustrade(k, Wt, [Math.cos(a0) * rr, Math.sin(a0) * rr], [Math.cos(a1) * rr, Math.sin(a1) * rr], y + 1.45, 1, D, 99); }
  };
  const yb1 = y0 + 24.8; balcony(yb1, 4.7, 2.85);
  // the upper stage: a plain drum with slit windows, a band
  const yu = yb1 + 1.45; k.add(Wt, lathe([[2.55, 0], [2.4, 6.8], [2.5, 6.9], [2.5, 7.1], [0, 7.1]], seg), 0, yu, 0);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; for (const yy of [1.6, 4.3]) k.add(dark, new THREE.ShapeGeometry(archShape(.5, 1.5), D ? 6 : 2), Math.cos(a) * 2.52, yu + yy, Math.sin(a) * 2.52, PI / 2 - a); }
  const yb2 = yu + 7.1; balcony(yb2, 3.8, 2.5);
  // the cupola: eight piers with open arches between, the eave, the dome and its finial
  const yk = yb2 + 1.45, kh = 3.6, kr = 2.05;
  k.cyl(dark, 1.6, 1.6, kh, 0, yk, 0, 8);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, b = a + PI / 8;
    k.add(Wt, new THREE.BoxGeometry(.5, kh, .5), Math.cos(a) * kr, yk + kh / 2, Math.sin(a) * kr, PI / 2 - a);
    if (D) { const w = 2 * kr * Math.sin(PI / 8) - .5, sp = new THREE.Shape(); sp.moveTo(-w / 2 - .05, kh); sp.lineTo(w / 2 + .05, kh); sp.lineTo(w / 2 + .05, 0);
      sp.lineTo(w / 2, 0); sp.lineTo(w / 2, kh - 1.1 - w / 2); sp.absarc(0, kh - 1.1 - w / 2, w / 2, 0, PI, false); sp.lineTo(-w / 2, 0); sp.lineTo(-w / 2 - .05, 0); sp.lineTo(-w / 2 - .05, kh);
      k.add(Wt, new THREE.ExtrudeGeometry(sp, { depth: .25, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -.12), Math.cos(b) * kr * Math.cos(PI / 8), yk, Math.sin(b) * kr * Math.cos(PI / 8), PI / 2 - b); }
    else k.add(Wt, new THREE.BoxGeometry(1.1, .9, .2), Math.cos(b) * kr * .92, yk + kh - .45, Math.sin(b) * kr * .92, PI / 2 - b); }
  const ye = yk + kh; k.add(Wt, lathe([[2.2, 0], [2.85, .35], [2.85, .5], [2.2, .6], [0, .6]], 8), 0, ye, 0);
  k.cyl(Wt, 1.95, 2.05, .5, 0, ye + .6, 0, seg); domeL(k, Wt, 1.95, 2.6, 0, ye + 1.1, 0, 'raised', D);
  finial(k, M.gold, 0, ye + 3.5, 0, 1.3, D);
}

export function shaheedMinar(k) { lod(k, (kk, D) => minar(kk, D), 420); }
