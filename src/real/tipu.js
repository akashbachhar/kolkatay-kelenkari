import * as THREE from 'three';
import { M, PI } from '../kit.js';
import { rmat, lod, mould, PROF, archWall, domeL, finial, chhatri, block } from './arch.js';

// The Tipu Sultan Shahi Masjid at Dharmatala, rebuilt (1842, Prince Ghulam Mohammed). Site frame: its front (east) at +z. A white
// prayer hall on a low plinth: the front an arcade of five cusped arches before a shallow porch you can walk into, pilasters rising
// into slender guldasta pinnacles, a parapet of kanguras (stepped merlons); sixteen domes on drums in a grid over the hall, each with a
// lotus finial; four octagonal minarets at the corners in stages, with bracketed balconies, crowned by domed chhatris.

const PL = .5, HT = 8.6, HW = 12, Z0 = -9, ZF = 9, ZP = 5.6; // the plinth, the hall's eaves, its half width, back, front, the porch's back wall

// kanguras: stepped merlons along a parapet from a to b at y
function kangura(k, D, a, b, y) {
  const W = rmat('plasterW'), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), n = Math.round(L / .9);
  k.add(W, new THREE.BoxGeometry(L, .5, .4), (a[0] + b[0]) / 2, y + .25, (a[1] + b[1]) / 2, ry);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = a[0] + dx * t, z = a[1] + dz * t;
    k.add(W, new THREE.BoxGeometry(.55, .35, .3), x, y + .67, z, ry); if (D) { k.add(W, new THREE.BoxGeometry(.32, .3, .26), x, y + .99, z, ry); k.add(W, new THREE.SphereGeometry(.1, 5, 4), x, y + 1.2, z); } }
}
// a guldasta: a slender octagonal pinnacle with a little dome, from y up h
function guldasta(k, D, x, y, z, h) {
  const W = rmat('plasterW'); k.add(W, new THREE.CylinderGeometry(.22, .26, h, 8), x, y + h / 2, z);
  if (D) for (const f of [.3, .65]) k.add(W, new THREE.CylinderGeometry(.32, .32, .14, 8), x, y + h * f, z);
  domeL(k, rmat('plasterW'), .28, .4, x, y + h, z, 'onion', D); finial(k, M.gold, x, y + h + .36, z, .3, D);
}
// a minaret at (x, z): an octagonal shaft in stages with bracketed balconies, a chhatri on top
function minaret(k, D, x, z) {
  const W = rmat('plasterW'), seg = D ? 8 : 6; let y = 0;
  for (const [r, h] of [[1.2, 6.6], [1, 5], [.85, 4]]) {
    k.add(W, new THREE.CylinderGeometry(r, r * 1.04, h, seg), x, y + h / 2, z); y += h;
    k.add(W, new THREE.CylinderGeometry(r + .55, r + .25, .5, seg), x, y + .25, z); // the balcony's bracketed floor
    if (D) { for (let i = 0; i < seg; i++) { const a = (i + .5) / seg * PI * 2; k.add(W, new THREE.BoxGeometry(.12, .5, .12), x + Math.sin(a) * (r + .45), y + .75, z + Math.cos(a) * (r + .45)); }
      k.add(W, new THREE.TorusGeometry(r + .45, .05, 4, seg * 2).rotateX(PI / 2), x, y + 1, z); }
    else k.add(W, new THREE.CylinderGeometry(r + .5, r + .5, .5, seg, 1, true), x, y + .75, z);
    y += .5;
  }
  chhatri(k, W, x, y, z, 1, 1.6, D, 8, rmat('plasterW'));
  block(k, x, z, 2.4, 2.4, 0, y);
}

function mosque(k, D) {
  const W = rmat('plasterW'), Fl = rmat('marbleIn'), Dm = rmat('plasterW');
  // the plinth (one step), the hall's core, the porch's floor and ceiling
  k.box(M.stone, 2 * HW + 2, PL, ZF - Z0 + 2.4, 0, 0, (Z0 + ZF) / 2 + .2);
  k.box(W, 2 * HW, HT, ZP - Z0, 0, PL, (Z0 + ZP) / 2);
  k.add(Fl, new THREE.BoxGeometry(2 * HW - 1, .02, ZF - ZP), 0, PL + .01, (ZP + ZF) / 2); k.add(Fl, new THREE.BoxGeometry(2 * HW - 1, .3, ZF - ZP), 0, PL + 6.4, (ZP + ZF) / 2);
  // the front: five cusped arches, the porch's back wall with doors, pilasters with guldastas, the kangura parapet
  const xs = [-8.8, -4.4, 0, 4.4, 8.8];
  archWall(k, W, 2 * HW, HT, .8, 0, PL, ZF, 0, xs.map((x, i) => ({ x, w: i === 2 ? 3.4 : 3, h: i === 2 ? 5.9 : 5.3, y: 0, arch: true })), null, 0, D);
  for (let i = 0; i <= 5; i++) { const x = i === 0 ? -HW + .5 : i === 5 ? HW - .5 : (xs[i - 1] + xs[i]) / 2; block(k, x, ZF - .4, i === 0 || i === 5 ? 1 : 1.2, .8, 0, PL + HT); }
  if (D) xs.forEach((x, i) => { const w = i === 2 ? 3.4 : 3, h = i === 2 ? 5.9 : 5.3, r = w / 2; // the cusps round each arch's head
    for (let j = 1; j < 6; j++) { const a = j / 6 * PI; k.add(W, new THREE.SphereGeometry(.2, 5, 4).scale(1, 1, .6), x + Math.cos(a) * (r - .05), PL + h - r + Math.sin(a) * (r - .05), ZF - .15); }
    k.add(rmat('plasterY'), new THREE.TorusGeometry(r + .18, .07, 4, 16, PI), x, PL + h - r, ZF + .04); });
  for (const [x, i] of xs.map((x, i) => [x, i])) { k.add(rmat('void'), new THREE.ShapeGeometry(archS(i === 2 ? 2 : 1.4, i === 2 ? 3.8 : 3.1), D ? 8 : 3), x, PL, ZP + .02); }
  for (let i = 1; i < 5; i++) { const x = (xs[i - 1] + xs[i]) / 2; k.add(W, new THREE.BoxGeometry(.7, HT, .3), x, PL + HT / 2, ZF + .15); guldasta(k, D, x, PL + HT, ZF + .15, 2.2); }
  for (const s of [-1, 1]) k.box(W, .8, HT, ZF - ZP - .8, s * (HW - .4), PL, (ZP + ZF - .8) / 2); // the porch's ends
  mould(k, W, PROF.cornice(.8), [HW, ZF + .3], [-HW, ZF + .3], PL + HT - .55);
  kangura(k, D, [-HW, ZF + .1], [HW, ZF + .1], PL + HT);
  for (const [a, b] of [[[-HW, Z0], [HW, Z0]], [[-HW, Z0], [-HW, ZF]], [[HW, Z0], [HW, ZF]]]) kangura(k, D, a, b, PL + HT);
  // the sides and back: blind arches, a cornice
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = Z0 + 2.3 + i * 4.5; k.add(rmat('glassD'), new THREE.ShapeGeometry(archS(1.4, 2.8), D ? 8 : 3), s * (HW + .02), PL + 1.4, z, s * PI / 2); }
  for (let i = 0; i < 5; i++) k.add(rmat('void'), new THREE.ShapeGeometry(archS(1.6, 3.4), D ? 8 : 3), xs[i], PL + 1.6, Z0 - .02, PI); // (the qibla's niches behind)
  // the sixteen domes on drums over the hall, lotus finials
  k.add(rmat('roof'), new THREE.BoxGeometry(2 * HW - .2, .05, ZF - Z0 - .2), 0, PL + HT + .03, (Z0 + ZF) / 2);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = -HW + 3 + i * 6, z = Z0 + 2.4 + j * 4.4, big = (i === 1 || i === 2) && (j === 1 || j === 2), r = big ? 1.9 : 1.5, y = PL + HT;
    k.add(W, new THREE.CylinderGeometry(r + .1, r + .15, .8, D ? 16 : 8), x, y + .4, z); if (D) k.add(W, new THREE.TorusGeometry(r + .12, .08, 4, 16).rotateX(PI / 2), x, y + .8, z);
    domeL(k, Dm, r, r * 1.25, x, y + .8, z, 'onion', D); finial(k, M.gold, x, y + .8 + r * 1.25 - .05, z, r * .5, D); }
  // the corner minarets
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) minaret(k, D, sx * (HW + .4), sz > 0 ? ZF + .4 : Z0 - .4);
}
const archS = (w, h) => { const r = w / 2, s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, PI, false); s.lineTo(-r, 0); return s; };

export function tipuMosque(k) { lod(k, (kk, D) => mosque(kk, D), 260); }
