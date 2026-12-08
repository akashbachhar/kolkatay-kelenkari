import * as THREE from 'three';
import { M, PI, rng } from '../kit.js';
import { rmat, lod, mould, PROF, column, balustrade, rwin, xform, post } from './arch.js';

// Jorasanko Thakurbari, rebuilt (the Tagores' house, 1785; now the Rabindra Bharati Museum). Site frame: the courtyard opens to +z. A
// red three-storey house in a U round a lawn: on the courtyard faces two tiers of white colonnaded verandas (the lower one on a low
// plinth you can walk along), the top floor flush above them; tall doors and windows with green louvred shutters and white frames,
// white bands and cornices, balustrades round the roofs; in the lawn Tagore's bronze bust on a moulded pedestal.

const H = 13.6, F1 = 4.6, F2 = 9.2, VD = 2.6; // the eaves, the floors, the verandas' depth

// one veranda range in its own frame: the house wall's face at z = 0 (looking +z), the veranda out to z = VD, L long, n bays
function range(k, D, q, L, n, gap = -1) {
  const Rd = rmat('red'), Wt = rmat('plasterW'), op = () => (q() * 3) | 0;
  k.box(Wt, L, .45, VD + .2, 0, 0, VD / 2 + .1); k.add(rmat('marbleIn'), new THREE.BoxGeometry(L - .2, .02, VD), 0, .46, VD / 2);
  for (let i = 0; i < n; i++) { const x = -L / 2 + L * (i + .5) / n;
    rwin(k, D, 1.6, 3.2, x, .45, 0, 0, { arch: true, open: op() }); rwin(k, D, 1.5, 2.9, x, F1 + .9, 0, 0, { ped: 'cornice', open: op() });
    if (i !== gap) rwin(k, D, 1.4, 2.5, x, F2 + .9, VD, 0, { ped: 'cornice', open: op() }); }
  for (let i = 0; i <= n; i++) { const x = -L / 2 + L * i / n;
    column(k, Wt, x, VD - .35, .45, F1 - .45, .24, 'doric', D); column(k, Wt, x, VD - .35, F1 + .35, F2 - F1 - .35, .22, 'doric', D); post(k, x, VD - .35, .4, .45, F2); }
  k.add(Wt, new THREE.BoxGeometry(L, .35, VD), 0, F1 + .175, VD / 2); k.add(Wt, new THREE.BoxGeometry(L, .3, VD + .2), 0, F1 + .2, VD / 2 + .1);
  for (let i = 0; i < n; i++) { const a = -L / 2 + L * i / n + .3, b = -L / 2 + L * (i + 1) / n - .3; balustrade(k, Wt, [a, VD - .35], [b, VD - .35], F1 + .35, .9, D, 9); }
  k.add(Rd, new THREE.BoxGeometry(L, H - F2, VD), 0, F2 + (H - F2) / 2, VD / 2);
  mould(k, Wt, PROF.course(1), [L / 2, VD], [-L / 2, VD], F2); mould(k, Wt, PROF.cornice(1), [L / 2, VD], [-L / 2, VD], H - .6);
  balustrade(k, Wt, [-L / 2, VD - .2], [L / 2, VD - .2], H, 1, D, 4);
}
// windows on a plain wall face at (fx, fz) looking along ry, w long, n bays, three floors
function face(k, D, q, fx, fz, ry, w, n) {
  const ax = Math.cos(ry), az = -Math.sin(ry), op = () => (q() * 3) | 0;
  for (let i = 0; i < n; i++) { const o = -w / 2 + w * (i + .5) / n, x = fx + ax * o, z = fz + az * o;
    rwin(k, D, 1.4, 2.8, x, 1, z, ry, { arch: true, open: op() }); rwin(k, D, 1.4, 2.8, x, F1 + .9, z, ry, { ped: 'cornice', open: op() }); rwin(k, D, 1.3, 2.5, x, F2 + .9, z, ry, { ped: 'cornice', open: op() }); }
}

function house(k, D) {
  const Rd = rmat('red'), Wt = rmat('plasterW'), q = rng(1861);
  // the cores: the back block, the two wings
  k.box(Rd, 52, H, 11.4, 0, 0, -12.7); for (const s of [-1, 1]) k.box(Rd, 10.4, H, 28, s * 20.8, 0, 7);
  k.add(rmat('roof'), new THREE.BoxGeometry(51.6, .05, 14), 0, H + .03, -11.4); for (const s of [-1, 1]) k.add(rmat('roof'), new THREE.BoxGeometry(12.6, .05, 25.4), s * 19.7, H + .03, 8.3);
  // the verandas on the courtyard faces
  xform(k, 0, kk => range(kk, D, q, 31.2, 7, 3), 0, -7);
  for (const s of [-1, 1]) xform(k, -s * PI / 2, kk => range(kk, D, q, 25.4, 6), s * 15.6, 8.3); // the wings' verandas face each other
  // the outer faces, bands, cornices and plain parapets
  face(k, D, q, 0, -18.4, PI, 52, 12);
  for (const s of [-1, 1]) { face(k, D, q, s * 26, 7, s * PI / 2, 28, 6); face(k, D, q, s * 20.8, 21, 0, 10.4, 2); face(k, D, q, s * 26, -12.7, s * PI / 2, 11.4, 2); }
  const out = [[[26, 21], [26, -18.4]], [[26, -18.4], [-26, -18.4]], [[-26, -18.4], [-26, 21]], [[-26, 21], [-15.6, 21]], [[15.6, 21], [26, 21]]]; // (each run b → a)
  for (const [a, b] of out) { mould(k, Wt, PROF.course(1), b, a, F1 - .1); mould(k, Wt, PROF.course(1), b, a, F2); mould(k, Wt, PROF.cornice(1), b, a, H - .6);
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); k.add(Wt, new THREE.BoxGeometry(L, .9, .3), (a[0] + b[0]) / 2, H + .45, (a[1] + b[1]) / 2, Math.atan2(dx, dz) + PI / 2); }
  for (const s of [-1, 1]) { k.box(Wt, .7, H, .7, s * 26, 0, 21); k.box(Wt, .7, H, .7, s * 26, 0, -18.4); }
  // the lawn and the bust of Tagore on its pedestal
  k.box(M.grass, 30, .08, 24, 0, 0, 9.5); k.box(M.gravel, 3, .1, 24, 0, 0, 9.5);
  k.box(Wt, 1.9, .35, 1.9, 0, 0, 10); k.box(Wt, 1.4, 1.9, 1.4, 0, .35, 10); k.box(Wt, 1.7, .25, 1.7, 0, 2.25, 10);
  const Bz = rmat('bronze'); k.add(Bz, new THREE.CylinderGeometry(.42, .62, .7, D ? 14 : 6), 0, 2.85, 10); k.add(Bz, new THREE.SphereGeometry(.3, D ? 14 : 6, 10).scale(1, 1.2, 1.05), 0, 3.48, 10);
  if (D) { k.add(Bz, new THREE.ConeGeometry(.24, .7, 10).rotateX(PI), 0, 3.05, 10.18); k.add(Bz, new THREE.SphereGeometry(.31, 12, 8, 0, PI * 2, 0, PI / 2).scale(1, .6, 1.05), 0, 3.62, 9.98); } // his beard, his hair
}

export function jorasanko(k) { lod(k, (kk, D) => house(kk, D), 280); }
