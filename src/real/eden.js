import * as THREE from 'three';
import { M, PI } from '../kit.js';
import { rmat, lod, post } from './arch.js';

// Eden Gardens, rebuilt: the bowl. The field (the square, the pitch and its creases, the boundary rope, sight screens at both ends),
// the ring of advertising boards; the lower tier of stepped seats, a fascia of advertising, the upper tier; seats in coloured blocks
// with grey aisles; the outer wall with fins and gates, the ring of back columns; the white cantilevered roof with steel trusses on
// it; the four lattice floodlight towers with their lamp heads turned to the field. Solid to the player, as before.

let MATS = null;
function mats() {
  if (MATS) return MATS;
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const seats = cv(1024, 8, (g, w, h) => { const P = ['#1f4fa8', '#2a62c4', '#1f4fa8', '#c8352a', '#1f4fa8', '#2a62c4', '#e3b23c', '#1f4fa8', '#2e8b57'];
    for (let i = 0; i < 36; i++) { g.fillStyle = P[i % P.length]; g.fillRect(i * w / 36, 0, w / 36, h); g.fillStyle = '#8e8a83'; g.fillRect(i * w / 36, 0, 4, h); } });
  const ads = cv(2048, 32, (g, w, h) => { const P = [['#b3261e', '#fff'], ['#12356b', '#ffd34d'], ['#0f7a3a', '#fff'], ['#111', '#e3b23c'], ['#ffd34d', '#12356b'], ['#6a1b9a', '#fff']];
    for (let i = 0; i < 24; i++) { const [b, f] = P[i % P.length], x = i * w / 24; g.fillStyle = b; g.fillRect(x, 0, w / 24, h); g.fillStyle = f; g.fillRect(x + 10, 9, w / 24 * .55, 7); g.fillRect(x + 10, 19, w / 24 * .3, 4); g.fillRect(x + w / 24 * .7, 6, 12, 20); } });
  MATS = { seats: new THREE.MeshStandardMaterial({ map: seats, roughness: .6 }), ads: new THREE.MeshStandardMaterial({ map: ads, roughness: .5, emissive: '#ffffff', emissiveMap: ads, emissiveIntensity: .25, side: THREE.DoubleSide }),
    roof: new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: .55, side: THREE.DoubleSide }), white: new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: .6 }) };
  return MATS;
}
// (a profile drawn foot to top faces outward: these are given foot to top but are to face the field, so they are turned round)
const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), seg);
// a bar from p to q (thin box of thickness t), for trusses and lattices
function bar(k, mat, p, q, t) {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), L = a.distanceTo(b), g = new THREE.BoxGeometry(t, L, t);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  k.add(mat, g, 0, 0, 0);
}
// stepped seats: from (r0, y0) to (r1, y1) in n rows (tread then riser)
function steps(r0, y0, r1, y1, n) { const p = [[r0, y0]], dr = (r1 - r0) / n, dy = (y1 - y0) / n; for (let i = 0; i < n; i++) { p.push([r0 + dr * (i + 1), y0 + dy * i]); p.push([r0 + dr * (i + 1), y0 + dy * (i + 1)]); } return p; }

function eden(k, D) {
  const X = mats(), seg = D ? 112 : 40, St = rmat('steel'), Cn = M.conc;
  // the field
  k.cyl(M.grass, 38, 38, .12, 0, 0, 0, D ? 64 : 24); k.box(M.cream, 3, .16, 20.1, 0, 0, 0);
  if (D) { for (const z of [-8.8, 8.8]) k.box(X.white, 3.6, .17, .08, 0, 0, z); for (const z of [-10, 10]) k.box(X.white, 2.64, .17, .08, 0, 0, z);
    k.add(X.white, new THREE.RingGeometry(33.9, 34.1, 64).rotateX(-PI / 2), 0, .14, 0); k.add(X.white, new THREE.RingGeometry(24.9, 25, 48).rotateX(-PI / 2), 0, .13, 0);
    for (const s of [-1, 1]) { k.add(X.white, new THREE.BoxGeometry(.24, .72, .06).translate(0, .45, 0), 0, .1, s * 10); } } // the stumps
  for (const s of [-1, 1]) k.box(X.white, 12, 6, .4, 0, 0, s * 36.6); // sight screens
  k.add(X.ads, new THREE.CylinderGeometry(35.8, 35.8, .9, seg, 1, true), 0, .55, 0);
  // the bowl: the lower tier, the fascia, the upper tier, the parapet
  k.add(Cn, lathe([[38.6, 0], [38.6, 1.6], [39, 1.6]], seg), 0, 0, 0);
  k.add(X.seats, lathe(steps(39, 1.6, 48, 9.2, D ? 16 : 6), seg), 0, 0, 0);
  k.add(X.ads, lathe([[48, 9.2], [48, 11.6]], seg), 0, 0, 0); k.add(Cn, lathe([[48, 11.6], [48.6, 11.6]], seg), 0, 0, 0);
  k.add(X.seats, lathe(steps(48.6, 11.6, 57, 22.4, D ? 18 : 6), seg), 0, 0, 0);
  k.add(Cn, lathe([[57, 22.4], [57, 23.6], [58.3, 23.6], [58.3, 0]], seg), 0, 0, 0);
  // the outer wall: fins, gates
  if (D) for (let i = 0; i < 72; i++) { const a = i / 72 * PI * 2; k.add(X.white, new THREE.BoxGeometry(.35, 23.2, 1.1), Math.cos(a) * 58.7, 11.6, Math.sin(a) * 58.7, PI / 2 - a); }
  for (let i = 0; i < 12; i++) { const a = (i * 6 + 3.5) / 72 * PI * 2; /* between two fins */ k.add(rmat('void'), new THREE.PlaneGeometry(4.6, 4.2), Math.cos(a) * 58.34, 2.1, Math.sin(a) * 58.34, PI / 2 - a); }
  post(k, 0, 0, 59, 0, 60);
  // the roof: back columns, the cantilevered sheet sloping down to the field, trusses on it
  for (let i = 0; i < 36; i++) { const a = i / 36 * PI * 2; k.cyl(St, .45, .5, 26, Math.cos(a) * 59.2, 0, Math.sin(a) * 59.2, D ? 10 : 5); }
  k.add(X.roof, lathe([[44, 25], [52, 25.7], [60, 26.4]], seg), 0, 0, 0); k.add(St, lathe([[43.8, 24.8], [44, 25.3]], seg), 0, 0, 0);
  const nr = D ? 48 : 16;
  for (let i = 0; i < nr; i++) { const a = i / nr * PI * 2, c = Math.cos(a), s = Math.sin(a), at = (r, y) => [c * r, y, s * r];
    bar(k, St, at(59.2, 26.5), at(44.2, 25.1), .35); bar(k, St, at(59.2, 32), at(44.2, 25.4), .35);
    if (D) for (const r of [56, 52, 48]) { const yt = 25.4 + (r - 44.2) / 15 * 6.6, yb = 25.1 + (r - 44.2) / 15 * 1.4; bar(k, St, at(r, yb), at(r, yt), .2); bar(k, St, at(r, yb), at(r + 3.5, 25.1 + (r + 3.5 - 44.2) / 15 * 6.6 + .3), .16); } }
  k.add(St, lathe([[59, 31.8], [59.4, 32.2]], seg), 0, 0, 0);
  // the floodlight towers
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, cx = Math.cos(a) * 66, cz = Math.sin(a) * 66, H = 46;
    const leg = (sx, sz, t) => [cx + sx * (1.8 - 1.1 * t), H * t, cz + sz * (1.8 - 1.1 * t)];
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { bar(k, St, leg(sx, sz, 0), leg(sx, sz, 1), .32); post(k, cx + sx * 1.8, cz + sz * 1.8, .35, 0, 8); }
    if (D) for (let j = 0; j < 9; j++) { const t0 = j / 9, t1 = (j + 1) / 9; for (const [[ax, az], [bx, bz]] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { bar(k, St, leg(ax, az, t0), leg(bx, bz, t1), .12); bar(k, St, leg(bx, bz, t0), leg(ax, az, t1), .12); bar(k, St, leg(ax, az, t1), leg(bx, bz, t1), .12); } }
    const ry = -a - PI / 2, hx = Math.cos(a) * -1.2, hz = Math.sin(a) * -1.2;
    k.add(St, new THREE.BoxGeometry(9, 6.5, .5).rotateX(-.35), cx + hx, H + 2.2, cz + hz, ry);
    k.add(M.lamp, new THREE.BoxGeometry(8.4, 5.9, .1).translate(0, 0, .3).rotateX(-.35), cx + hx, H + 2.2, cz + hz, ry);
    if (D) for (let r = 0; r < 4; r++) k.add(St, new THREE.BoxGeometry(8.4, .12, .4).translate(0, -2.2 + r * 1.47, .4).rotateX(-.35), cx + hx, H + 2.2, cz + hz, ry); }
}

export function edenGardens(k) { lod(k, (kk, D) => eden(kk, D), 420); }
