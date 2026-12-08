import * as THREE from 'three';
import { M, PI } from '../kit.js';
import { rmat, lod, archWall, column, post, block } from './arch.js';

// The M. P. Birla Planetarium, rebuilt (1963; its dome after the Great Stupa at Sanchi). Site frame: the entrance at +z. A stepped round
// platform; the drum ringed by an arcade of round arches on slender columns (you can walk round inside it); a band of vertical fins
// above; the white hemispherical dome with raised bands; on top the harmika, a square stone railing in the Sanchi manner, and the
// gilt mast with its three umbrellas; the entrance porch with its columns, deep eave and glass doors.

const PY = .9, AR = 16.6, NB = 24, AH = 6.2; // the platform's top, the arcade's radius, its bays, its height

const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
// a vedika: the Buddhist stone railing (posts and three lens-shaped crossbars, a coping), from a to b at y, h tall
function vedika(k, D, a, b, y, h) {
  const W = rmat('marble'), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), n = Math.max(2, Math.round(L / (h * .45)));
  k.add(W, new THREE.BoxGeometry(L + h * .1, h * .18, h * .22), (a[0] + b[0]) / 2, y + h * .91, (a[1] + b[1]) / 2, ry);
  if (!D) { k.add(W, new THREE.BoxGeometry(L, h * .82, h * .1), (a[0] + b[0]) / 2, y + h * .41, (a[1] + b[1]) / 2, ry); return; }
  for (let i = 0; i <= n; i++) k.add(W, new THREE.BoxGeometry(h * .12, h * .82, h * .14), a[0] + dx * i / n, y + h * .41, a[1] + dz * i / n, ry);
  for (const f of [.2, .42, .64]) k.add(W, new THREE.CylinderGeometry(h * .06, h * .06, L, 6).rotateZ(PI / 2).scale(1, 1.4, .7), (a[0] + b[0]) / 2, y + h * f, (a[1] + b[1]) / 2, ry);
}

function planetarium(k, D) {
  const W = rmat('marble'), St = M.stone, seg = D ? 64 : 24, Fl = rmat('marbleIn');
  // the platform in two steps, its floor
  k.cyl(St, 19.4, 19.6, .45, 0, 0, 0, seg); k.cyl(St, 18.8, 19, .45, 0, .45, 0, seg); k.add(Fl, new THREE.CircleGeometry(18.6, seg).rotateX(-PI / 2), 0, PY + .01, 0);
  // the drum, its windows between pilasters seen through the arcade
  k.cyl(W, 14.6, 14.6, 7.2, 0, PY, 0, seg);
  for (let i = 1; i < NB; i++) { const a = i / NB * PI * 2, x = Math.sin(a), z = Math.cos(a); // (bay 0 is the entrance)
    k.add(rmat('glassD'), new THREE.ShapeGeometry(arch(1.8, 3.8), D ? 8 : 3), x * 14.63, PY + .6, z * 14.63, a);
    if (D) k.add(W, new THREE.BoxGeometry(.6, 6, .2), Math.sin(a + PI / NB) * 14.66, PY + 3, Math.cos(a + PI / NB) * 14.66, a + PI / NB); }
  // the arcade: a round arch in each bay between columns, an entablature ring on top
  const cw = 2 * AR * Math.sin(PI / NB);
  for (let i = 0; i < NB; i++) { const a = i / NB * PI * 2, ap = AR * Math.cos(PI / NB);
    archWall(k, W, cw + .02, AH, .55, Math.sin(a) * ap, PY, Math.cos(a) * ap, a, [{ x: 0, w: cw - 1, h: AH - .9, y: 0, arch: true }], null, 0, D); }
  for (let i = 0; i < NB; i++) { const a = (i + .5) / NB * PI * 2, s = Math.sin(a), c = Math.cos(a); // engaged columns before the piers
    column(k, W, s * (AR + .3), c * (AR + .3), PY, AH - .2, .34, 'doric', D); post(k, s * (AR + .3), c * (AR + .3), .5, PY, PY + AH); post(k, s * (AR - .2), c * (AR - .2), .45, PY, PY + AH); }
  k.add(W, lathe([[AR + .1, 0], [AR + .75, .05], [AR + .75, .75], [AR + 1, .95], [AR + 1, 1.15], [13.8, 1.15]], seg), 0, PY + AH, 0); // the entablature and its cornice
  k.add(Fl, new THREE.RingGeometry(14.6, AR - .2, seg, 1).rotateX(PI / 2), 0, PY + AH - .02, 0); // the arcade's ceiling
  // the band of vertical fins, the upper drum
  const yf = PY + AH + 1.15;
  for (let i = 0; i < (D ? 72 : 36); i++) { const a = i / (D ? 72 : 36) * PI * 2; k.add(W, new THREE.BoxGeometry(.28, 1.5, .7), Math.sin(a) * 16.4, yf + .75, Math.cos(a) * 16.4, a); }
  k.add(W, lathe([[16.9, 0], [16.9, .25], [14.2, .25]], seg), 0, yf + 1.5, 0); k.cyl(W, 15.9, 15.9, 1.5, 0, yf, 0, seg);
  k.add(W, lathe([[13.9, 0], [14.2, .2], [14.2, .5], [13.8, .7], [13.8, 2], [14.1, 2.2], [14.1, 2.45], [13.4, 2.45]], seg), 0, yf + 1.75, 0);
  // the dome, its raised bands
  const yd = yf + 4.2, R = 13.4, dp = []; for (let i = 0; i <= (D ? 24 : 10); i++) { const t = i / (D ? 24 : 10) * PI / 2; dp.push([R * Math.cos(t), R * Math.sin(t)]); }
  k.add(W, lathe(dp, seg), 0, yd, 0);
  if (D) for (const t of [.12, .3, .55]) { const a = t * PI / 2; k.add(W, new THREE.TorusGeometry(R * Math.cos(a) + .04, .12, 5, seg).rotateX(PI / 2), 0, yd + R * Math.sin(a), 0); }
  // the harmika: a square railing on a plinth at the top, a slab over it; the mast and the three umbrellas
  const yh = yd + R - .3, hs = 2.2;
  k.add(W, new THREE.BoxGeometry(hs * 2 + .6, .5, hs * 2 + .6), 0, yh + .25, 0);
  for (const [a, b] of [[[-hs, hs], [hs, hs]], [[-hs, -hs], [hs, -hs]], [[-hs, -hs], [-hs, hs]], [[hs, -hs], [hs, hs]]]) vedika(k, D, a, b, yh + .5, 1.4);
  k.add(W, new THREE.BoxGeometry(hs * 2, 1.4, hs * 2), 0, yh + 1.2, 0); k.add(W, new THREE.BoxGeometry(hs * 2 + .8, .3, hs * 2 + .8), 0, yh + 2.05, 0);
  k.add(M.gold, new THREE.CylinderGeometry(.13, .15, 4.6, 8), 0, yh + 2.2 + 2.3, 0);
  for (const [r, y] of [[1.7, 1.4], [1.2, 2.6], [.75, 3.7]]) k.add(M.gold, lathe([[0, .25], [r, 0], [r, -.08], [0, .12]], D ? 24 : 10), 0, yh + 2.2 + y, 0);
  // the entrance porch: a flat roof with a deep eave on four columns, glass doors in the drum
  const pz0 = AR + 1, pz1 = pz0 + 5, pw = 11;
  k.box(St, pw + .4, PY, pz1 - 18 + .4, 0, 0, (18 + pz1 + .4) / 2); // its plinth, past the platform's edge
  for (const x of [-4.5, -1.5, 1.5, 4.5]) { column(k, W, x, pz1 - .6, PY, 5.4, .38, 'doric', D); post(k, x, pz1 - .6, .5, PY, PY + 5.4); }
  k.add(W, new THREE.BoxGeometry(pw, .8, pz1 - pz0 + .6), 0, PY + 5.8, (pz0 + pz1) / 2); k.add(W, new THREE.BoxGeometry(pw + 1.6, .16, pz1 - pz0 + 2), 0, PY + 6.25, (pz0 + pz1) / 2 + .4);
  k.add(Fl, new THREE.BoxGeometry(pw - .4, .03, pz1 - pz0 + .3), 0, PY + 5.39, (pz0 + pz1) / 2);
  for (const s of [-1, 1]) { k.box(W, .6, 6.2, pz1 - pz0 - .6, s * (pw / 2 - .3), PY, (pz0 + pz1) / 2 - .3); }
  k.add(Fl, new THREE.BoxGeometry(pw - 1.2, .03, pz1 - pz0), 0, PY + .02, (pz0 + pz1) / 2);
  k.add(rmat('glassD'), new THREE.PlaneGeometry(6, 3.6), 0, PY + 1.8, 14.66); for (const x of [-3, -1, 1, 3]) k.add(M.steel, new THREE.BoxGeometry(.1, 3.6, .1), x, PY + 1.8, 14.7);
  k.box(St, 9, .45, 1.2, 0, 0, pz1 + .5); // a step down to the drive
}
const arch = (w, h) => { const r = w / 2, s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, PI, false); s.lineTo(-r, 0); return s; };

export function birlaPlanetarium(k) { lod(k, (kk, D) => planetarium(kk, D), 320); }
