import * as THREE from 'three';
import { M, PI } from '../kit.js';
import { rmat, lod, ring, PROF, column, balustrade, post, finial } from './arch.js';

// The Prinsep Memorial at Prinsep Ghat, rebuilt (1843, W. Fitzgerald; Palladian, after James Prinsep). Site frame: its long axis along
// x. An open pavilion of giant Ionic columns, eight down each long side and four across each end, on a moulded plinth with steps
// all round (you can climb up and walk among the columns); a full entablature, a coffered ceiling, a balustrade round the roof and
// the raised attic carrying the inscription. Victorian lamp posts at its corners.

const PL = 1.2, CH = 8.6, X = 13.5, Z = 5.6; // the plinth, the columns' height, the colonnade's half length and half width

function memorial(k, D) {
  const W = rmat('marble'), Fl = rmat('marbleIn'), yt = PL + CH;
  // the plinth, its mouldings and the steps (three of 0.4 m) on every side
  k.box(W, 31, PL, 15, 0, 0, 0); ring(k, W, PROF.base(.8), 31, 15, 0, 0, 0); ring(k, W, PROF.course(.8), 31, 15, 0, 0, PL - .18);
  k.add(Fl, new THREE.BoxGeometry(30.4, .03, 14.4), 0, PL + .015, 0);
  for (let i = 0; i < 2; i++) { const h = PL * (2 - i) / 3, o = .45 + i * .45;
    for (const s of [-1, 1]) { k.box(W, 24, h, .45, 0, 0, s * (7.5 + o - .225)); k.box(W, .45, h, 9, s * (15.5 + o - .225), 0, 0); } }
  // the colonnade: eight down each side, four across each end (the corners shared)
  const cols = [];
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) cols.push([-X + i * 2 * X / 7, s * Z]);
  for (const s of [-1, 1]) for (const z of [-Z / 3, Z / 3]) cols.push([s * X, z]);
  for (const [x, z] of cols) { column(k, W, x, z, PL, CH, .6, 'ionic', D); post(k, x, z, .75, PL, yt); }
  // the entablature as one block over the columns: architrave, frieze, the cornice round it; the coffered ceiling under it
  const ew = 2 * X + 1.9, ed = 2 * Z + 1.9;
  k.add(W, new THREE.BoxGeometry(ew, 1.5, ed), 0, yt + .75, 0);
  ring(k, W, PROF.course(.9), ew, ed, 0, 0, yt + .55); ring(k, W, PROF.cornice(1.2), ew, ed, 0, 0, yt + 1.5);
  k.add(Fl, new THREE.BoxGeometry(ew - 2.6, .04, ed - 2.6), 0, yt - .02, 0);
  if (D) { for (let i = 0; i < 6; i++) k.add(W, new THREE.BoxGeometry(.45, .5, 2 * Z).translate(0, -.25, 0), -X + 2 * X / 7 * (i + 1), yt, 0); // the ceiling's beams, framing coffers
    for (const z of [-Z / 3, Z / 3]) k.add(W, new THREE.BoxGeometry(2 * X, .4, .4).translate(0, -.2, 0), 0, yt, z); }
  const yr = yt + 1.5 + .75; // the roof's top
  k.add(rmat('roof'), new THREE.BoxGeometry(ew - .2, .05, ed - .2), 0, yr - .72, 0);
  // the balustrade round the roof, with plain blocks at the corners
  const bx = ew / 2 - .4, bz = ed / 2 - .4;
  for (const [a, b] of [[[-bx, bz], [bx, bz]], [[-bx, -bz], [bx, -bz]], [[-bx, -bz], [-bx, bz]], [[bx, -bz], [bx, bz]]]) balustrade(k, W, a, b, yr - .75, 1, D, 4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.add(W, new THREE.BoxGeometry(1, 1.3, 1), sx * bx, yr - .1, sz * bz); if (D) finial(k, W, sx * bx, yr + .55, sz * bz, .7, D); }
  // the attic: a raised block with mouldings, the inscription on its long faces, a low pediment-like cap
  k.add(W, new THREE.BoxGeometry(18, 1.9, 7), 0, yr - .75 + .95, 0); ring(k, W, PROF.cornice(.8), 18, 7, 0, 0, yr - .75 + 1.4); ring(k, W, PROF.base(.6), 18, 7, 0, 0, yr - .75);
  if (D) for (const s of [-1, 1]) for (const x of [-7.6, 7.6]) k.add(W, new THREE.BoxGeometry(1.2, 1.5, .2), x, yr - .75 + .95, s * 3.55); // the attic's end panels
  // Victorian lamp posts at the corners of the steps
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * 18.2, z = sz * 9.6;
    k.cyl(M.iron, .22, .3, .9, x, 0, z, 8); k.cyl(M.iron, .08, .11, 3.6, x, .9, z, 8);
    for (const a of [0, PI / 2, PI, PI * 1.5]) { k.add(M.iron, new THREE.BoxGeometry(.7, .05, .05), x + Math.cos(a) * .3, 4.3, z + Math.sin(a) * .3, -a); k.add(M.lamp, new THREE.SphereGeometry(.2, D ? 10 : 5, 6), x + Math.cos(a) * .62, 4.5, z + Math.sin(a) * .62); }
    k.add(M.lamp, new THREE.SphereGeometry(.26, D ? 12 : 6, 8), x, 4.9, z); post(k, x, z, .32, 0, 4); }
}

export function prinsepMemorial(k) { lod(k, (kk, D) => memorial(kk, D), 300); }
