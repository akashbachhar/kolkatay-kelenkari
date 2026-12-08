import * as THREE from 'three';
import { PI, rng } from '../kit.js';
import { rmat, lod, mould, ring, PROF, archWall, colonnade, balustrade, rwin, pediment, block } from './arch.js';

// Presidency University's main building on College Street, rebuilt (1874, the old Presidency College). Site frame: the front at +z.
// A long cream block; along its front, either side of the middle, verandahs two storeys high: Doric columns on a plinth below,
// Ionic above with a balustrade between them, a cornice and a balustraded parapet; arched windows with green shutters behind. In
// the middle a projecting porch: three arches below on a plinth reached by steps, paired Ionic columns above, the frieze with the
// name, a pediment with the clock. The gate, railings, lawn, trees and students are the old site's.

const ZB = 4, ZC = 7.2; // the main block's face, the verandah columns' line

function college(k, D) {
  const C = rmat('plasterY'), Wt = rmat('plasterW'), q = rng(1817), op = () => (q() * 3) | 0;
  k.box(C, 72, 13, 16, 0, 0, -4); k.add(rmat('roof'), new THREE.BoxGeometry(71.8, .05, 15.8), 0, 13.03, -4);
  for (const [z, d] of [[-4, 16], [6, 4], [12, 9]]) block(k, 0, z, z === 12 ? 20 : 72, d, 0, 60);
  ring(k, Wt, PROF.cornice(1), 72, 16, 0, -4, 12.3); ring(k, Wt, PROF.course(1.1), 72, 16, 0, -4, 6.3);
  k.add(C, new THREE.BoxGeometry(72, .9, .35), 0, 13.45, -11.82); for (const s of [-1, 1]) k.add(C, new THREE.BoxGeometry(.35, .9, 15.6), s * 35.82, 13.45, -4);
  // the verandahs either side of the middle
  for (const s of [-1, 1]) {
    const x0 = s * 11, x1 = s * 35.2, cx = s * 23.1, a = [Math.max(x0, x1), 0], b = [Math.min(x0, x1), 0];
    k.box(C, 24.6, .9, 4, cx, 0, 5.8); mould(k, Wt, PROF.base(1), [a[0], 7.8], [b[0], 7.8], 0);
    colonnade(k, Wt, [s * 11.4, ZC], [s * 34.6, ZC], 9, .9, 5.3, .34, 'doric', D);
    k.add(Wt, new THREE.BoxGeometry(24.4, .6, 4.1), cx, 6.5, 5.85); mould(k, Wt, PROF.course(1.2), [a[0], 7.9], [b[0], 7.9], 6.2);
    colonnade(k, Wt, [s * 11.4, ZC], [s * 34.6, ZC], 9, 6.8, 5, .3, 'ionic', D);
    balustrade(k, Wt, [s * 11.4, ZC], [s * 34.6, ZC], 6.8, .95, D, 2.9);
    k.add(Wt, new THREE.BoxGeometry(24.4, .55, 4.2), cx, 12.07, 5.9); mould(k, Wt, PROF.cornice(1), [a[0], 8], [b[0], 8], 12.3);
    k.add(rmat('roof'), new THREE.BoxGeometry(24.4, .3, 4.2), cx, 12.85, 5.9);
    balustrade(k, Wt, [s * 11, 7.75], [s * 35.2, 7.75], 13, .9, D, 3);
    for (let i = 0; i < 8; i++) { const x = s * (12.85 + i * 2.9); rwin(k, D, 1.4, 3.2, x, 1.5, ZB, 0, { arch: true, open: op() }); rwin(k, D, 1.4, 3.1, x, 7.4, ZB, 0, { arch: true, open: op() }); }
    // the end: windows up both floors
    for (const z of [-9, -4, 1]) for (const y of [1.5, 7.4]) rwin(k, D, 1.4, 3, s * 36, y, z, s * PI / 2, { arch: true, open: op() });
  }
  // the back: two rows of windows
  for (let i = 0; i < 14; i++) for (const y of [1.5, 7.4]) rwin(k, D, 1.4, 3, -32.5 + i * 5, y, -12, PI, { open: op() });
  // the middle: its taller block, the porch before it
  k.box(C, 20, 17, 6, 0, 0, 5); ring(k, Wt, PROF.cornice(1), 20, 6, 0, 5, 16.3);
  k.box(C, 18.6, 1.2, 5.8, 0, 0, 10.9); // the porch's plinth
  archWall(k, C, 18, 5.4, .8, 0, 1.2, 13.6, 0, [-5.6, 0, 5.6].map(x => ({ x, w: 3.6, h: 4.4, y: 0, arch: true })), null, 0, D);
  for (const s of [-1, 1]) archWall(k, C, 4.8, 5.4, .8, s * 9, 1.2, 10.4, s * PI / 2, [{ x: 0, w: 2.6, h: 4.1, y: 0, arch: true }], null, 0, D);
  for (const x of [-5.6, 0, 5.6]) { k.add(rmat('void'), new THREE.PlaneGeometry(2.2, 3.6), x, 3, 8.02); if (D) k.add(Wt, new THREE.TorusGeometry(1.95, .14, 5, 14, PI), x, 3.8, 13.66); }
  k.add(Wt, new THREE.BoxGeometry(18.6, .5, 5.8), 0, 6.85, 10.9); mould(k, Wt, PROF.course(1.2), [9.3, 13.8], [-9.3, 13.8], 6.6);
  colonnade(k, Wt, [-7.6, 13.2], [7.6, 13.2], 4, 7.1, 5, .32, 'ionic', D, .9);
  balustrade(k, Wt, [-8.6, 13.2], [8.6, 13.2], 7.1, .95, D, 5.07);
  for (const x of [-4.5, 0, 4.5]) rwin(k, D, 1.6, 3.4, x, 7.4, 8, 0, { arch: true, open: 2 });
  k.add(Wt, new THREE.BoxGeometry(18.8, .95, 6), 0, 12.57, 10.9); mould(k, Wt, PROF.cornice(1), [9.4, 13.9], [-9.4, 13.9], 13.05);
  for (const s of [-1, 1]) mould(k, Wt, PROF.cornice(1), [s * 9.4, s > 0 ? 7.9 : 13.9], [s * 9.4, s > 0 ? 13.9 : 7.9], 13.05);
  pediment(k, Wt, C, 19, 3.6, 0, 13.65, 13.7, 1.4, D); k.clock(1.8, 0, 14.95, 13.75, 0);
  // the steps up to it
  for (let i = 0; i < 4; i++) k.box(rmat('sandstone'), 12 - i * .01, 1.2 - i * .3, .9, 0, 0, 14.25 + i * .9);
}

export function presidency(k) { lod(k, (kk, D) => college(kk, D), 300); }
