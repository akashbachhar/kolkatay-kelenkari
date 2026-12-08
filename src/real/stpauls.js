import * as THREE from 'three';
import { PI } from '../kit.js';
import { rmat, lod, mould, ring, PROF, archWall, opening, finial, block } from './arch.js';

// St. Paul's Cathedral, rebuilt (1847, Indo-Gothic; the central tower after Canterbury's Bell Harry, 1938). Site frame: the west front
// at +z. White stucco over brick, slate roofs. The aisleless nave: tall traceried lancets in stained glass between stepped buttresses,
// each buttress carrying a crocketed pinnacle over a battlemented parapet; short transepts with great end windows and octagonal
// turrets; the crossing tower (two stages of paired lancets and louvred belfry openings, battlements, four octagonal corner turrets
// with spires); the west front (the great window with its tracery and rose, the gable and cross, two octagonal turrets with spires)
// and its porch of three pointed arches, which you can walk into; the polygonal apse at the east end.

const H = 15, HW = 8.5, Z0 = -31, Z1 = 26, TZ = -6, TH = 50, PH0 = 2.6; // the nave's eaves, half width, east and west ends; the tower's centre, top; the plinth course

let SG = null;
function stained() { // leaded stained glass, lit from within at dusk
  if (SG) return SG;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), P = ['#2b4a8c', '#8c2b2b', '#c9a23a', '#2f6b4a', '#3a3f8c', '#7a3a6b', '#2b4a8c'];
  g.fillStyle = '#14161c'; g.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 128; y += 8) for (let x = 0; x < 64; x += 8) { g.fillStyle = P[(x * 5 + y * 3) / 8 % P.length | 0]; g.fillRect(x + 1, y + 1, 6, 6); }
  g.fillStyle = '#14161c'; g.fillRect(20, 30, 24, 60); g.fillStyle = '#d9c08a'; g.fillRect(22, 46, 20, 42); g.fillStyle = '#9c2f2f'; g.fillRect(24, 56, 16, 30); g.fillStyle = '#ead9b6'; g.beginPath(); g.arc(32, 39, 6, 0, 7); g.fill();
  g.strokeStyle = '#c9a23a'; g.lineWidth = 2; g.beginPath(); g.arc(32, 39, 8, 0, 7); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.45, .2); // its UVs are in metres
  return SG = new THREE.MeshStandardMaterial({ map: t, roughness: .25, metalness: .3, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .3 });
}
const pointed = (w, h) => opening({ x: 0, y: 0, w, h, arch: 'pointed' });
// a hood mould over a pointed arch w wide: a band t thick following its curve, from the springing up
const hood = (w, t) => { const s = new THREE.Shape(), r = w / 2, R = w + t, th = Math.acos(-r / R); s.moveTo(-r - t, 0); s.absarc(r, 0, R, PI, th, true); s.absarc(-r, 0, R, PI - th, 0, true); s.lineTo(r, 0); s.absarc(-r, 0, w, 0, PI / 3, false); s.absarc(r, 0, w, PI * 2 / 3, PI, false); s.lineTo(-r - t, 0); return s; };

// a pointed window's dressings on a wall face at (x, z) looking along ry: mullions dividing it into lights (d in front of the glass),
// a roundel in its head, the hood mould and the sill
function dress(k, D, w, h, x, y, z, ry, lights, d) {
  const W = rmat('plasterW'), nx = Math.sin(ry), nz = Math.cos(ry), ax = Math.cos(ry), az = -Math.sin(ry), sp = h - .866 * w;
  const put = (g, dd, yy, u = 0) => k.add(W, g, x + nx * dd + ax * u, yy, z + nz * dd + az * u, ry);
  put(new THREE.BoxGeometry(w + .5, .16, .34), .12, y - .08);
  if (!D) return;
  put(new THREE.ExtrudeGeometry(hood(w, .2), { depth: .14, bevelEnabled: false, curveSegments: 6 }), 0, y + sp);
  for (let i = 1; i < lights; i++) put(new THREE.BoxGeometry(.13, sp + w * .15, .13), d, y + (sp + w * .15) / 2, -w / 2 + w * i / lights);
  if (lights > 1) { put(new THREE.TorusGeometry(w * .2, .05, 4, 14), d, y + sp + w * .36); put(new THREE.BoxGeometry(w, .1, .12), d, y + sp); }
}
// a window on a solid wall: glass laid on the face, and its dressings
function lancet(k, D, w, h, x, y, z, ry, lights = 2) {
  k.add(stained(), new THREE.ShapeGeometry(pointed(w, h), D ? 8 : 3), x + Math.sin(ry) * .03, y, z + Math.cos(ry) * .03, ry);
  dress(k, D, w, h, x, y, z, ry, lights, .1);
}
// battlements along a wall from a to b at y
function crenel(k, a, b, y, h = .8) {
  const W = rmat('plasterW'), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), n = Math.max(3, Math.round(L / 1.1) | 1), ry = Math.atan2(dz, dx);
  k.add(W, new THREE.BoxGeometry(L, .35, .55), (a[0] + b[0]) / 2, y + .17, (a[1] + b[1]) / 2, -ry);
  for (let i = 0; i < n; i += 2) { const t = (i + .5) / n; k.add(W, new THREE.BoxGeometry(L / n, h, .55), a[0] + dx * t, y + .35 + h / 2, a[1] + dz * t, -ry); }
}
// a pinnacle standing at y: an octagonal shaft, a cap, a crocketed spire, a finial; r its radius, h its height
function pinnacle(k, D, x, y, z, r, h) {
  const W = rmat('plasterW'), seg = D ? 8 : 4;
  k.add(W, new THREE.CylinderGeometry(r, r, h * .4, seg), x, y + h * .2, z); k.add(W, new THREE.CylinderGeometry(r * 1.18, r * 1.18, h * .05, seg), x, y + h * .42, z);
  k.add(W, new THREE.ConeGeometry(r * 1.05, h * .55, seg), x, y + h * .445 + h * .275, z);
  if (!D) return;
  for (const f of [.25, .55]) for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 8, rr = r * 1.05 * (1 - f) + r * .12; k.add(W, new THREE.SphereGeometry(r * .2, 4, 3), x + Math.cos(a) * rr, y + h * .445 + f * h * .55, z + Math.sin(a) * rr); }
  finial(k, W, x, y + h * .96, z, r * .45, D);
}
// a buttress against a wall face at (x, z) looking along ry, up to the eaves h, with a pinnacle over the parapet
function buttress(k, D, x, z, ry, h) {
  const W = rmat('plasterW'), nx = Math.sin(ry), nz = Math.cos(ry), h1 = h * .62;
  k.box(W, 1.3, h1, 1.7, x + nx * .85, 0, z + nz * .85, ry);
  if (D) k.add(W, new THREE.BoxGeometry(1.32, .5, 1.95).rotateX(.55), x + nx * 1.05, h1 + .05, z + nz * 1.05, ry); // its weathered set-off
  k.box(W, 1.05, h - h1 + .9, 1.05, x + nx * .52, h1, z + nz * .52, ry);
  pinnacle(k, D, x + nx * .52, h + .9, z + nz * .52, .48, 4);
}

function cathedral(k, D) {
  const W = rmat('plasterW'), Sl = rmat('slate'), Fl = rmat('marbleIn'), L = Z1 - Z0, zc = (Z0 + Z1) / 2;
  // ── the nave: its core, both sides cut with traceried lancets, buttresses, courses, battlements, the slate roof
  k.box(W, 2 * HW - .7, H, L, 0, 0, zc);
  const bayW = [3.25, 9.75, 16.25, 22.75, -15.25, -21.75, -28.25], butZ = [6.5, 13, 19.5, -18.5, -25];
  for (const s of [-1, 1]) {
    const fx = s * HW, ry = s * PI / 2;
    for (const [za, zb] of [[0, Z1], [Z0, -12]]) { // the wall west and east of the transept: the face at fx, its local x along -s·z
      const cz = (za + zb) / 2, open = bayW.filter(z => z > za && z < zb).map(z => ({ x: -s * (z - cz), w: 2.4, h: 9.2, y: 3, arch: 'pointed' }));
      archWall(k, W, zb - za, H, .35, fx, 0, cz, ry, open, stained(), .3, D);
    }
    for (const z of bayW) dress(k, D, 2.4, 9.2, fx, 3, z, ry, 2, -.12);
    for (const z of butZ) buttress(k, D, fx, z, ry, H);
    for (const y of [2.6, H - .6]) mould(k, W, PROF.course(1), [fx, s > 0 ? Z0 : Z1], [fx, s > 0 ? Z1 : Z0], y);
    crenel(k, [fx + s * .1, Z0], [fx + s * .1, Z1], H);
  }
  { const sh = new THREE.Shape(); sh.moveTo(-HW - .1, 0); sh.lineTo(HW + .1, 0); sh.lineTo(0, 8); sh.lineTo(-HW - .1, 0);
    k.add(Sl, new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }).translate(0, 0, -L / 2), 0, H, zc); }
  // ── the transepts: end windows, gables, octagonal turrets with spires, lancets on their faces
  for (const s of [-1, 1]) {
    const x0 = HW - .35, x1 = 22, cx = s * (x0 + x1) / 2, w = x1 - x0;
    k.box(W, w, 13, 12, cx, 0, TZ); ring(k, W, PROF.course(1), w, 12, cx, TZ, 2.6); ring(k, W, PROF.course(1), w, 12, cx, TZ, 12.4);
    lancet(k, D, 4.4, 9.4, s * x1, 2.6, TZ, s * PI / 2, 3);
    for (const [z, ry] of [[TZ + 6, 0], [TZ - 6, PI]]) lancet(k, D, 2, 7, s * 15.5, 3, z, ry);
    { const sh = new THREE.Shape(); sh.moveTo(-6.2, 0); sh.lineTo(6.2, 0); sh.lineTo(0, 5.6); sh.lineTo(-6.2, 0); // the roof, its ridge along x
      k.add(Sl, new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(PI / 2), cx, 13, TZ);
      const gb = new THREE.Shape(); gb.moveTo(-6, 0); gb.lineTo(6, 0); gb.lineTo(0, 5.4); gb.lineTo(-6, 0); // the stone gable, just proud of the roof's end
      k.add(W, new THREE.ExtrudeGeometry(gb, { depth: .6, bevelEnabled: false }).translate(0, 0, -.6).rotateY(PI / 2), s * x1 + .3, 13, TZ); }
    const La = Math.hypot(6, 5.4), a = Math.atan2(5.4, 6); // the gable's raking copings, the cross
    for (const sg of [-1, 1]) k.add(W, new THREE.BoxGeometry(.5, .4, La + .4).translate(0, .2, 0), s * (x1 + .1), 13 + 2.7, TZ + sg * 3, 0, sg * a);
    k.add(W, new THREE.BoxGeometry(.25, 2, .25), s * (x1 + .1), 13 + 6.2, TZ); k.add(W, new THREE.BoxGeometry(.25, .25, 1.1), s * (x1 + .1), 13 + 6.6, TZ);
    for (const z of [TZ - 6, TZ + 6]) { k.cyl(W, .95, .95, 17, s * x1, 0, z, D ? 8 : 6); for (const y of [2.6, 12.4]) k.cyl(W, 1.1, 1.1, .4, s * x1, y, z, 8); pinnacle(k, D, s * x1, 17, z, 1, 6); }
  }
  // ── the crossing tower
  const ts = 12, hs = ts / 2;
  k.box(W, ts, TH, ts, 0, 0, TZ);
  for (const y of [15.4, 30, TH - .7]) ring(k, W, PROF.course(1.2), ts, ts, 0, TZ, y);
  for (const [ry, fx, fz] of [[0, 0, TZ + hs], [PI, 0, TZ - hs], [PI / 2, hs, TZ], [-PI / 2, -hs, TZ]]) {
    const nx = Math.sin(ry), nz = Math.cos(ry), ax = Math.cos(ry), az = -Math.sin(ry);
    for (const o of [-2.3, 2.3]) {
      lancet(k, D, 1.7, 8, fx + ax * o, 19.5, fz + az * o, ry, 1);
      k.add(rmat('void'), new THREE.ShapeGeometry(pointed(2.3, 13), D ? 8 : 3), fx + nx * .03 + ax * o, 32.5, fz + nz * .03 + az * o, ry); // the belfry's openings
      dress(k, D, 2.3, 13, fx + ax * o, 32.5, fz + az * o, ry, 2, .05);
      if (D) for (let y = 33.2; y < 43; y += .55) k.add(rmat('slate'), new THREE.BoxGeometry(2.1, .06, .3).rotateX(-.6), fx + nx * .12 + ax * o, y, fz + nz * .12 + az * o, ry); // louvres
    }
    if (D) for (let i = 0; i < 5; i++) k.add(W, new THREE.ShapeGeometry(pointed(1, 2.6), 4), fx + nx * .04 + ax * (-4 + i * 2), 26.4, fz + nz * .04 + az * (-4 + i * 2), ry); // blind arcading
  }
  for (const [a, b] of [[[-hs, TZ + hs], [hs, TZ + hs]], [[-hs, TZ - hs], [hs, TZ - hs]], [[-hs, TZ - hs], [-hs, TZ + hs]], [[hs, TZ - hs], [hs, TZ + hs]]]) crenel(k, a, b, TH, 1.1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * hs, z = TZ + sz * hs;
    k.add(W, new THREE.CylinderGeometry(1.3, 1.3, TH + 3.5 - 13, D ? 8 : 6), x, 13 + (TH + 3.5 - 13) / 2, z);
    for (const y of [30, TH - .7]) k.add(W, new THREE.CylinderGeometry(1.45, 1.45, .5, 8), x, y + .25, z);
    if (D) for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * PI * 2; k.add(W, new THREE.ShapeGeometry(pointed(.55, 3.2), 4), x + Math.sin(a) * 1.22, 40, z + Math.cos(a) * 1.22, a); } // panelling
    pinnacle(k, D, x, TH + 3.5, z, 1.4, 9); }
  for (const [ry, fx, fz] of [[0, 0, TZ + hs], [PI, 0, TZ - hs], [PI / 2, hs, TZ], [-PI / 2, -hs, TZ]]) for (const o of [-2.4, 2.4]) pinnacle(k, D, fx + Math.cos(ry) * o, TH + 1.4, fz - Math.sin(ry) * o, .32, 2.6);
  // ── the west front: the core, its face cut with the great window, the gable and cross, the flanking turrets
  const FH = 21; // the front's height to the gable's foot
  k.box(W, 20, FH, 3.6, 0, 0, Z1 + 1.8);
  archWall(k, W, 20, FH, .4, 0, 0, Z1 + 4, 0, [{ x: 0, w: 6.2, h: 10.6, y: 8.8, arch: 'pointed' }], stained(), .35, D);
  { const wy = 8.8, sp = wy + 10.6 - .866 * 6.2, put = (g, x, y, d = -.18) => k.add(W, g, x, y, Z1 + 4 + d);
    put(new THREE.ExtrudeGeometry(hood(6.2, .32), { depth: .2, bevelEnabled: false, curveSegments: 8 }), 0, sp, 0); put(new THREE.BoxGeometry(6.9, .2, .5), 0, wy - .1, .1);
    if (D) { for (const x of [-1.55, 0, 1.55]) put(new THREE.BoxGeometry(.16, sp - wy + .6, .16), x, (wy + sp + .6) / 2); put(new THREE.BoxGeometry(6.2, .14, .16), 0, wy + 3);
      put(new THREE.TorusGeometry(1.4, .1, 5, 24), 0, sp + 2.1); put(new THREE.TorusGeometry(.55, .08, 5, 16), 0, sp + 2.1); for (let i = 0; i < 6; i++) { const a = i * PI / 3; put(new THREE.TorusGeometry(.38, .06, 4, 12), Math.cos(a) * .98, sp + 2.1 + Math.sin(a) * .98); } } }
  for (const y of [PH0, FH - .6]) mould(k, W, PROF.course(1.1), [10, Z1 + 4], [-10, Z1 + 4], y);
  { const gb = new THREE.Shape(); gb.moveTo(-10, 0); gb.lineTo(10, 0); gb.lineTo(0, 7); gb.lineTo(-10, 0); k.add(W, new THREE.ExtrudeGeometry(gb, { depth: 4, bevelEnabled: false }).translate(0, 0, -4), 0, FH, Z1 + 4);
    const La = Math.hypot(10, 7), a = Math.atan2(7, 10); for (const sg of [-1, 1]) k.add(W, new THREE.BoxGeometry(La + .4, .45, 4.6).translate(0, .22, 0), sg * 5, FH + 3.5, Z1 + 2, 0, 0, -sg * a);
    if (D) for (let i = 1; i < 8; i++) for (const sg of [-1, 1]) { const t = i / 8; k.add(W, new THREE.SphereGeometry(.22, 4, 3), sg * 10 * (1 - t), FH + .5 + 7 * t, Z1 + 4.2); } // crockets
    k.add(W, new THREE.ShapeGeometry(pointed(1.2, 2.4), 4), 0, FH + 1.4, Z1 + 4.03); k.add(rmat('void'), new THREE.ShapeGeometry(pointed(.9, 2), 4), 0, FH + 1.6, Z1 + 4.05);
    k.add(W, new THREE.BoxGeometry(.4, 3, .4), 0, FH + 8.4, Z1 + 3.5); k.add(W, new THREE.BoxGeometry(1.7, .4, .4), 0, FH + 9.2, Z1 + 3.5); }
  for (const s of [-1, 1]) { const x = s * 10.6, z = Z1 + 3.4, th = FH + 5;
    k.cyl(W, 1.55, 1.55, th, x, 0, z, 8); for (const y of [PH0, 13, FH - .6, th]) k.cyl(W, 1.75, 1.75, .45, x, y, z, 8);
    if (D) for (const y of [10, 16, 22]) for (const a of [s * PI / 2 - .4, s * PI / 2 + .4, 0]) k.add(rmat('void'), new THREE.ShapeGeometry(pointed(.35, 1.8), 3), x + Math.sin(a) * 1.47, y, z + Math.cos(a) * 1.47, a); // slits
    crenel(k, [x - 1.5, z + 1.5], [x + 1.5, z + 1.5], th + .45, .6); pinnacle(k, D, x, th + .45, z, 1.45, 8); }
  // ── the porch: three pointed arches in front, one each side, a battlemented roof; walkable
  const PZ = Z1 + 4, PD = 8, PH = 7.6, pz = PZ + PD / 2;
  archWall(k, W, 18, PH, .7, 0, 0, PZ + PD, 0, [-6, 0, 6].map(x => ({ x, w: 3.6, h: 6.2, y: 0, arch: 'pointed' })), null, 0, D);
  for (const s of [-1, 1]) archWall(k, W, PD, PH, .7, s * 9, 0, pz, s * PI / 2, [{ x: 0, w: 3.4, h: 6, y: 0, arch: 'pointed' }], null, 0, D);
  if (D) for (const x of [-6, 0, 6]) k.add(W, new THREE.ExtrudeGeometry(hood(3.6, .22), { depth: .14, bevelEnabled: false, curveSegments: 6 }), x, 6.2 - .866 * 3.6, PZ + PD);
  k.add(W, new THREE.BoxGeometry(18, .6, PD), 0, PH + .3, pz); k.add(Fl, new THREE.BoxGeometry(16.6, .05, PD - 1.4), 0, PH - .02, pz); k.add(Fl, new THREE.BoxGeometry(16.6, .04, PD - .2), 0, .02, pz);
  mould(k, W, PROF.course(1), [9, PZ + PD], [-9, PZ + PD], PH - .5);
  crenel(k, [-9, PZ + PD - .2], [9, PZ + PD - .2], PH + .6, .7);
  for (const s of [-1, 1]) { crenel(k, [s * 8.8, PZ], [s * 8.8, PZ + PD], PH + .6, .7); pinnacle(k, D, s * 8.8, PH + .6, PZ + PD - .2, .5, 3.4); }
  k.add(M_WOOD(), new THREE.ShapeGeometry(pointed(3.4, 5.4), D ? 8 : 3), 0, 0, PZ + .03); for (const s of [-1, 1]) k.add(M_WOOD(), new THREE.ShapeGeometry(pointed(1.6, 3.4), 4), s * 5, 0, PZ + .03); // the doors
  block(k, 0, PZ - .25, 17.6, .5, 0, PH + .6); // the shut doors' wall
  if (D) k.add(W, new THREE.ExtrudeGeometry(hood(3.4, .22), { depth: .14, bevelEnabled: false, curveSegments: 6 }), 0, 5.4 - .866 * 3.4, PZ);
  for (const [x, w] of [[-8.4, 1.2], [-3, 2.4], [3, 2.4], [8.4, 1.2]]) block(k, x, PZ + PD - .35, w, .7, 0, PH + .6);
  for (const s of [-1, 1]) for (const z of [PZ + 1.15, PZ + PD - 1.15]) block(k, s * 8.65, z, .7, 2.3, 0, PH + .6);
  // ── the apse: half an octagon of lancets between buttresses, battlements, its slate roof
  k.cyl(W, HW, HW, 14, 0, 0, Z0, 8);
  const ap = HW * Math.cos(PI / 8);
  for (let i = 2; i < 6; i++) { const a = (i + .5) / 8 * PI * 2; lancet(k, D, 1.9, 7.6, Math.sin(a) * ap, 3, Z0 + Math.cos(a) * ap, a); }
  for (let i = 2; i <= 6; i++) { const a = i / 8 * PI * 2; buttress(k, D, Math.sin(a) * HW, Z0 + Math.cos(a) * HW, a, 14);
    if (i < 6) { const b = (i + 1) / 8 * PI * 2; crenel(k, [Math.sin(a) * (HW + .05), Z0 + Math.cos(a) * (HW + .05)], [Math.sin(b) * (HW + .05), Z0 + Math.cos(b) * (HW + .05)], 14, .7); } }
  k.add(Sl, new THREE.ConeGeometry(HW + .3, 7, 8), 0, 14 + 3.5, Z0);
}
let WOOD = null; const M_WOOD = () => WOOD || (WOOD = new THREE.MeshStandardMaterial({ color: '#4a2e1c', roughness: .7 }));

export function stPauls(k) { lod(k, (kk, D) => cathedral(kk, D), 340); }
