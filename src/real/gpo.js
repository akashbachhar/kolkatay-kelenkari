import * as THREE from 'three';
import { M, PI, rng } from '../kit.js';
import { rmat, lod, ring, PROF, column, entab, balustrade, domeL, finial, rwin, pilaster, post } from './arch.js';

// The General Post Office, rebuilt (1868, Walter Granville): white Corinthian, on the corner of B.B.D. Bagh. Site frame: the rotunda
// at (0, 15) on the front (+z), the body behind it. The rotunda rises from a stepped podium inside a ring of giant Corinthian columns
// carrying an entablature and a balustrade; above, a drum with pilasters and round-headed windows, the ribbed dome, the lantern.
// Either side the wings' giant colonnades stand before two floors of windows; a cornice and balustrade round the roof.

const PW = 1.5, TOP = 14, CZ = 15; // the podium's height, the eaves, the rotunda's centre

function gpo(k, D) {
  const Wt = rmat('plasterW'), q = rng(1868), seg = D ? 48 : 20;
  const ringL = (r, prof, y) => k.add(Wt, new THREE.LatheGeometry(prof.map(([u, v]) => new THREE.Vector2(r + u, v)), seg), 0, y, CZ);
  // the body: two floors of windows round it, its cornice and balustrade
  k.box(Wt, 52, TOP, 34, 0, 0, -2); k.add(rmat('roof'), new THREE.BoxGeometry(51.6, .05, 33.6), 0, TOP + .03, -2);
  ring(k, Wt, PROF.base(1), 52, 34, 0, -2, 0); ring(k, Wt, PROF.course(1.1), 52, 34, 0, -2, 6.6); ring(k, Wt, PROF.cornice(1.2), 52, 34, 0, -2, TOP - .7);
  for (const [ry, fx, fz, w, n] of [[PI / 2, 26, -2, 34, 8], [-PI / 2, -26, -2, 34, 8], [PI, 0, -19, 52, 12]]) {
    const ax = Math.cos(ry), az = -Math.sin(ry);
    for (let i = 0; i < n; i++) { const o = -w / 2 + w * (i + .5) / n;
      rwin(k, D, 1.5, 3.2, fx + ax * o, 1.6, fz + az * o, ry, { ped: 'cornice', open: (q() * 3) | 0 }); rwin(k, D, 1.5, 3, fx + ax * o, 8, fz + az * o, ry, { ped: i % 2 ? 'seg' : 'tri', open: (q() * 3) | 0 }); }
  }
  for (const [a, b] of [[[-26, 15], [-26, -19]], [[26, 15], [26, -19]], [[-26, -19], [26, -19]]]) balustrade(k, Wt, a, b, TOP, 1, D, 4.25);
  // the wings' giant colonnades on the front, two floors of windows behind them
  for (const s of [-1, 1]) {
    k.box(Wt, 13.5, PW, 3.4, s * 19.5, 0, 16.2); for (let i = 0; i < 3; i++) k.box(Wt, 13.5, PW * (i + 1) / 3, .45, s * 19.5, 0, 18.1 + (2 - i) * .45);
    for (let i = 0; i < 5; i++) { const x = s * (14 + i * 2.75); column(k, Wt, x, 16.8, PW, TOP - PW - 1.6, .62, 'corinthian', D); post(k, x, 16.8, .8, PW, TOP); }
    entab(k, Wt, 13.5, s * 19.5, 16, TOP - 1.6, 1.2, 1.6); balustrade(k, Wt, [s * 13, 16.9], [s * 26, 16.9], TOP + .3, 1, D, 2.75);
    for (let i = 0; i < 4; i++) { const x = s * (15.4 + i * 2.75); rwin(k, D, 1.4, 3.4, x, PW + .6, 15, 0, { arch: true, open: (q() * 3) | 0 }); rwin(k, D, 1.4, 2.8, x, 8, 15, 0, { ped: 'cornice', open: (q() * 3) | 0 }); }
  }
  // the rotunda: stepped podium, a ring of sixteen giant Corinthian columns round the drum's wall, entablature, balustrade
  for (let i = 0; i < 3; i++) k.cyl(Wt, 14 - i * .5, 14 - i * .5, PW * (i + 1) / 3, 0, 0, CZ, seg);
  k.add(Wt, new THREE.CylinderGeometry(10.2, 10.2, TOP - PW, seg, 1, true), 0, (TOP + PW) / 2, CZ); post(k, 0, CZ, 10.4, 0, TOP);
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, b = a + PI / 16, x = Math.cos(a) * 12.3, z = CZ + Math.sin(a) * 12.3; if (Math.sin(a) < -.05) continue; // (the back half is inside the body)
    column(k, Wt, x, z, PW, TOP - PW - 1.6, .65, 'corinthian', D); post(k, x, z, .8, PW, TOP);
    const ry = Math.atan2(Math.cos(b), Math.sin(b)); if (Math.sin(b) > -.3) { rwin(k, D, 1.7, 4.2, Math.cos(b) * 10.25, PW + .9, CZ + Math.sin(b) * 10.25, ry, { arch: true, open: 2 }); rwin(k, D, 1.6, 3, Math.cos(b) * 10.25, 8.2, CZ + Math.sin(b) * 10.25, ry, { ped: 'cornice', open: 2 }); } }
  k.add(Wt, new THREE.CylinderGeometry(13.4, 13.4, 1.6, seg, 1, true), 0, TOP - .8, CZ); k.add(rmat('marbleIn'), new THREE.RingGeometry(10.2, 13.4, seg).rotateX(PI / 2), 0, TOP - 1.6, CZ);
  ringL(13.4, PROF.cornice(1), TOP); k.add(rmat('roof'), new THREE.CircleGeometry(13.6, seg).rotateX(-PI / 2), 0, TOP + .62, CZ);
  if (D) for (let i = 0; i < 32; i++) { const a0 = i / 32 * PI * 2, a1 = (i + 1) / 32 * PI * 2; balustrade(k, Wt, [Math.cos(a0) * 13.1, CZ + Math.sin(a0) * 13.1], [Math.cos(a1) * 13.1, CZ + Math.sin(a1) * 13.1], TOP + .62, 1, D, 99); }
  else k.add(Wt, new THREE.CylinderGeometry(13.1, 13.1, 1, seg, 1, true), 0, TOP + 1.1, CZ);
  // the drum: pilasters between round-headed windows, its cornice; the ribbed dome; the lantern
  const yd = TOP + .6, hd = 9;
  k.add(Wt, new THREE.CylinderGeometry(10, 10, hd, seg), 0, yd + hd / 2, CZ);
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, b = a + PI / 12, ry = r => Math.atan2(Math.cos(r), Math.sin(r));
    pilaster(k, Wt, .8, Math.cos(a) * 10, yd, CZ + Math.sin(a) * 10, ry(a), hd - .6, D);
    rwin(k, D, 1.6, 3.8, Math.cos(b) * 10.02, yd + 2.4, CZ + Math.sin(b) * 10.02, ry(b), { arch: true, open: 2 }); }
  ringL(10, PROF.cornice(1.1), yd + hd - .7);
  domeL(k, rmat('marbleW'), 9.7, 10.5, 0, yd + hd, CZ, 'raised', D, 12, Wt);
  const yl = yd + hd + 10.2;
  k.add(Wt, new THREE.CylinderGeometry(1.9, 2.1, .5, 16), 0, yl, CZ);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; column(k, Wt, Math.cos(a) * 1.7, CZ + Math.sin(a) * 1.7, yl + .25, 2.6, .14, 'ionic', D); }
  k.add(rmat('glassD'), new THREE.CylinderGeometry(1.2, 1.2, 2.6, 12), 0, yl + 1.55, CZ);
  k.add(Wt, new THREE.CylinderGeometry(2, 1.9, .4, 16), 0, yl + 3, CZ); domeL(k, rmat('marbleW'), 1.7, 1.6, 0, yl + 3.2, CZ, 'raised', D); finial(k, M.gold, 0, yl + 4.7, CZ, 1.2, D);
}

export function generalPostOffice(k) { lod(k, (kk, D) => gpo(kk, D), 320); }
