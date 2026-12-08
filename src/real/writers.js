import * as THREE from 'three';
import { M, PI, rng } from '../kit.js';
import { rmat, lod, mould, ring, PROF, column, entab, archWall, balustrade, figure, xform, block, post, rwin, pilaster, pediment } from './arch.js';

// Writers' Building (Mahakaran), rebuilt: the long red Greco-Roman front on B.B.D. Bagh (1777, refronted 1889), in the game's length
// (116 m, the real one about 150). Site frame: +z south to Lal Dighi. A rusticated ground floor of arched windows, two upper floors of
// tall windows (alternate triangular and segmental pediments on the first, cornices on the second) between giant Corinthian pilasters,
// little balustrades under the first floor's windows, green louvred shutters, some open. The central block projects with a giant
// hexastyle Corinthian portico on an arcaded base, a pediment and Minerva on top; the end blocks project too, tetrastyle with pediments.
// A full cornice, a balustraded parapet, statue groups along it. Near and far versions (lod).

const G1 = 5.4, G2 = 10.4, TOP = 15.2, L = 116, DP = 22; // floors' lines, the main cornice, length, depth

// a run of bays along a front (built facing +z, the wall's face at z): pilasters between them, windows on three floors
function bays(k, D, x0, x1, n, z, q, pil = true) {
  const tr = rmat('plasterW'), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + w * (i + .5), op = () => (q() * 3) | 0;
    rwin(k, D, 1.5, 3.1, x, .9, z, 0, { arch: true, open: op() });
    rwin(k, D, 1.45, 2.9, x, G1 + .95, z, 0, { ped: i % 2 ? 'seg' : 'tri', open: op() });
    rwin(k, D, 1.4, 2.5, x, G2 + 1, z, 0, { ped: 'cornice', open: op() });
    if (D) balustrade(k, tr, [x - 1.05, z + .28], [x + 1.05, z + .28], G1 + .12, .72, D, 3);
  }
  if (pil) for (let i = 0; i <= n; i++) pilaster(k, tr, .72, x0 + w * i, G1, z, 0, TOP - G1, D);
  // rustication on the ground floor: white bands across the red, between the windows
  const bw = (w - 2) / 2;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) for (let y = .9; y < G1 - .3; y += .9) k.add(tr, new THREE.BoxGeometry(bw, .1, .06), x0 + w * (i + .5) + s * (1 + bw / 2), y, z + .03);
}
// a projecting block on the front: w wide, its face at z1 (from the main front at z0), h tall; a giant order in front of it
function block2(k, D, q, cx, w, z0, z1, h, cols, pedW, pedH) {
  const R = rmat('red'), tr = rmat('plasterW');
  k.box(R, w, h, z1 - z0, cx, 0, (z0 + z1) / 2);
  ring(k, tr, PROF.course(1.1), w, z1 - z0, cx, (z0 + z1) / 2, G1 - .22);
  // the ground floor: an arcade standing out in front, arches into a shaded porch
  const n = cols - 1, pw = w - 2, open = Array.from({ length: n }, (_, i) => ({ x: -pw / 2 + pw * (i + .5) / n, w: Math.min(3.2, pw / n * .62), h: 4.2, y: 0 }));
  archWall(k, tr, pw, G1, 1.2, cx, 0, z1 + 2.4, 0, open, rmat('void'), 1.05, D);
  for (let i = 0; i <= n; i++) { const px = cx - pw / 2 + pw * i / n, pwid = i === 0 || i === n ? (pw / n - open[0].w) / 2 : pw / n - open[0].w; block(k, px + (i === 0 ? pwid / 2 : i === n ? -pwid / 2 : 0), z1 + 1.8, pwid, 1.2, 0, G1); }
  k.add(tr, new THREE.BoxGeometry(pw, .5, 2.6), cx, G1 + .25, z1 + 1.3); // the floor of the portico over the arcade
  balustrade(k, tr, [cx - pw / 2, z1 + 2.3], [cx + pw / 2, z1 + 2.3], G1 + .5, .9, D, pw / n);
  for (let i = 0; i < cols; i++) { const x = cx - pw / 2 + pw * i / n; column(k, rmat('plasterW'), x, z1 + 1.6, G1 + .5, TOP - G1 - .5, .5, 'corinthian', D); }
  entab(k, tr, pw + 1, cx, z1 + .9, TOP, 1.1, 1.6);
  for (let i = 0; i < cols - 1; i++) { const x = cx - pw / 2 + pw * (i + .5) / n; rwin(k, D, 1.6, 3.2, x, G1 + 1.4, z1, 0, { ped: 'tri', open: (q() * 3) | 0 }); rwin(k, D, 1.5, 2.4, x, G2 + 1.1, z1, 0, { ped: 'cornice', open: (q() * 3) | 0 }); }
  pediment(k, tr, R, pedW, pedH, cx, TOP + 1.75, z1 + 2.6, 3.6, D);
  return TOP + 1.75 + pedH;
}

function front(k, D, q) {
  const R = rmat('red'), tr = rmat('plasterW'), z = DP / 2;
  bays(k, D, -42.5, -13, 8, z, q); bays(k, D, 13, 42.5, 8, z, q);
  // the central block: Minerva on the pediment; the end blocks
  const top = block2(k, D, q, 0, 26, z, z + 4, TOP + 3, 6, 25, 4.2);
  k.box(tr, 2.2, 1.2, 2, 0, top - .2, z + 5.6); figure(k, rmat('plasterW'), 0, top + 1, z + 5.6, 3.6, 0, D);
  for (const s of [-1, 1]) { k.box(tr, 1.6, 1, 1.6, s * 12, TOP + 1.75, z + 5.7); figure(k, tr, s * 12, TOP + 2.75, z + 5.7, 2.4, -s * .4, D); }
  for (const s of [-1, 1]) block2(k, D, q, s * 50, 15, z, z + 2.5, TOP + 1.5, 4, 14, 2.8);
  // the steps up to the central arcade
  for (let i = 0; i < 3; i++) k.box(tr, 20 - i, .18 * (i + 1), 1.2 * (3 - i), 0, 0, z + 6.4 + 1.2 * (3 - i) / 2 + .0);
}

function writers(k, D) {
  const R = rmat('red'), tr = rmat('plasterW'), q = rng(1777);
  k.box(R, L, TOP, DP, 0, 0, 0);
  ring(k, tr, PROF.base(.9), L, DP, 0, 0, 0); ring(k, tr, PROF.course(1.1), L, DP, 0, 0, G1 - .22); ring(k, tr, PROF.course(.9), L, DP, 0, 0, G2 - .18);
  k.add(rmat('roof'), new THREE.BoxGeometry(L, 1.1, DP), 0, TOP + .55, 0); ring(k, tr, [[0, 0], [.08, 0], [.08, 1.1], [0, 1.1]], L, DP, 0, 0, TOP); ring(k, tr, PROF.cornice(1.3), L + .16, DP + .16, 0, 0, TOP + .6); // the roof, the frieze, the cornice
  front(k, D, q);
  // the sides: five bays; the back: a plain run of windows
  for (const s of [-1, 1]) xform(k, s * PI / 2, kk => bays(kk, D, -9, 9, 5, L / 2, q), 0, 0);
  xform(k, PI, kk => { for (let i = 0; i < 30; i++) { const x = -54 + i * 108 / 29; for (const [y, h] of [[1, 2.8], [G1 + 1, 2.8], [G2 + 1, 2.4]]) rwin(kk, D, 1.3, h, x, y, DP / 2, 0, { ped: y > 1 ? 'cornice' : null, open: (q() * 3) | 0 }); } });
  // the parapet: a balustrade round the roof, pedestals with statue groups along the front
  const yp = TOP + 1.1, h = 1.1;
  for (const [a, b] of [[[-L / 2, DP / 2], [L / 2, DP / 2]], [[-L / 2, -DP / 2], [L / 2, -DP / 2]], [[-L / 2, -DP / 2], [-L / 2, DP / 2]], [[L / 2, -DP / 2], [L / 2, DP / 2]]]) balustrade(k, tr, a, b, yp, h, D, 3.69);
  for (const x of [-57.4, -42.5, -27.75, 27.75, 42.5, 57.4]) { k.add(tr, new THREE.BoxGeometry(1.5, 1.6, 1.5), x, yp + .8, DP / 2 - .2); figure(k, tr, x, yp + 1.6, DP / 2 - .2, 2.3, 0, D); }
}

export function writersBuilding(k) { lod(k, (kk, D) => writers(kk, D), 300); }
