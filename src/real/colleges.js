import * as THREE from 'three';
import { M, PI, rng } from '../kit.js';
import { rmat, lod, mould, ring, PROF, colonnade, entab, balustrade, rwin, pilaster, pediment, block } from './arch.js';

// The College Street halls, rebuilt from one design: the University of Calcutta's Darbhanga Building (cream, a Corinthian portico)
// and the Medical College's main building (the college red with white trim, an Ionic portico). Site frame: the front at +z. A
// two-storey block w wide: a plinth, a string course, giant pilasters between the bays, windows with hoods below and pediments
// above, a cornice and a balustraded parapet; the middle stands forward and taller, and before it on a podium reached by steps the
// portico: its columns the full height, the entablature, a pediment with a roundel. Behind the columns the great door with the
// name over it. The lawn, its front wall, the trees and the old site's sign stay.

function hall(k, D, o) {
  const { w, cols, order, wall } = o, Wl = rmat(wall), Wt = rmat('plasterW'), q = rng(w * 31), op = () => (q() * 3) | 0;
  const pw = w * .34, cw = w * .36;
  k.box(Wl, w, 13, 20, 0, 0, 0); k.add(rmat('roof'), new THREE.BoxGeometry(w - .2, .05, 19.8), 0, 13.03, 0);
  block(k, 0, 0, w, 22, 0, 60); block(k, 0, 15, cw, 6, 0, 60);
  ring(k, Wt, PROF.base(1.4), w, 20, 0, 0, 0); ring(k, Wt, PROF.course(1.2), w, 20, 0, 0, 6.3); ring(k, Wt, PROF.cornice(1.1), w, 20, 0, 0, 12.3);
  // the wings' fronts: bays between giant pilasters, hooded windows, the parapet's balustrade
  const nb = Math.round((w / 2 - cw / 2) / 4), bw = (w / 2 - cw / 2) / nb;
  for (const s of [-1, 1]) {
    for (let i = 0; i < nb; i++) { const x = s * (cw / 2 + bw * (i + .5));
      rwin(k, D, 1.5, 3, x, 1.8, 10, 0, { ped: 'cornice', open: op() }); rwin(k, D, 1.5, 3.2, x, 7.4, 10, 0, { ped: i % 2 ? 'seg' : 'tri', open: op() }); }
    if (D) for (let i = 0; i <= nb; i++) pilaster(k, Wt, .7, s * (cw / 2 + bw * i), 1, 10, 0, 11.3, D);
    balustrade(k, Wt, [s * cw / 2, 9.8], [s * w / 2, 9.8], 13, .95, D, bw);
    // the end: windows up both floors
    for (const z of [-6, -1, 4]) { rwin(k, D, 1.4, 3, s * w / 2, 1.8, z, s * PI / 2, { ped: 'cornice', open: op() }); rwin(k, D, 1.4, 3.1, s * w / 2, 7.4, z, s * PI / 2, { open: op() }); }
  }
  for (const s of [-1, 1]) { k.add(Wl, new THREE.BoxGeometry(.35, .95, 20), s * (w / 2 - .18), 13.47, 0); }
  k.add(Wl, new THREE.BoxGeometry(w, .95, .35), 0, 13.47, -9.82);
  // the back: two plain rows
  if (D) for (let i = 0; i < Math.floor(w / 5); i++) for (const y of [1.8, 7.4]) rwin(k, D, 1.4, 3, -w / 2 + 2.5 + i * 5, y, -10, PI, { open: op() });
  // the middle: forward and taller; the door, the name's place over it, the windows above
  k.box(Wl, cw, 15.4, 4, 0, 0, 11); ring(k, Wt, PROF.cornice(1.1), cw, 4, 0, 11, 14.7); k.add(Wt, new THREE.BoxGeometry(cw + .3, .5, 4.3), 0, 15.6, 11);
  k.add(rmat('void'), new THREE.PlaneGeometry(2.6, 4.4), 0, 1.6 + 2.2, 13.02); k.add(M.wood, new THREE.BoxGeometry(2.6, 4.4, .08), 0, 1.6 + 2.2, 12.9);
  k.add(Wt, new THREE.BoxGeometry(3.4, .3, .25), 0, 6.15, 13.12); for (const s of [-1, 1]) k.add(Wt, new THREE.BoxGeometry(.3, 4.6, .2), s * 1.45, 1.6 + 2.3, 13.1);
  for (const x of [-pw * .3, 0, pw * .3]) rwin(k, D, 1.4, 3, x, 8.2, 13, 0, { arch: true, open: 2 });
  for (const s of [-1, 1]) rwin(k, D, 1.3, 2.8, s * pw * .3, 2.6, 13, 0, { ped: 'cornice', open: op() });
  // the portico: the podium and steps, the columns, the entablature and pediment
  k.box(rmat('sandstone'), pw + 1, 1.6, 5.2, 0, 0, 15.5);
  for (let i = 0; i < 3; i++) k.box(rmat('sandstone'), pw * .7 - i * .01, 1.2 - i * .4, .65, 0, 0, 18.43 + i * .65);
  colonnade(k, Wt, [-pw / 2 + .8, 17.3], [pw / 2 - .8, 17.3], cols, 1.6, 10.6, .56, order, D);
  if (D) for (const s of [-1, 1]) colonnade(k, Wt, [s * (pw / 2 - .8), 14.2], [s * (pw / 2 - .8), 14.2], 1, 1.6, 10.6, .56, order, D); // a column back at each side
  entab(k, Wt, pw + .4, 0, 15.45, 12.2, 1.1, 4.1);
  pediment(k, Wt, Wl, pw + .9, pw * .17, 0, 13.95, 18.05, 5, D);
  k.add(Wt, new THREE.CylinderGeometry(.9, .9, .2, D ? 24 : 10).rotateX(PI / 2), 0, 13.95 + pw * .07, 18.1); k.add(M.gold, new THREE.CylinderGeometry(.6, .6, .1, D ? 24 : 10).rotateX(PI / 2), 0, 13.95 + pw * .07, 18.2);
  k.add(rmat('marbleIn'), new THREE.BoxGeometry(pw, .05, 4.6), 0, 12.18, 15.5); // the portico's ceiling
}

export function collegeHall(k, o) { lod(k, (kk, D) => hall(kk, D, o), 320); }
