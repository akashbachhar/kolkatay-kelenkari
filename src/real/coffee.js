import * as THREE from 'three';
import { M, PI, rng } from '../kit.js';
import { rmat, lod, mould, PROF, rwin, pilaster, finial } from './arch.js';

// Albert Hall on Bankim Chatterjee Street, rebuilt (1876; the Indian Coffee House up its stairs since 1942). Site frame: the front at
// +z (its face at Z). Three weathered cream storeys: the ground floor of bookshops (kept from the old site, with their signs and
// counters), two upper floors of tall round-headed windows with green louvred shutters between pilasters, each floor with a long
// balcony on brackets and a cast-iron railing; string courses, a cornice, a parapet with the raised name panel and urns; an air
// conditioner or two, and the cables strung across the front.

const Z = 12, H = 14.6, W2 = 15;

function hall(k, D) {
  const C = rmat('plasterY'), Wt = rmat('plasterW'), q = rng(1876), op = () => (q() * 3) | 0;
  k.box(C, 2 * W2, H, 24, 0, 0, 0); k.add(rmat('roof'), new THREE.BoxGeometry(2 * W2 - .2, .05, 23.6), 0, H + .03, 0);
  // the front: courses, the cornice, pilasters, windows and balconies on two floors
  for (const y of [4.1, 9]) mould(k, Wt, PROF.course(1.2), [W2, Z], [-W2, Z], y);
  mould(k, Wt, PROF.cornice(1.1), [W2, Z], [-W2, Z], H - .7);
  if (D) for (let i = 0; i <= 9; i++) pilaster(k, Wt, .55, -13.5 + i * 3, 4.6, Z, 0, H - 5.4, D);
  for (const y of [4.8, 9.6]) {
    for (let i = 0; i < 9; i++) rwin(k, D, 1.5, 3.2, -12 + i * 3, y, Z, 0, { arch: true, open: op() });
    k.add(Wt, new THREE.BoxGeometry(30.6, .25, 1.9), 0, y - .42, Z + .95); // the balcony's slab
    k.add(M.iron, new THREE.BoxGeometry(30.4, .07, .07), 0, y + .7, Z + 1.85); k.add(M.iron, new THREE.BoxGeometry(30.4, .05, .05), 0, y + .02, Z + 1.85);
    for (const s of [-1, 1]) k.add(M.iron, new THREE.BoxGeometry(.07, .7, 1.85), s * 15.2, y + .35, Z + .95);
    if (D) { for (let x = -15.1; x <= 15.1; x += .16) k.add(M.iron, new THREE.BoxGeometry(.025, .68, .025), x, y + .36, Z + 1.85); // the railing's bars
      for (let i = 0; i <= 10; i++) { const x = -15 + i * 3; k.add(Wt, new THREE.BoxGeometry(.2, .55, .9).translate(0, 0, .45), x, y - .82, Z); k.add(Wt, new THREE.BoxGeometry(.2, .25, .45).translate(0, 0, .22), x, y - 1.2, Z); } // the brackets
      for (let i = 0; i < 9; i++) { const x = -12 + i * 3; k.add(M.iron, new THREE.TorusGeometry(.18, .02, 4, 10), x, y + .38, Z + 1.86); } } // a ring in each bay's railing
  }
  // the sides: windows with shutters on the upper floors
  for (const s of [-1, 1]) for (const y of [4.8, 9.6]) for (let i = 0; i < 6; i++) rwin(k, D, 1.4, 3, s * W2, y, -10 + i * 4, s * PI / 2, { arch: true, open: op() });
  for (const s of [-1, 1]) mould(k, Wt, PROF.cornice(1.1), [s * W2, s > 0 ? -12 : Z], [s * W2, s > 0 ? Z : -12], H - .7);
  // the parapet, the raised name panel, urns
  k.add(C, new THREE.BoxGeometry(30, 1.2, .5), 0, H + .6, Z - .3); k.add(Wt, new THREE.BoxGeometry(30.4, .2, .7), 0, H + 1.25, Z - .3);
  k.add(C, new THREE.BoxGeometry(10, 2.4, .7), 0, H + 1.2 + .1, Z - .3); k.add(Wt, new THREE.BoxGeometry(11, .4, 1), 0, H + 3.2, Z - .3);
  k.add(Wt, new THREE.BoxGeometry(9.2, .12, .1), 0, H + 1.06, Z + .1); k.add(Wt, new THREE.BoxGeometry(9.2, .12, .1), 0, H + 2.94, Z + .1);
  for (const x of [-14.6, -5.3, 5.3, 14.6]) { k.add(Wt, new THREE.BoxGeometry(.8, .9, .8), x, H + 1.65, Z - .3); finial(k, Wt, x, H + 2.1, Z - .3, .7, D); }
  // weathering: air conditioners, cables strung across the front
  if (D) { for (const [x, y] of [[-9, 6.1], [6, 10.9], [12, 6.1]]) { k.add(M.white, new THREE.BoxGeometry(.9, .6, .6), x, y, Z + .5); k.add(M.dark, new THREE.BoxGeometry(.7, .4, .02), x, y, Z + .81); }
    for (const [y, sag] of [[4.4, .5], [4.55, .8], [8.9, .4]]) { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector3(-15.5 + 31 * t, y - sag * Math.sin(t * PI), Z + 2.4)); }
      k.add(M.dark, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .025, 3), 0, 0, 0); } }
}

export function albertHall(k) { lod(k, (kk, D) => hall(kk, D), 260); }
