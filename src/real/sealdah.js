import * as THREE from 'three';
import { M, PI, rng } from '../kit.js';
import { rmat, lod, mould, ring, PROF, archWall, rwin, pilaster, pediment, domeL, finial, block, post } from './arch.js';

// Sealdah Station's main building, rebuilt (1869; the railways' red with white trim). Site frame: the forecourt at +z, the platforms
// behind (-z, kept from the old site). Long two-storey wings of arched windows between pilasters, white bands, cornice and a parapet
// of blocks; the taller central block: six arched entrance bays you can walk into, a row of arched windows above, corner turrets
// with little domes, a pediment carrying the clock; before it the forecourt's canopy on cast-iron columns with brackets and a
// scalloped valance.

const X = 65, ZW = 13, ZC = 14, HW = 12, HC = 17, CW = 22; // the wings' half length, face, height; the centre's face, height, half width

function station(k, D) {
  const Rd = rmat('red'), Wt = rmat('plasterW'), q = rng(1869), op = () => (q() * 3) | 0;
  // the wings
  for (const s of [-1, 1]) {
    const x0 = CW, x1 = X, cx = s * (x0 + x1) / 2, w = x1 - x0;
    k.box(Rd, w, HW, 26, cx, 0, 0); k.add(rmat('roof'), new THREE.BoxGeometry(w - .2, .05, 25.6), cx, HW + .03, 0);
    for (let i = 0; i < 12; i++) { const x = s * (x0 + w * (i + .5) / 12); rwin(k, D, 1.7, 3, x, 1.6, ZW, 0, { arch: true, open: op() }); rwin(k, D, 1.6, 2.8, x, 7.2, ZW, 0, { arch: true, open: op() }); }
    if (D) for (let i = 0; i <= 12; i += 2) pilaster(k, Wt, .7, s * (x0 + w * i / 12), 0, ZW, 0, HW - .8, D);
    for (const y of [0, 5.9]) mould(k, Wt, PROF.course(1.1), [s > 0 ? x1 : -x0, ZW], [s > 0 ? x0 : -x1, ZW], y);
    mould(k, Wt, PROF.cornice(1), [s > 0 ? x1 : -x0, ZW], [s > 0 ? x0 : -x1, ZW], HW - .7);
    for (let i = 0; i < Math.round(w / 1.6); i++) { const x = s * (x0 + .8 + i * 1.6); k.add(Wt, new THREE.BoxGeometry(.9, .7, .4), x, HW + .35, ZW - .2); }
    k.add(Wt, new THREE.BoxGeometry(w, .35, .4), cx, HW + .17, ZW - .2);
    // the wing's end: windows, a band
    for (let i = 0; i < 5; i++) { const z = -13 + 26 * (i + .5) / 5; rwin(k, D, 1.6, 2.8, s * x1, 1.6, z, s * PI / 2, { arch: true, open: op() }); rwin(k, D, 1.6, 2.8, s * x1, 7.2, z, s * PI / 2, { arch: true, open: op() }); }
    k.box(Wt, .9, HW + .4, .9, s * (x1 - .3), 0, ZW - .3);
  }
  // the central block: its core, the front cut into six arched bays before a shallow vestibule
  k.box(Rd, 2 * CW, HC, 25, 0, 0, -1.5); k.add(rmat('roof'), new THREE.BoxGeometry(2 * CW - .2, .05, 27.6), 0, HC + .03, 0);
  const xs = [-17.5, -10.5, -3.5, 3.5, 10.5, 17.5];
  archWall(k, Rd, 2 * CW, HC, .9, 0, 0, ZC, 0, xs.map(x => ({ x, w: 4.4, h: 5.4, y: 0, arch: true })), null, 0, D);
  for (const [x, w] of [[-20.85, 2.3], [-14, 2.6], [-7, 2.6], [0, 2.6], [7, 2.6], [14, 2.6], [20.85, 2.3]]) block(k, x, ZC - .45, w, .9, 0, HC);
  k.add(rmat('marbleIn'), new THREE.BoxGeometry(2 * CW - 1, .03, 2.2), 0, .02, ZC - 2); k.add(rmat('marbleIn'), new THREE.BoxGeometry(2 * CW - 1, .2, 2.2), 0, 5.6, ZC - 2);
  for (const x of xs) { k.add(rmat('void'), new THREE.PlaneGeometry(4.6, 5.4), x, 2.7, 11.03); if (D) k.add(Wt, new THREE.TorusGeometry(2.42, .16, 5, 16, PI), x, 3.2, ZC + .06); }
  for (const x of xs) rwin(k, D, 2, 3.4, x, 7.4, ZC, 0, { arch: true, open: op() });
  for (const y of [0, 6.2, HC - 1.2]) mould(k, Wt, y === HC - 1.2 ? PROF.cornice(1.2) : PROF.course(1.2), [CW, ZC], [-CW, ZC], y);
  for (const s of [-1, 1]) for (const y of [HC - 1.2]) mould(k, Wt, PROF.course(1), [s * CW, s > 0 ? -14 : ZC], [s * CW, s > 0 ? ZC : -14], y);
  k.add(Wt, new THREE.BoxGeometry(2 * CW, .9, .4), 0, HC + .45, ZC - .2);
  // the corner turrets with their little domes; the pediment and the clock
  for (const s of [-1, 1]) { const x = s * (CW - 1.2), z = ZC - 1.2;
    k.add(Wt, new THREE.BoxGeometry(2.8, HC + 2.6 - 6.2, 2.8), x, (HC + 2.6 + 6.2) / 2, z); ring(k, Rd, PROF.course(.6), 2.8, 2.8, x, z, 6.4); // (corbelled out over the ground floor's arches)
    k.add(Wt, new THREE.ConeGeometry(1.4, 1.2, 4, 1).rotateY(PI / 4).rotateX(PI), x, 5.6, z);
    k.add(Wt, new THREE.CylinderGeometry(1.5, 1.6, .5, 8), x, HC + 2.85, z); domeL(k, rmat('red'), 1.3, 1.6, x, HC + 3.1, z, 'onion', D); finial(k, M.gold, x, HC + 4.6, z, .8, D);
    if (D) for (const f of [0, 1]) k.add(rmat('void'), new THREE.ShapeGeometry(arch(.6, 1.6), 4), x + (f ? 0 : s * 1.41), HC - .3, z + (f ? 1.41 : 0), f ? 0 : s * PI / 2); }
  pediment(k, Wt, Rd, 16, 4.2, 0, HC + .9, ZC, 1.4, D); k.clock(3.2, 0, HC + 2.3, ZC + .05, 0);
  // the forecourt's canopy: cast-iron columns with brackets, a gently pitched tin roof, a scalloped valance
  const cz0 = ZC, cz1 = ZC + 11, cw = 64;
  for (let i = 0; i < 9; i++) { const x = -cw / 2 + 2 + i * (cw - 4) / 8;
    k.add(M.iron, new THREE.CylinderGeometry(.16, .22, 6, D ? 10 : 6), x, 3, cz1 - 1.5); k.add(M.iron, new THREE.CylinderGeometry(.3, .3, .5, 8), x, .25, cz1 - 1.5); k.add(M.iron, new THREE.BoxGeometry(.5, .25, .5), x, 6, cz1 - 1.5); post(k, x, cz1 - 1.5, .35, 0, 6.6);
    if (D) for (const s of [-1, 1]) k.add(M.iron, new THREE.BoxGeometry(.08, .08, 1.8).rotateX(s * .6), x, 5.4, cz1 - 1.5 + s * .7); }
  k.add(M.tin, new THREE.BoxGeometry(cw, .2, cz1 - cz0), 0, 6.55, (cz0 + cz1) / 2); k.add(M.iron, new THREE.BoxGeometry(cw, .35, .3), 0, 6.15, cz1 - 1.5);
  k.add(Wt, new THREE.BoxGeometry(cw + .2, .5, .1), 0, 6.05, cz1 + .02); k.add(rmat('marbleIn'), new THREE.BoxGeometry(cw - .2, .04, cz1 - cz0 - .2), 0, 6.3, (cz0 + cz1) / 2); // its painted ceiling
  if (D) for (let i = 0; i < cw / .6; i++) k.add(Wt, new THREE.CylinderGeometry(.24, .24, .08, 8, 1, false, 0, PI).rotateX(PI / 2), -cw / 2 + .3 + i * .6, 5.8, cz1 + .02);
  for (const s of [-1, 1]) k.add(Wt, new THREE.BoxGeometry(.1, .5, cz1 - cz0), s * (cw / 2 + .05), 6.05, (cz0 + cz1) / 2);
}
const arch = (w, h) => { const r = w / 2, s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, PI, false); s.lineTo(-r, 0); return s; };

export function sealdahStation(k) { lod(k, (kk, D) => station(kk, D), 380); }
