import * as THREE from 'three';
import { M, PI, rng } from '../kit.js';
import { rmat, lod, ring, PROF, column, entab, balustrade, rwin, pediment, figure, finial, post } from './arch.js';

// The Marble Palace, rebuilt (1835, Raja Rajendra Mullick): white marble, Neoclassical. Site frame: the front to the south (+z), the
// garden before it. A raised veranda runs across the front behind giant Corinthian columns; in the middle a hexastyle portico projects
// with its pediment and steps; balustrades with statues along the entablature and round the roof; two floors of tall windows with
// green louvred shutters. In the garden, a tiered fountain and four statues on pedestals.

const PL = 1.2, CH = 10.2, H = 13; // the veranda's plinth, the columns' height, the body's eaves

function palace(k, D) {
  const W = rmat('marble'), q = rng(1835), op = () => (q() * 3) | 0, ye = PL + CH;
  // the body, two floors of windows, a cornice, the roof balustrade
  k.box(W, 44, H, 22, 0, 0, -8); k.add(rmat('roof'), new THREE.BoxGeometry(43.6, .05, 21.6), 0, H + .03, -8);
  ring(k, W, PROF.base(1), 44, 22, 0, -8, 0); ring(k, W, PROF.course(1), 44, 22, 0, -8, 6.6); ring(k, W, PROF.cornice(1.2), 44, 22, 0, -8, H - .7);
  for (const [ry, fx, fz, w, n] of [[PI / 2, 22, -8, 22, 5], [-PI / 2, -22, -8, 22, 5], [PI, 0, -19, 44, 10]]) {
    const ax = Math.cos(ry), az = -Math.sin(ry);
    for (let i = 0; i < n; i++) { const o = -w / 2 + w * (i + .5) / n, x = fx + ax * o, z = fz + az * o;
      rwin(k, D, 1.6, 3.6, x, 1.8, z, ry, { ped: 'cornice', open: op() }); rwin(k, D, 1.6, 3.2, x, 7.6, z, ry, { ped: i % 2 ? 'seg' : 'tri', open: op() }); }
  }
  for (const [a, b] of [[[-22, 3], [-22, -19]], [[22, 3], [22, -19]], [[-22, -19], [22, -19]]]) balustrade(k, W, a, b, H, 1, D, 5.5);
  if (D) for (const [x, z] of [[-22, -19], [22, -19], [-22, -8], [22, -8]]) figure(k, W, x, H + 1, z, 1.9, 0, D);
  // the front wall's windows and doors behind the columns
  for (const x of [-20.6, -17, -13, -9, -3.4, 3.4, 9, 13, 17, 20.6]) { rwin(k, D, 1.7, 4.4, x, PL + .3, 3, 0, { arch: true, open: op() }); rwin(k, D, 1.6, 3.2, x, 7.6, 3, 0, { ped: 'tri', open: op() }); }
  rwin(k, D, 2.6, 5.6, 0, PL, 3, 0, { arch: true, open: 2 });
  // the veranda: plinth, floor, giant columns, entablature, balustrade with statues
  k.box(W, 44, PL, 6, 0, 0, 6); k.add(rmat('marbleIn'), new THREE.BoxGeometry(43.6, .02, 5.6), 0, PL + .01, 6);
  for (const s of [-1, 1]) {
    for (const x of [10.6, 15.2, 19.8]) { column(k, W, s * x, 8.3, PL, CH, .5, 'corinthian', D); post(k, s * x, 8.3, .7, PL, ye); }
    k.box(W, 1.4, CH, 1.4, s * 21.3, PL, 3.75); // the end piers against the body
    entab(k, W, 13.8, s * 15.1, 6, ye, 1, 5.1); k.add(rmat('marbleIn'), new THREE.BoxGeometry(13.4, .05, 5.4), s * 15.1, ye - .02, 6);
    balustrade(k, W, [s * 8.4, 8.8], [s * 22, 8.8], ye + 1.6, 1, D, 4.6);
    if (D) for (const x of [8.6, 13, 17.4, 21.8]) figure(k, W, s * x, ye + 2.6, 8.8, 1.8, 0, D);
  }
  // the portico: plinth and steps, six columns, entablature, pediment with its statues
  k.box(W, 18, PL, 5.2, 0, 0, 11.6); for (let i = 0; i < 4; i++) k.box(W, 11, PL * (4 - i) / 4, .4, 0, 0, 14.4 + i * .4);
  for (let i = 0; i < 6; i++) { const x = -7.5 + i * 3; column(k, W, x, 13.2, PL, CH, .55, 'corinthian', D); post(k, x, 13.2, .75, PL, ye); }
  entab(k, W, 17.6, 0, 11.3, ye, 1, 4.7); k.add(rmat('marbleIn'), new THREE.BoxGeometry(17, .05, 5), 0, ye - .02, 11.3);
  pediment(k, W, W, 18.4, 3.2, 0, ye + 1.55, 13.9, 5, D);
  if (D) { figure(k, W, 0, ye + 4.75, 12.4, 2, 0, D); for (const s of [-1, 1]) figure(k, W, s * 8.8, ye + 1.6, 13.3, 1.8, 0, D); }
  // the garden: the fountain and four statues on pedestals
  const fz = 24;
  k.add(W, new THREE.LatheGeometry([[5.2, 0], [5.3, .5], [5.1, .7], [4.6, .7], [4.6, .25], [0, .25]].map(([r, y]) => new THREE.Vector2(r, y)), D ? 40 : 16), 0, 0, fz);
  k.cyl(M.pond, 4.6, 4.6, .55, 0, 0, fz, D ? 40 : 16); post(k, 0, fz, 5.3, 0, 2);
  k.add(W, new THREE.LatheGeometry([[.9, 0], [.6, .3], [.45, 1.2], [.6, 1.5], [1.7, 1.75], [1.75, 1.9], [.5, 1.9], [.35, 2.5], [.5, 2.75], [1, 2.9], [1.05, 3], [.3, 3], [0, 3]].map(([r, y]) => new THREE.Vector2(r, y)), D ? 24 : 10), 0, .25, fz);
  if (D) { k.cyl(M.pond, 1.6, 1.6, .06, 0, 2.05, fz, 20); figure(k, W, 0, 3.25, fz, 1.4, PI, D); }
  else finial(k, W, 0, 3.25, fz, .8, 0);
  for (const [x, z] of [[-16, 16], [16, 16], [-16, 32], [16, 32]]) {
    k.box(W, 1.6, .3, 1.6, x, 0, z); k.box(W, 1.2, 1.5, 1.2, x, .3, z); k.box(W, 1.45, .25, 1.45, x, 1.8, z);
    figure(k, W, x, 2.05, z, 2, Math.atan2(-x, fz - z), D); post(k, x, z, 1, 0, 4);
  }
}

export function marblePalace(k) { lod(k, (kk, D) => palace(kk, D), 300); }
