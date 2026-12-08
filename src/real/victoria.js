import * as THREE from 'three';
import { Kit, M, PI } from '../kit.js';
import { angel } from '../gardens.js';
import { rmat, lod, mould, ring, PROF, column, entab, archWall, bays, balustrade, balRing, domeL, chhatri, figure } from './arch.js';

// The Victoria Memorial Hall, rebuilt (1906–21, William Emerson; white Makrana marble). In the site's frame: the hall at the origin,
// +z north to the Maidan. 98 × 68 m on its plinth, 56 m to the top of the Angel. A high plinth on two broad steps with a balustrade
// round its edge and a grand staircase to the north porch; the hall two storeys high, an arcaded loggia below and a colonnade of paired
// columns above on both long fronts, tall arched windows down the flanks; four square corner towers carrying domed kiosks; the north
// porch a great arch between paired Corinthian columns, crowned by a sculpture group, the south porch a deep Ionic colonnade;
// in the middle a square base with a kiosk at each corner, a drum ringed by columns and windows, the ribbed dome, its lantern and
// the bronze Angel of Victory. Every part is real geometry (mouldings, lathed columns, cut-through arches, turned balusters), the
// marble the CC0 set (rmat). Near and far versions (lod): colliders come from the near one.

const Y0 = 2, Y1 = 9.6, Y2 = 17.3; // the plinth's top, the first floor's line, the roof

// build part of the hall in its own frame turned by ry about the origin: a front built facing +z becomes the south (PI) or a flank
function xform(k, ry, fn) {
  const s = new Kit(); s.cl = k.cl ? [] : null; fn(s);
  const m = new THREE.Matrix4().makeRotationY(ry), c = Math.cos(ry), sn = Math.sin(ry);
  for (const [mat, list] of s.parts) { if (!k.parts.has(mat)) k.parts.set(mat, []); for (const g of list) k.parts.get(mat).push(g.applyMatrix4(m)); }
  if (k.cl) for (const [b, x, z, a, d, r2, y0, top, nf] of s.cl) k.cl.push([b, x * c + z * sn, -x * sn + z * c, a, d, r2 + ry, y0, top, nf]);
}
const block = (k, x, z, w, d, y0, top, ry = 0) => k.cl && k.cl.push([true, x, z, w, d, ry, y0, top, false]);
const post = (k, x, z, r, y0, top) => k.cl && k.cl.push([false, x, z, r, 0, 0, y0, top, false]);

const arch = (w, h, x0 = 0, y0 = 0) => { const r = w / 2, s = new THREE.Shape(); s.moveTo(x0 - r, y0); s.lineTo(x0 + r, y0); s.lineTo(x0 + r, y0 + h - r); s.absarc(x0, y0 + h - r, r, 0, PI, false); s.lineTo(x0 - r, y0); return s; };
// an arched window (or door, or niche) on a wall whose face is at (x, z) looking along ry: glass, a moulded architrave, sill, keystone
function win(k, D, w, h, x, y, z, ry, kind = 'win') {
  const nx = Math.sin(ry), nz = Math.cos(ry), at = d => [x + nx * d, z + nz * d], Mb = rmat('marble'), r = w / 2;
  const put = (mat, g, d, yy = y) => { const [px, pz] = at(d); k.add(mat, g, px, yy, pz, ry); };
  if (kind === 'door') { put(M.wood, new THREE.BoxGeometry(w, h - r, .1), .02, y + (h - r) / 2); put(rmat('glassD'), new THREE.CircleGeometry(r, D ? 10 : 4, 0, PI), .05, y + h - r); }
  else put(kind === 'niche' ? rmat('marbleIn') : rmat('glassD'), new THREE.ShapeGeometry(arch(w, h), D ? 8 : 3), .05);
  if (!D) return;
  const ro = r + .25, cy = h - r, f = new THREE.Shape(); // the architrave round it: an arched band, open at the foot
  f.moveTo(-ro, 0); f.lineTo(-ro, cy); f.absarc(0, cy, ro, PI, 0, true); f.lineTo(ro, 0); f.lineTo(r, 0); f.lineTo(r, cy); f.absarc(0, cy, r, 0, PI, false); f.lineTo(-r, 0); f.lineTo(-ro, 0);
  put(Mb, new THREE.ExtrudeGeometry(f, { depth: .14, bevelEnabled: false, curveSegments: 8 }), 0);
  put(Mb, new THREE.BoxGeometry(w + .8, .16, .34), .12, y - .08); put(Mb, new THREE.BoxGeometry(.42, .62, .24), .12, y + h - .2);
  if (kind === 'win') { put(rmat('marbleW'), new THREE.BoxGeometry(.08, h - r, .06), .09, y + (h - r) / 2); put(rmat('marbleW'), new THREE.BoxGeometry(w, .08, .06), .09, y + h - r); }
  if (kind === 'door') put(M.iron, new THREE.BoxGeometry(.06, h - r, .14), .07, y + (h - r) / 2);
}

// a wing of a long front: the arcaded loggia below, a gallery of paired Ionic columns above; x from cx - 8.25 to cx + 8.25, the core's face at z 24
function wing(k, D, cx) {
  const Mb = rmat('marble'), Mw = rmat('marbleW'), Mi = rmat('marbleIn'), W = 16.5, x0 = cx - W / 2, x1 = cx + W / 2;
  const open = bays(W, 3, 3.6, 6.2, 0);
  archWall(k, Mb, W, Y1 - Y0, 1.4, cx, Y0, 28.5, 0, open, null, 0, D);
  for (const px of [-W / 2 + .475, -2.75, 2.75, W / 2 - .475]) block(k, cx + px, 27.8, Math.abs(px) > 5 ? .95 : 1.9, 1.4, Y0, Y1);
  k.add(Mi, new THREE.BoxGeometry(W, .3, 4.5), cx, Y1 - .15, 26.25); // the loggia's ceiling
  for (const o of open) win(k, D, 2.2, 4.6, cx + o.x, Y0, 24, 0, 'door');
  mould(k, Mb, PROF.course(1.2), [x1, 28.5], [x0, 28.5], Y1 - .25);
  k.add(Mb, new THREE.BoxGeometry(W, .5, 4.5), cx, Y1 + .25, 26.25); // the gallery's floor
  k.add(Mb, new THREE.BoxGeometry(W, Y2 - Y1, 1.5), cx, (Y1 + Y2) / 2, 24.75); // its back wall, windows in it
  for (const o of open) win(k, D, 2.2, 4.4, cx + o.x, Y1 + 1.3, 25.5, 0);
  for (const px of [-W / 2 + .5, -2.75, 2.75, W / 2 - .5]) for (const g of [-.42, .42]) column(k, Mw, cx + px + g, 27.7, Y1 + .5, 5.9, .3, 'ionic', D);
  if (D) for (const [a, b] of [[-W / 2 + 1.1, -3.35], [-2.15, 2.15], [3.35, W / 2 - 1.1]]) balustrade(k, Mb, [cx + a, 28.1], [cx + b, 28.1], Y1 + .5, .85, D, 3);
  entab(k, Mb, W, cx, 27.1, Y1 + 6.4, .8, .9);
  k.add(Mb, new THREE.BoxGeometry(W, .4, 4.5), cx, Y2 - .2, 26.25);
  balustrade(k, Mb, [x0, 28.2], [x1, 28.2], Y2 + .2, .9, D, 5.5);
}

// the north front: the porch (a great arch between paired Corinthian columns, the sculpture group above) and its two wings
function north(k, D) {
  const Mb = rmat('marble'), Mw = rmat('marbleW');
  for (const s of [-1, 1]) k.box(Mb, 10.5, 19, 9, s * 9.75, Y0, 28.5); // the porch's two masses either side of the arch
  archWall(k, Mb, 30, 19, 2, 0, Y0, 35, 0, [{ x: 0, w: 9, h: 13, y: 0 }], null, 0, D);
  for (const s of [-1, 1]) block(k, s * 9.75, 34, 10.5, 2, Y0, Y0 + 19);
  k.add(Mb, new THREE.BoxGeometry(9, 21 - 15, 9), 0, 18, 28.5); // above the arch's soffit
  win(k, D, 4.4, 8.4, 0, Y0, 24, 0, 'door'); win(k, D, 3, 2.6, 0, Y0 + 9.4, 24, 0); // the great door and the window over it
  mould(k, Mb, PROF.course(1), [4.5, 33], [-4.5, 33], Y0 + 8.6); // the arch's impost, round inside it
  for (const s of [-1, 1]) for (const px of [6, 7.3, 12.4, 13.7]) { column(k, Mw, s * px, 35.9, Y0, 13.3, .5, 'corinthian', D); post(k, s * px, 35.9, .7, Y0, Y0 + 13.3); }
  for (const s of [-1, 1]) { win(k, D, 2.1, 4.6, s * 9.85, Y0 + 2.2, 35, 0, 'niche'); figure(k, Mw, s * 9.85, Y0 + 2.4, 34.75, 2.7, 0, D); win(k, D, 2, 3.2, s * 9.85, Y0 + 9.2, 35, 0); }
  entab(k, Mb, 31, 0, 35.3, Y0 + 13.3, 1.3, 1.5);
  k.add(Mw, new THREE.BoxGeometry(17, 2.2, .3), 0, Y0 + 17.4, 35.1); // the attic's panel
  mould(k, Mb, PROF.cornice(1), [15, 35], [-15, 35], 20.4, .6);
  for (const s of [-1, 1]) mould(k, Mb, PROF.cornice(1), s > 0 ? [15, 24] : [-15, 35], s > 0 ? [15, 35] : [-15, 24], 20.4, .6);
  // the sculpture group: Motherhood, with Prudence and Learning either side
  k.box(Mb, 9, 1.2, 3.4, 0, 21, 32.4); figure(k, Mw, 0, 22.2, 32.6, 3.4, 0, D); for (const s of [-1, 1]) { figure(k, Mw, s * 2.6, 22.2, 32.4, 2.6, -s * .3, D); figure(k, Mw, s * 1.1, 22.2, 33.4, 1.3, 0, D); }
  for (const s of [-1, 1]) chhatri(k, Mb, s * 11.5, 21, 28.6, 2.3, 2.6, D, 8, Mw, 'raised', Mb);
  for (const s of [-1, 1]) wing(k, D, s * 23.25);
}
// the south front: a deep porch behind eight Ionic columns, and its wings
function south(k, D) {
  const Mb = rmat('marble'), Mw = rmat('marbleW');
  k.box(Mb, 30, Y2 - Y0, 9, 0, Y0, 28.5);
  for (const px of [-8, 0, 8]) win(k, D, px ? 2.2 : 3.2, px ? 5 : 7, px, Y0 + (px ? 2.4 : 0), 33, 0, px ? 'win' : 'door');
  for (let i = 0; i < 8; i++) { const x = -13 + i * 26 / 7; column(k, Mw, x, 34.7, Y0, 12.6, .58, 'ionic', D); post(k, x, 34.7, .75, Y0, Y0 + 12.6); }
  entab(k, Mb, 30.5, 0, 33.7, Y0 + 12.6, 1.2, 2.4);
  k.box(Mb, 26, 2.4, 2, 0, Y2, 33.4); mould(k, Mb, PROF.cornice(.8), [13, 34.4], [-13, 34.4], Y2 + 2.1, .4);
  for (const s of [-1, 1]) chhatri(k, Mb, s * 11.5, Y2, 28.6, 2.3, 2.6, D, 8, Mw, 'raised', Mb);
  for (const s of [-1, 1]) wing(k, D, s * 23.25);
}
// a flank (east or west): pilasters, two tiers of tall arched windows; built facing +z with the core's face at z 41
function flank(k, D) {
  const Mb = rmat('marble'), Mw = rmat('marbleW');
  for (let i = 0; i <= 5; i++) k.add(Mw, new THREE.BoxGeometry(.9, Y2 - Y0 - .6, .36), -16.5 + i * 6.6, (Y0 + Y2 - .6) / 2, 41.18);
  for (let i = 0; i < 5; i++) { const x = -13.2 + i * 6.6; win(k, D, 2.2, 5.2, x, Y0 + 1.3, 41, 0); win(k, D, 2.2, 4.6, x, Y1 + 1.1, 41, 0); }
  balustrade(k, Mb, [-16.5, 40.75], [16.5, 40.75], Y2, .9, D, 6.6);
}
// a corner tower with its domed kiosk; sx, sz: which corner
function tower(k, D, sx, sz) {
  const Mb = rmat('marble'), Mw = rmat('marbleW'), x = sx * 38, z = sz * 23, top = 26;
  k.box(Mb, 13, top - Y0, 13, x, Y0, z);
  for (const u of [-1, 1]) for (const v of [-1, 1]) k.add(Mw, new THREE.BoxGeometry(1.4, top - Y0 - 1, 1.4), x + u * 6.1, (Y0 + top - 1) / 2, z + v * 6.1);
  ring(k, Mb, PROF.base(1), 13, 13, x, z, Y0); ring(k, Mb, PROF.course(1.2), 13, 13, x, z, Y1 - .25); ring(k, Mb, PROF.course(1.2), 13, 13, x, z, Y2 - .4); ring(k, Mb, PROF.cornice(1.1), 13.6, 13.6, x, z, top - .68);
  for (const [ry, fx, fz] of [[sx > 0 ? PI / 2 : -PI / 2, x + sx * 6.5, z], [sz > 0 ? 0 : PI, x, z + sz * 6.5]]) {
    win(k, D, 2.4, 5.2, fx, Y0 + 1.4, fz, ry); win(k, D, 2.6, 5.4, fx, Y1 + .9, fz, ry);
  }
  for (const [ry, fx, fz] of [[PI / 2, x + 6.5, z], [-PI / 2, x - 6.5, z], [0, x, z + 6.5], [PI, x, z - 6.5]]) for (const o of [-2.2, 0, 2.2]) {
    const ax = Math.cos(ry), az = -Math.sin(ry); win(k, D, 1.2, 3.4, fx + ax * o, Y2 + 1.3, fz + az * o, ry); }
  balRing(k, Mb, 13.4, 13.4, x, z, top, .8, 0);
  chhatri(k, Mb, x, top, z, 4.2, 3.6, D, 8, Mw, 'raised', Mb);
}

function hall(k, D) {
  const Mb = rmat('marble'), Mw = rmat('marbleW'), Ms = rmat('marble');
  // the plinth on its two steps, the grand staircase north and a smaller one south, the balustrade round its edge
  k.box(Ms, 103, .34, 73, 0, 0, 0); k.box(Ms, 100.6, .68, 70.6, 0, 0, 0); k.box(Mb, 98, Y0, 68, 0, 0, 0);
  ring(k, Mb, PROF.base(1), 98, 68, 0, 0, .68); ring(k, Mb, PROF.course(1.1), 98, 68, 0, 0, Y0 - .22);
  for (let i = 0; i < 6; i++) { const z1 = 42.5 - i * 1.4; k.box(Ms, 28, (i + 1) * .34, z1 - 34, 0, 0, (34 + z1) / 2); }
  for (let i = 0; i < 5; i++) { const z1 = 40.5 - i * 1.3; k.box(Ms, 20, (i + 1) * .4, z1 - 34, 0, 0, -(34 + z1) / 2); }
  for (const s of [-1, 1]) {
    k.box(Mb, 2.2, 2.6, 9, s * 15.1, 0, 38.5); k.box(Mb, 2.5, .3, 9.3, s * 15.1, 2.6, 38.5); ring(k, Mb, PROF.base(.7), 2.2, 9, s * 15.1, 38.5, 0); ring(k, Mb, PROF.course(.9), 2.2, 9, s * 15.1, 38.5, 2.3);
    if (D) for (const z of [35.8, 38.5, 41.2]) k.add(rmat('marbleIn'), new THREE.BoxGeometry(.04, 1.2, 2), s * 16.22, 1.3, z); // sunk panels on the cheek walls' outer faces k.cyl(Mb, .5, .7, .4, s * 15.1, 2.9, 42.4, 10); k.add(M.bronze, new THREE.SphereGeometry(.45, 10, 8), s * 15.1, 3.3, 42.4);
    k.box(Mb, 1.8, 2.4, 7, s * 11, 0, -37.5); k.box(Mb, 2.1, .3, 7.3, s * 11, 2.4, -37.5);
  }
  for (const [a, b] of [[[-48.7, 33.7], [-16.2, 33.7]], [[16.2, 33.7], [48.7, 33.7]], [[-48.7, -33.7], [-11.9, -33.7]], [[11.9, -33.7], [48.7, -33.7]], [[-48.7, -33.7], [-48.7, 33.7]], [[48.7, -33.7], [48.7, 33.7]]]) {
    balustrade(k, Mb, a, b, Y0, .95, D, 5.5); const dx = b[0] - a[0], dz = b[1] - a[1]; block(k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(dx, dz), .45, Math.atan2(-dz, dx), Y0, Y0 + .95);
  }
  // the hall's core, its cornice and string course all round
  k.box(Mb, 82, Y2 - Y0, 48, 0, Y0, 0);
  ring(k, Mb, PROF.base(1), 82, 48, 0, 0, Y0); ring(k, Mb, PROF.course(1.2), 82, 48, 0, 0, Y1 - .25); ring(k, Mb, PROF.cornice(1.1), 82, 48, 0, 0, Y2 - .68);
  xform(k, 0, s => north(s, D)); xform(k, PI, s => south(s, D)); xform(k, PI / 2, s => flank(s, D)); xform(k, -PI / 2, s => flank(s, D));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(k, D, sx, sz);
  // the square base of the dome, its windows, a domed kiosk at each corner
  const B = 34, yb = 27;
  k.add(Mb, new THREE.BoxGeometry(B, yb - Y2, B), 0, (Y2 + yb) / 2, 0);
  for (const ry of [0, PI / 2, PI, -PI / 2]) xform(k, ry, s => { for (const x of [-9, 0, 9]) win(s, D, 3, 5.8, x, Y2 + 1.5, B / 2, 0); for (const x of [-13.5, -4.5, 4.5, 13.5]) s.add(Mw, new THREE.BoxGeometry(1.1, yb - Y2 - .8, .3), x, (Y2 + yb - .8) / 2, B / 2 + .15); });
  ring(k, Mb, PROF.course(.9), B, B, 0, 0, Y2); ring(k, Mb, PROF.cornice(1.1), B, B, 0, 0, yb - .68);
  balRing(k, Mb, B + .4, B + .4, 0, 0, yb, .85, D);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) chhatri(k, Mb, sx * 14.5, yb, sz * 14.5, 2.4, 2.8, D, 8, Mw, 'raised', Mb);
  // the drum: a ring of Corinthian columns before arched windows, an entablature round them
  const seg = D ? 48 : 20, ringL = (r, prof, y, mat = Mb) => k.add(mat, new THREE.LatheGeometry(prof.map(([u, v]) => new THREE.Vector2(r + u, v)), seg), 0, y, 0);
  k.add(Mb, new THREE.CylinderGeometry(14.6, 14.8, .6, seg), 0, yb + .3, 0);
  k.add(Mb, new THREE.CylinderGeometry(13.2, 13.3, 8.4, seg, 1, true), 0, yb + .6 + 4.2, 0);
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, b = a + PI / 16;
    column(k, Mw, Math.cos(a) * 14.3, Math.sin(a) * 14.3, yb + .6, 8, .4, 'corinthian', D);
    win(k, D, 2.1, 4.8, Math.cos(b) * 13.28, yb + 2, Math.sin(b) * 13.28, Math.atan2(Math.cos(b), Math.sin(b))); }
  k.add(Mb, new THREE.CylinderGeometry(15, 15, 1.1, seg), 0, yb + 9.15, 0); ringL(15, PROF.cornice(.9), yb + 9.7);
  // the dome, ribbed, on its base ring; the lantern of eight columns; the Angel turning on her globe
  const yd = 37.1, rd = 13.5, hd = 15.1;
  k.add(Mb, new THREE.CylinderGeometry(13.9, 14.1, .55, seg), 0, yd - .27, 0);
  domeL(k, Mw, rd, hd, 0, yd, 0, 'raised', D, 16, Mb);
  k.add(Mb, new THREE.CylinderGeometry(3.1, 3.3, .6, 16), 0, 51.9, 0); k.add(rmat('glassD'), new THREE.CylinderGeometry(2.1, 2.1, 3.2, 12), 0, 53.8, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; column(k, Mw, Math.cos(a) * 2.7, Math.sin(a) * 2.7, 52.2, 3.2, .17, 'ionic', D); }
  k.add(Mb, new THREE.CylinderGeometry(3.15, 3.1, .45, 16), 0, 55.6, 0); domeL(k, Mw, 2.6, 2.2, 0, 55.8, 0, 'raised', D);
  angel(k, 0, 57.9, 0);
}

// the hall, built into the site's kit (near and far versions)
export function victoriaHall(k) { lod(k, (kk, D) => hall(kk, D), 420); }
