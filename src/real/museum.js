import * as THREE from 'three';
import { M, rng } from '../kit.js';
import { rmat, lod, ring, PROF, column, entab, balustrade, rwin, pilaster, pediment, post } from './arch.js';

// The Indian Museum, rebuilt (1875, Walter Granville): an Italianate quadrangle round a garden court. Site frame: the front on
// Chowringhee at +z. Either side of the centre, two tiers of colonnaded verandas (Doric below, Ionic above, a balustrade between the
// upper columns) stand before the front range; in the middle a tall block with a giant hexastyle Corinthian portico, its pediment and
// steps. The other three ranges have two floors of pedimented windows; a cornice and a balustrade round the roof.

const H = 16, PL = 1.2, FL = 8.1; // the ranges' eaves, the veranda's plinth, the upper floor

function museum(k, D) {
  const Wt = rmat('plasterW'), q = rng(1875), op = () => (q() * 3) | 0;
  // the four ranges round the court (the outer faces x ±46, z -22 and 22; the court 72 × 24)
  k.box(Wt, 92, H, 10, 0, 0, 17); k.box(Wt, 92, H, 10, 0, 0, -17); for (const s of [-1, 1]) k.box(Wt, 10, H, 24, s * 41, 0, 0);
  for (const [w, d, x, z] of [[92, 10, 0, 17], [92, 10, 0, -17], [10, 24, -41, 0], [10, 24, 41, 0]]) k.add(rmat('roof'), new THREE.BoxGeometry(w - .4, .05, d - .4), x, H + .03, z);
  ring(k, Wt, PROF.base(1), 92, 44, 0, 0, 0); ring(k, Wt, PROF.course(1), 92, 44, 0, 0, FL - .5); ring(k, Wt, PROF.cornice(1.2), 92, 44, 0, 0, H - .7);
  k.box(M.grass, 72, .12, 24, 0, 0, 0);
  // windows: the sides and the back outside, two floors; the court's faces
  for (const [ry, fx, fz, w, n] of [[Math.PI / 2, 46, 0, 44, 9], [-Math.PI / 2, -46, 0, 44, 9], [Math.PI, 0, -22, 92, 17], [0, 0, -12, 72, 12], [Math.PI, 0, 12, 72, 12], [Math.PI / 2, -36, 0, 24, 4], [-Math.PI / 2, 36, 0, 24, 4]]) {
    const ax = Math.cos(ry), az = -Math.sin(ry), out = Math.abs(fz) > 20 || Math.abs(fx) > 40;
    for (let i = 0; i < n; i++) { const o = -w / 2 + w * (i + .5) / n, x = fx + ax * o, z = fz + az * o;
      rwin(k, D, 1.5, 3.4, x, 1.8, z, ry, { ped: out ? 'cornice' : null, open: op() }); rwin(k, D, 1.5, 3.2, x, FL + .8, z, ry, { ped: out ? (i % 2 ? 'seg' : 'tri') : null, open: op() }); }
  }
  for (const [a, b] of [[[-46, 22], [-46, -22]], [[46, 22], [46, -22]], [[-46, -22], [46, -22]], [[-46, 22], [-14, 22]], [[14, 22], [46, 22]]]) balustrade(k, Wt, a, b, H, 1, D, 4.6);
  // the verandas: a plinth, Doric columns, the upper floor, Ionic columns with a balustrade between, the entablature
  for (const s of [-1, 1]) {
    const x0 = s * 14.5, x1 = s * 46, cx = (x0 + x1) / 2, L = 31.5, n = 10;
    k.box(Wt, L, PL, 4, cx, 0, 24); k.box(Wt, L, .9, 4.2, cx, FL - .9, 24); k.add(rmat('marbleIn'), new THREE.BoxGeometry(L, .05, 4), cx, FL - .92, 24);
    k.box(Wt, L, .9, 4.4, cx, H - .9, 24.05); ring(k, Wt, PROF.cornice(.9), L, 4.4, cx, 24.05, H - .55);
    for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + .5) / n;
      column(k, Wt, x, 25.4, PL, FL - .9 - PL, .42, 'doric', D); column(k, Wt, x, 25.4, FL, H - .9 - FL, .36, 'ionic', D); post(k, x, 25.4, .55, PL, H);
      if (i < n - 1) { const xn = x0 + (x1 - x0) * (i + 1.5) / n; balustrade(k, Wt, [x + s * .45, 25.4], [xn - s * .45, 25.4], FL, 1, D, 99); }
      rwin(k, D, 1.6, 4, x, PL, 22, 0, { arch: true, open: op() }); rwin(k, D, 1.5, 3.3, x, FL + .7, 22, 0, { ped: 'cornice', open: op() }); }
    k.box(Wt, .9, H - PL, 4, x1 - s * .45, PL, 24); // the end piers
  }
  // the centre: a tall block, pilasters, an arched doorway; the giant portico on its podium, its entablature and pediment, steps
  const CH = 20; k.box(Wt, 28, CH, 8, 0, 0, 21.5); k.add(rmat('roof'), new THREE.BoxGeometry(27.6, .05, 7.6), 0, CH + .03, 21.5);
  ring(k, Wt, PROF.cornice(1.3), 28, 8, 0, 21.5, CH - .8); balustrade(k, Wt, [-14, 25.5], [14, 25.5], CH, 1, D, 3.5);
  for (const s of [-1, 1]) { for (const x of [12.2, 13.6]) pilaster(k, Wt, 1, s * x, 1.8, 25.5, 0, 12.5, D);
    rwin(k, D, 1.6, 4, s * 7, 2.6, 25.5, 0, { ped: 'tri', open: op() }); rwin(k, D, 1.5, 3.2, s * 7, 9.6, 25.5, 0, { ped: 'cornice', open: op() }); }
  rwin(k, D, 3, 6, 0, 1.8, 25.5, 0, { arch: true, open: 2 });
  const PY = 1.8, CZ = 29.2;
  k.box(Wt, 24, PY, 5.1, 0, 0, 28.05); for (let i = 0; i < 4; i++) k.box(Wt, 18, PY * (i + 1) / 4, .4, 0, 0, 30.8 + (3 - i) * .4);
  for (let i = 0; i < 6; i++) { const x = -10 + i * 4; column(k, Wt, x, CZ, PY, 12.5, .82, 'corinthian', D); post(k, x, CZ, 1, PY, PY + 12.5); }
  for (const s of [-1, 1]) { column(k, Wt, s * 10, 26.6, PY, 12.5, .82, 'corinthian', D); post(k, s * 10, 26.6, 1, PY, PY + 12.5); }
  const ye = PY + 12.5; entab(k, Wt, 23.4, 0, 27.65, ye, 1.6, 2.6); k.add(rmat('marbleIn'), new THREE.BoxGeometry(23, .05, 4), 0, ye - .02, 27.6);
  pediment(k, Wt, Wt, 24.2, 3.8, 0, ye + 2.5, 30.2, 4.7, D);
}

export function indianMuseum(k) { lod(k, (kk, D) => museum(kk, D), 320); }
