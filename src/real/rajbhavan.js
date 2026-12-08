import * as THREE from 'three';
import { M, PI, rng } from '../kit.js';
import { rmat, lod, ring, PROF, column, entab, balustrade, rwin, pediment, domeL, finial, figure } from './arch.js';

// Raj Bhavan, rebuilt (1803, Charles Wyatt, after Kedleston Hall). Site frame: the north front at +z. The central block of three floors
// (a rusticated ground floor, the tall piano nobile, an attic) under a cornice and balustrade, its low ribbed dome on a windowed drum;
// on the front a giant hexastyle Ionic portico standing on the ground floor, with its pediment, reached by a long flight of steps; four
// corner pavilions joined to the centre by curved corridors. (The compound is closed to the player: its walls and collider are kept.)

const G = 4.6, TOP = 14; // the ground floor's height, the eaves

function wins(k, D, q, fx, fz, ry, w, n, rows) { const ax = Math.cos(ry), az = -Math.sin(ry);
  for (let i = 0; i < n; i++) { const o = -w / 2 + w * (i + .5) / n, x = fx + ax * o, z = fz + az * o;
    for (const [y, h, o2] of rows) rwin(k, D, 1.5, h, x, y, z, ry, { ...o2, open: (q() * 3) | 0 }); } }

function bhavan(k, D) {
  const W = rmat('plasterW'), q = rng(1803), seg = D ? 40 : 16;
  const rows = [[1.4, 2.4, { arch: true }], [G + 1, 3.6, { ped: 'tri' }], [G + 6.4, 2, {}]];
  // the central block
  k.box(W, 36, TOP, 24, 0, 0, 0); k.add(rmat('roof'), new THREE.BoxGeometry(35.6, .05, 23.6), 0, TOP + .03, 0);
  ring(k, W, PROF.base(1), 36, 24, 0, 0, 0); ring(k, W, PROF.course(1.2), 36, 24, 0, 0, G - .4); ring(k, W, PROF.course(.9), 36, 24, 0, 0, G + 5.8); ring(k, W, PROF.cornice(1.3), 36, 24, 0, 0, TOP - .8);
  if (D) for (let y = .9; y < G - .5; y += .9) ring(k, W, [[0, 0], [.06, .02], [.06, .12], [0, .14]], 36, 24, 0, 0, y); // the rustication's joints
  wins(k, D, q, 18, 0, PI / 2, 24, 5, rows); wins(k, D, q, -18, 0, -PI / 2, 24, 5, rows); wins(k, D, q, 0, -12, PI, 36, 9, rows);
  for (const x of [-15, -11.4, 11.4, 15]) for (const [y, h, o] of rows) rwin(k, D, 1.5, h, x, y, 12, 0, { ...o, open: (q() * 3) | 0 });
  for (const [a, b] of [[[-18, 12], [-10, 12]], [[10, 12], [18, 12]], [[18, 12], [18, -12]], [[-18, 12], [-18, -12]]]) balustrade(k, W, a, b, TOP, 1, D, 4.5);
  balustrade(k, W, [-18, -12], [18, -12], TOP, 1, 0, 4.5); // (the back's is a plain pierced parapet: turned balusters all round cost ~100k triangles)
  // the dome: a drum with windows, the ribbed dome, the lantern
  k.cyl(W, 7, 7, 3.2, 0, TOP, 0, seg); k.add(W, new THREE.LatheGeometry([[7.25, 0], [7.25, .4], [7.5, .55], [7.5, .75], [0, .75]].map(([r, y]) => new THREE.Vector2(r, y)), seg), 0, TOP + 3.2, 0);
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * PI * 2; rwin(k, D, 1, 1.8, Math.cos(a) * 7.02, TOP + .6, Math.sin(a) * 7.02, PI / 2 - a, { arch: true, open: 2 }); }
  domeL(k, rmat('slate'), 7.1, 4.6, 0, TOP + 3.9, 0, 'hemi', D, 16, W);
  k.cyl(W, 1.3, 1.5, 1.8, 0, TOP + 8.4, 0, 12); domeL(k, rmat('slate'), 1.4, 1, 0, TOP + 10.2, 0, 'hemi', D); finial(k, M.gold, 0, TOP + 11.1, 0, .9, D);
  // the portico: six giant Ionic columns on the ground floor's projection, entablature, pediment with the arms
  k.box(W, 20, G, 7, 0, 0, 15.5); for (let y = .9; D && y < G - .5; y += .9) k.box(W, 20.12, .1, 7.12, 0, y, 15.5);
  for (const x of [-6, 0, 6]) rwin(k, D, 2.4, 3.2, x, .2, 19, 0, { arch: true, open: 2 });
  k.add(rmat('marbleIn'), new THREE.BoxGeometry(19.6, .04, 6.6), 0, G + .02, 15.5);
  for (let i = 0; i < 6; i++) { const x = -9 + i * 3.6; column(k, W, x, 18, G, 8.2, .6, 'ionic', D); }
  for (const s of [-1, 1]) column(k, W, s * 9, 13.6, G, 8.2, .6, 'ionic', D);
  const ye = G + 8.2; entab(k, W, 20, 0, 15.6, ye, 1.1, 5.4); pediment(k, W, W, 21, 3.4, 0, ye + 1.7, 19, 7.4, D);
  if (D) { k.add(rmat('bronze'), new THREE.CircleGeometry(.9, 16), 0, ye + 2.9, 19.04); figure(k, W, 0, ye + 5.1, 18.4, 2, 0, D); }
  balustrade(k, W, [-10, 19.2], [-10, 12], G, 1, D, 3.5); balustrade(k, W, [10, 19.2], [10, 12], G, 1, D, 3.5);
  // the flight of steps down to the drive, with its parapets
  const n = 15; for (let i = 0; i < n; i++) k.box(W, 12, G * (n - i) / n, .9, 0, 0, 19.45 + i * .9);
  for (const s of [-1, 1]) { const g = new THREE.Shape(); g.moveTo(0, 0); g.lineTo(0, G + 1); g.lineTo(n * .9, 1.1); g.lineTo(n * .9, 0); g.lineTo(0, 0);
    k.add(W, new THREE.ExtrudeGeometry(g, { depth: .6, bevelEnabled: false }).rotateY(-PI / 2), s * 6.3 - .3, 0, 19); }
  // the corner pavilions, and the curved corridors to them
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const px = sx * 34, pz = sz * 19;
    k.box(W, 15, 11, 15, px, 0, pz); k.add(rmat('roof'), new THREE.BoxGeometry(14.6, .05, 14.6), px, 11.03, pz);
    ring(k, W, PROF.base(.9), 15, 15, px, pz, 0); ring(k, W, PROF.course(1), 15, 15, px, pz, G - .4); ring(k, W, PROF.cornice(1.1), 15, 15, px, pz, 10.3);
    const pr = [[1.4, 2.4, { arch: true }], [G + 1, 3.4, { ped: 'cornice' }]];
    wins(k, D, q, px + sx * 7.5, pz, sx > 0 ? PI / 2 : -PI / 2, 15, 3, pr); wins(k, D, q, px, pz + sz * 7.5, sz > 0 ? 0 : PI, 15, 3, pr);
    for (const [a, b] of [[[px - 7.5, pz - 7.5], [px + 7.5, pz - 7.5]], [[px - 7.5, pz + 7.5], [px + 7.5, pz + 7.5]], [[px - 7.5, pz - 7.5], [px - 7.5, pz + 7.5]], [[px + 7.5, pz - 7.5], [px + 7.5, pz + 7.5]]]) balustrade(k, W, a, b, 11, .9, 0, 3.8); // (plain, as above)
    // the corridor: a quarter circle round (sx 18, sz 19) from the block's side to the pavilion's inner face
    const cx = sx * 18, cz = sz * 19, R = 8.5, m = D ? 8 : 4;
    for (let i = 0; i < m; i++) { const a = (i + .5) / m * PI / 2, x = cx + sx * Math.sin(a) * R, z = cz - sz * Math.cos(a) * R, L = R * PI / 2 / m + .25;
      const ry = Math.atan2(-sz * Math.sin(a), sx * Math.cos(a)), inn = Math.atan2(-sx * Math.sin(a), sz * Math.cos(a)); // along the arc; facing its centre (the front and back courts)
      k.add(W, new THREE.BoxGeometry(L, 8, 5), x, 4, z, ry); k.add(rmat('roof'), new THREE.BoxGeometry(L, .05, 4.6), x, 8.03, z, ry); k.add(W, new THREE.BoxGeometry(L + .1, .5, 5.4), x, 7.75, z, ry);
      const ox = x - sx * Math.sin(a) * 2.5, oz = z + sz * Math.cos(a) * 2.5;
      rwin(k, D, 1.3, 2.4, ox, 1.4, oz, inn, { arch: true, open: (q() * 3) | 0 }); rwin(k, D, 1.3, 2, ox, G + .8, oz, inn, { ped: 'cornice', open: (q() * 3) | 0 }); }
  }
}

export function rajBhavan(k) { lod(k, (kk, D) => bhavan(kk, D), 340); }
