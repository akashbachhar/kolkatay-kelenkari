import * as THREE from 'three';
import { M, PI, rng } from '../kit.js';
import { rmat, lod, mould, PROF, rwin, pilaster } from './arch.js';

// K.C. Das at Esplanade, the building over the shop rebuilt. Site frame: the shop front at +z (its face at Z), the corner street on
// -x. The shop itself (its lit glass front, the long red banner, the counter of sweets, the blade sign, the people) is the old
// site's, unchanged. Above it: two weathered cream storeys of tall windows with green shutters and segmental hoods, little iron
// balconies, string courses, corner pilasters, a cornice and parapet; on the roof the stair head, a black water tank on its stand,
// a dish; air conditioners hung on the front and cables sagging across it.

const Z = 4, H = 14, W2 = 8;

function house(k, D) {
  const C = rmat('plasterY'), Wt = rmat('plasterW'), q = rng(1868), op = () => (q() * 3) | 0;
  k.box(C, 2 * W2, H, 10, 0, 0, -1); k.add(rmat('roof'), new THREE.BoxGeometry(2 * W2 - .2, .05, 9.8), 0, H + .03, -1);
  // the front above the banner: courses, corner pilasters, windows with hoods, balconies
  for (const y of [6.45, 10.1]) mould(k, Wt, PROF.course(1.1), [W2, Z], [-W2, Z], y);
  mould(k, Wt, PROF.cornice(1), [W2, Z], [-W2, Z], H - .7); mould(k, Wt, PROF.cornice(1), [-W2, Z], [-W2, -6], H - .7);
  for (const s of [-1, 1]) pilaster(k, Wt, .6, s * (W2 - .4), 6.6, Z, 0, H - 7.3, D);
  const xs = [-5.4, -1.8, 1.8, 5.4];
  for (const x of xs) { rwin(k, D, 1.2, 2.3, x, 7, Z, 0, { ped: 'seg', open: op() }); rwin(k, D, 1.2, 2.1, x, 10.6, Z, 0, { ped: 'cornice', open: op() }); }
  for (const x of [-1.8, 1.8]) { k.add(Wt, new THREE.BoxGeometry(2, .16, .8), x, 6.95, Z + .4); // a little balcony: its slab, rail and bars
    k.add(M.iron, new THREE.BoxGeometry(2, .05, .05), x, 7.85, Z + .78); for (const s of [-1, 1]) k.add(M.iron, new THREE.BoxGeometry(.05, .85, .76), x + s, 7.45, Z + .4);
    if (D) for (let i = 0; i <= 14; i++) k.add(M.iron, new THREE.BoxGeometry(.02, .8, .02), x - .98 + i * .14, 7.43, Z + .78);
    if (D) for (const s of [-1, 1]) k.add(Wt, new THREE.BoxGeometry(.14, .3, .6).translate(0, 0, .3), x + s * .8, 6.72, Z); }
  // the parapet: a low wall with blocks along it
  k.add(C, new THREE.BoxGeometry(2 * W2, .8, .35), 0, H + .4, Z - .18); k.add(Wt, new THREE.BoxGeometry(2 * W2 + .2, .12, .45), 0, H + .86, Z - .18);
  k.add(C, new THREE.BoxGeometry(.35, .8, 10), -W2 + .18, H + .4, -1); k.add(Wt, new THREE.BoxGeometry(.45, .12, 10), -W2 + .18, H + .86, -1);
  for (let i = 0; i <= 8; i++) k.add(Wt, new THREE.BoxGeometry(.5, 1.1, .5), -W2 + .25 + i * (2 * W2 - .5) / 8, H + .55, Z - .18);
  // the corner side: windows up its two storeys, a course
  for (const z of [-3.5, .5]) { rwin(k, D, 1.2, 2.3, -W2, 7, z, -PI / 2, { ped: 'seg', open: op() }); rwin(k, D, 1.2, 2.1, -W2, 10.6, z, -PI / 2, { ped: 'cornice', open: op() }); }
  for (const y of [6.45, 10.1]) mould(k, Wt, PROF.course(1.1), [-W2, Z], [-W2, -6], y);
  // the roof: the stair head with its door, the water tank on a stand, a dish
  k.box(C, 3, 2.6, 3, -4.5, H, -3); k.add(Wt, new THREE.BoxGeometry(3.3, .14, 3.3), -4.5, H + 2.67, -3); k.add(rmat('void'), new THREE.PlaneGeometry(.9, 2), -4.5, H + 1, -1.49);
  for (const [x, z] of [[2.6, -3.6], [4, -3.6], [2.6, -2.2], [4, -2.2]]) k.add(M.iron, new THREE.BoxGeometry(.08, 1.2, .08), x, H + .6, z);
  k.add(M.iron, new THREE.BoxGeometry(1.6, .08, 1.6), 3.3, H + 1.2, -2.9);
  const tank = new THREE.CylinderGeometry(.68, .72, 1.3, D ? 18 : 8); k.add(M.dark, tank, 3.3, H + 1.9, -2.9); k.add(M.dark, new THREE.CylinderGeometry(.25, .62, .25, D ? 18 : 8), 3.3, H + 2.67, -2.9);
  if (D) { for (const y of [-.35, 0, .35]) k.add(M.dark, new THREE.TorusGeometry(.72, .03, 4, 18).rotateX(PI / 2), 3.3, H + 1.9 + y, -2.9);
    k.add(M.white, new THREE.SphereGeometry(.45, 12, 6, 0, PI * 2, 0, PI / 2.6).rotateX(-1.1), 6.2, H + 1.2, -4.8); k.add(M.iron, new THREE.BoxGeometry(.05, 1.1, .05), 6.2, H + .55, -5.1); }
  // weathering: air conditioners on the front, cables sagging across it
  if (D) { for (const [x, y] of [[-3.6, 8], [3.6, 11.4], [7.1, 8]]) { k.add(M.white, new THREE.BoxGeometry(.85, .55, .55), x, y, Z + .3); k.add(M.dark, new THREE.BoxGeometry(.6, .35, .02), x, y, Z + .58);
      k.add(M.iron, new THREE.BoxGeometry(.04, .04, .6), x - .3, y - .3, Z + .3); k.add(M.iron, new THREE.BoxGeometry(.04, .04, .6), x + .3, y - .3, Z + .3); }
    for (const [y, sag, z] of [[6.75, .35, 2.2], [6.9, .55, 2.5], [9.9, .4, .9]]) { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(-W2 - .6 + (2 * W2 + 1.2) * t, y - sag * Math.sin(t * PI), Z + z)); }
      k.add(M.dark, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .022, 3), 0, 0, 0); } }
}

export function kcDas(k) { lod(k, (kk, D) => house(kk, D), 200); }
