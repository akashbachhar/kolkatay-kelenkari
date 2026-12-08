import * as THREE from 'three';
import { M, PI } from '../kit.js';
import { rmat, lod, mould, ring, PROF, archWall, opening, finial, block } from './arch.js';

// New Market (Sir Stuart Hogg Market), rebuilt (1874, R. R. Bayne): Victorian Gothic in red brick with cream stone bands. Site frame:
// the Lindsay Street front at +z. Two floors: a ground floor of pointed arches opening onto lit shops, an upper floor of paired
// pointed windows under hood moulds, a corbelled cornice; a steep tiled roof with gabled dormers; two gabled entrance bays (a deep
// pointed doorway you can step into, a triple lancet and a roundel above, pinnacles); the clock tower at the corner (stages banded in
// cream, lancets, four clock faces, a corbelled cornice, a steep slate roof with lucarnes and an iron finial).

const TOP = 11, G1 = 5.6, ZF = 18, X = 32; // the eaves, the first floor, the front's face, the half length

let SHOP = null;
export function shops() { // lit shop interiors: shelves of cloth, shoes, bags and tins under warm light
  if (SHOP) return SHOP;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'), P = ['#b3261e', '#e3b23c', '#1f4fa8', '#2e8b57', '#d8568a', '#f4f1e8', '#6a1b9a', '#e8742a', '#3a2a1a'];
  g.fillStyle = '#d9b77a'; g.fillRect(0, 0, 256, 64);
  for (let s = 0; s < 4; s++) { const y = 6 + s * 14; g.fillStyle = '#6b4a2a'; g.fillRect(0, y + 11, 256, 2); for (let x = 2; x < 254;) { const w = 3 + (x * 7 + s * 13) % 6; g.fillStyle = P[(x * 3 + s * 5) % P.length]; g.fillRect(x, y + 1 + (x % 3), w, 10 - (x % 3)); x += w + 1; } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.12, .22); // UVs in metres
  return SHOP = new THREE.MeshStandardMaterial({ map: t, roughness: .8, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .45 });
}
const pointed = (w, h) => opening({ x: 0, y: 0, w, h, arch: 'pointed' });
const hood = (w, t) => { const s = new THREE.Shape(), r = w / 2, R = w + t, th = Math.acos(-r / R); s.moveTo(-r - t, 0); s.absarc(r, 0, R, PI, th, true); s.absarc(-r, 0, R, PI - th, 0, true); s.lineTo(r, 0); s.absarc(-r, 0, w, 0, PI / 3, false); s.absarc(r, 0, w, PI * 2 / 3, PI, false); s.lineTo(-r - t, 0); return s; };
// a pointed window laid on a wall face at (x, z) looking along ry, with a cream hood mould and sill
function win(k, D, w, h, x, y, z, ry, glass = rmat('glassD')) {
  const St = rmat('plasterY'), nx = Math.sin(ry), nz = Math.cos(ry);
  k.add(glass, new THREE.ShapeGeometry(pointed(w, h), D ? 6 : 3), x + nx * .03, y, z + nz * .03, ry);
  if (!D) return;
  k.add(St, new THREE.ExtrudeGeometry(hood(w, .16), { depth: .1, bevelEnabled: false, curveSegments: 5 }), x, y + h - .866 * w, z, ry);
  k.add(St, new THREE.BoxGeometry(w + .3, .12, .2), x + nx * .1, y - .06, z + nz * .1, ry);
}
// a steep roof: a triangle w across (along x after turning), h high, L long, its foot at y; ridge along x when alongX
function roof(k, mat, w, h, L, x, y, z, alongX = true) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }).translate(0, 0, -L / 2); if (alongX) g.rotateY(PI / 2);
  k.add(mat, g, x, y, z);
}
const pyramid = (k, mat, s, h, x, y, z) => k.add(mat, new THREE.ConeGeometry(s * .7072, h, 4, 1).rotateY(PI / 4), x, y + h / 2, z);

function market(k, D) {
  const Bk = rmat('brick'), St = rmat('plasterY'), Tl = rmat('tiles'), Sl = rmat('slate');
  // the body: the core, the front's veneer cut into a pointed arcade of shops, the upper windows, the bands
  k.box(Bk, 2 * X, TOP, 35, 0, 0, ZF - 1 - 17.5);
  const bays = [], bw = 4.3;
  for (let x = -X + bw / 2; x < X; x += bw) if (Math.abs(x + 22) > 6.5 && Math.abs(x) > 6.5 && Math.abs(x - 24) > 4.3) bays.push(x);
  archWall(k, Bk, 2 * X, G1, .5, 0, 0, ZF, 0, bays.map(x => ({ x, w: 3.1, h: 4.4, y: .2, arch: 'pointed' })), shops(), .85, D);
  block(k, 0, ZF - .5, 2 * X, 1, 0, TOP);
  k.add(Bk, new THREE.BoxGeometry(2 * X, TOP - G1, .5), 0, G1 + (TOP - G1) / 2, ZF - .25);
  for (const x of bays) { if (D) k.add(St, new THREE.ExtrudeGeometry(hood(3.1, .2), { depth: .12, bevelEnabled: false, curveSegments: 5 }), x, .2 + 4.4 - .866 * 3.1, ZF);
    for (const o of [-.75, .75]) win(k, D, 1.1, 2.8, x + o, G1 + 1.2, ZF, 0); }
  for (const y of [0, G1 - .3, G1 + 1.05]) mould(k, St, PROF.course(1), [X, ZF], [-X, ZF], y);
  mould(k, St, PROF.cornice(1.1), [X, ZF], [-X, ZF], TOP - .7);
  if (D) for (let x = -X + .5; x < X; x += 1) k.add(St, new THREE.BoxGeometry(.3, .4, .35), x, TOP - 1, ZF + .17); // the corbel table
  // the sides and back: windows on both floors, bands round
  for (const [ry, fx, fz, w, n] of [[PI / 2, X, -.5, 35, 7], [-PI / 2, -X, -.5, 35, 7], [PI, 0, ZF - 36, 2 * X, 14]]) {
    const ax = Math.cos(ry), az = -Math.sin(ry);
    for (let i = 0; i < n; i++) { const o = -w / 2 + w * (i + .5) / n; win(k, D, 1.5, 3.2, fx + ax * o, 1, fz + az * o, ry); win(k, D, 1.3, 2.8, fx + ax * o, G1 + 1.2, fz + az * o, ry); } }
  for (const y of [G1 - .3, TOP - .6]) for (const [a, b] of [[[X, ZF - 36], [X, ZF]], [[-X, ZF], [-X, ZF - 36]], [[-X, ZF - 36], [X, ZF - 36]]]) mould(k, St, PROF.course(1), a, b, y);
  // the steep tiled roof, gabled dormers along its front
  roof(k, Tl, 36.4, 9, 2 * X + .4, 0, TOP, ZF - 18);
  for (const x of [-30.5, -11, 9.5, 15]) { const dz = ZF - 4.2;
    k.add(Bk, new THREE.BoxGeometry(2.6, 2.8, 2.4), x, TOP + 2.2, dz); roof(k, Tl, 3.2, 1.8, 2.8, x, TOP + 3.6, dz, false);
    win(k, D, 1, 1.8, x, TOP + 1.2, dz + 1.2, 0); }
  // the two gabled entrance bays: a deep pointed doorway you can step into, a triple lancet, a roundel, the gable with pinnacles
  for (const bx of [-22, 0]) {
    const z0 = ZF, z1 = ZF + 2.6, bw2 = 12, gh = 6.5;
    archWall(k, Bk, bw2, TOP + 2, .7, bx, 0, z1, 0, [{ x: 0, w: 5, h: 7, y: 0, arch: 'pointed' }], null, 0, D);
    for (const s of [-1, 1]) { k.box(Bk, 3.4, TOP + 2, z1 - .7 - z0 + .5, bx + s * 4.3, 0, (z0 + z1 - .7) / 2 - .25); block(k, bx + s * 4.3, (z0 + z1) / 2, 3.4, z1 - z0, 0, TOP + 2); }
    k.add(rmat('void'), new THREE.PlaneGeometry(5.2, 7.2), bx, 3.6, z0 + .03); k.add(St, new THREE.BoxGeometry(5.2, .1, 2.6), bx, .05, (z0 + z1) / 2); k.add(Bk, new THREE.BoxGeometry(5.2, TOP + 2 - 7, z1 - z0), bx, 7 + (TOP + 2 - 7) / 2, (z0 + z1) / 2 - .35);
    if (D) k.add(St, new THREE.ExtrudeGeometry(hood(5, .3), { depth: .16, bevelEnabled: false, curveSegments: 6 }), bx, 7 - .866 * 5, z1);
    for (const y of [0, G1 - .3, TOP + 1.4]) mould(k, St, PROF.course(1.1), [bx + bw2 / 2, z1], [bx - bw2 / 2, z1], y);
    for (const o of [-1.3, 0, 1.3]) win(k, D, 1, o ? 2.8 : 3.4, bx + o, 7.8, z1, 0);
    k.add(St, new THREE.TorusGeometry(.9, .14, 5, 16), bx, TOP + 2 + 2.4, z1 + .1); k.add(rmat('glassD'), new THREE.CircleGeometry(.85, 16), bx, TOP + 2 + 2.4, z1 + .04);
    { const g = new THREE.Shape(); g.moveTo(-bw2 / 2, 0); g.lineTo(bw2 / 2, 0); g.lineTo(0, gh); g.lineTo(-bw2 / 2, 0); k.add(Bk, new THREE.ExtrudeGeometry(g, { depth: z1 - z0 + 4, bevelEnabled: false }).translate(0, 0, -(z1 - z0 + 4)), bx, TOP + 2, z1);
      roof(k, Tl, bw2 + .6, gh + .3, z1 - z0 + 4, bx, TOP + 2 - .05, z1 - (z1 - z0 + 4) / 2 - .2, false);
      const La = Math.hypot(bw2 / 2, gh), a = Math.atan2(gh, bw2 / 2); for (const sg of [-1, 1]) k.add(St, new THREE.BoxGeometry(La + .3, .35, .8), bx + sg * bw2 / 4, TOP + 2 + gh / 2 + .15, z1 - .2, 0, 0, -sg * a); }
    finial(k, St, bx, TOP + 2 + gh, z1 - .2, 1.2, D);
    for (const s of [-1, 1]) { k.add(Bk, new THREE.BoxGeometry(.9, 2.6, .9), bx + s * (bw2 / 2 - .2), TOP + 2 + 1.3, z1 - .3); k.add(Sl, new THREE.ConeGeometry(.65, 2.4, 4).rotateY(PI / 4), bx + s * (bw2 / 2 - .2), TOP + 2 + 2.6 + 1.2, z1 - .3); }
  }
  // the clock tower
  const tx = 24, tz = 19, ts = 7.5, th = 27, hs = ts / 2;
  k.box(Bk, ts, th, ts, tx, 0, tz);
  for (const y of [0, G1 - .3, TOP - .6, 18, th - .8]) ring(k, St, PROF.course(1.1), ts, ts, tx, tz, y);
  if (D) for (let y = 1.2; y < th - 1; y += 2.2) ring(k, St, [[0, 0], [.04, 0], [.04, .3], [0, .3]], ts, ts, tx, tz, y); // cream bands in the brick
  for (const [ry, fx, fz] of [[0, tx, tz + hs], [PI, tx, tz - hs], [PI / 2, tx + hs, tz], [-PI / 2, tx - hs, tz]]) {
    const nx = Math.sin(ry), nz = Math.cos(ry);
    if (ry === 0) { k.add(rmat('void'), new THREE.ShapeGeometry(pointed(3, 4.6), D ? 8 : 3), fx, 0, fz + .03); if (D) k.add(St, new THREE.ExtrudeGeometry(hood(3, .22), { depth: .14, bevelEnabled: false, curveSegments: 6 }), fx, 4.6 - .866 * 3, fz); }
    else win(k, D, 1.4, 3.2, fx, 1.2, fz, ry);
    for (const o of [-.9, .9]) win(k, D, 1, 3.4, fx + Math.cos(ry) * o, G1 + 1.6, fz - Math.sin(ry) * o, ry);
    win(k, D, 1.2, 4, fx, 12.4, fz, ry);
    k.clock(4.2, fx + nx * .05, 22.6, fz + nz * .05, ry);
    if (D) k.add(St, new THREE.TorusGeometry(2.35, .18, 5, 24), fx + nx * .12, 22.6, fz + nz * .12, ry);
  }
  if (D) for (const [a, b] of [[[tx - hs, tz + hs], [tx + hs, tz + hs]], [[tx - hs, tz - hs], [tx + hs, tz - hs]], [[tx - hs, tz - hs], [tx - hs, tz + hs]], [[tx + hs, tz - hs], [tx + hs, tz + hs]]]) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx); for (let i = 0; i < 9; i++) { const t = (i + .5) / 9; k.add(St, new THREE.BoxGeometry(.35, .55, .5), a[0] + dx * t, th - 1.2, a[1] + dz * t, ry); } }
  k.add(St, new THREE.BoxGeometry(ts + 1, .5, ts + 1), tx, th + .25, tz);
  pyramid(k, Sl, ts + .6, 10, tx, th + .5, tz);
  for (const [ry, fx, fz] of [[0, tx, tz + 3], [PI, tx, tz - 3], [PI / 2, tx + 3, tz], [-PI / 2, tx - 3, tz]]) { // gabled lucarnes on the roof
    k.add(Sl, new THREE.BoxGeometry(1.6, 2.4, 1.6), fx, th + 2.4, fz, ry); k.add(rmat('void'), new THREE.ShapeGeometry(pointed(.9, 1.7), 4), fx + Math.sin(ry) * .82, th + 1.5, fz + Math.cos(ry) * .82, ry); }
  finial(k, M.iron, tx, th + 10.3, tz, 1.6, D); if (D) k.add(M.iron, new THREE.BoxGeometry(1.6, .06, .06), tx, th + 12.4, tz);
}

export function newMarket(k) { lod(k, (kk, D) => market(kk, D), 320); }
