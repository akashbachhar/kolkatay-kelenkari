import * as THREE from 'three';
import { M, PI } from '../kit.js';
import { rmat, lod, finial, archShape, archBand, xform, block, post } from './arch.js';

// Dakshineswar, rebuilt (1855, Rani Rashmoni): the Navaratna temple of Bhavatarini Kali and the twelve aat-chala Shiva temples on the
// river terrace. In the site's frame (+x south, +z the river). The Navaratna stands on a high plinth reached by steps on the south;
// its front has a porch of cusped arches; three storeys of cream walls banded in red with arched niches, curved Bengal cornices, and
// nine ribbed ratnas (spires): four on the first terrace, four on the second, the tallest in the middle; each a niched drum, a curved
// eave, the ribbed curving spire, an amalaka, a gilt kalash with a trident.

const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
// ribs round a lathed shape: n of them, cut a fraction f of the radius
function ribbed(g, n, f) { const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 - f * Math.max(0, Math.cos(a * n)) ** 2; p.setX(i, x * k); p.setZ(i, z * k); }
  g.computeVertexNormals(); return g; }

// an arched niche (or a doorway) on a wall face at (x, z) looking along ry: the dark recess, a red arch band round it, a sill
function niche(k, D, w, h, x, y, z, ry, red) {
  const nx = Math.sin(ry), nz = Math.cos(ry);
  k.add(rmat('void'), new THREE.ShapeGeometry(archShape(w, h), D ? 8 : 3), x + nx * .03, y, z + nz * .03, ry);
  if (!D) return;
  k.add(red, new THREE.ExtrudeGeometry(archBand(w, h, Math.max(.12, w * .12)), { depth: .1, bevelEnabled: false, curveSegments: 8 }), x, y, z, ry);
  for (const s of [-1, 1]) k.add(red, new THREE.SphereGeometry(w * .1, 5, 4), x + nx * .06 + Math.cos(ry) * s * w * .3, y + h - w * .22, z + nz * .06 - Math.sin(ry) * s * w * .3); // the cusps
}

function ratna(k, D, x, y, z, r) {
  const C = rmat('plasterY'), Rd = rmat('red'), hb = r * 1.5;
  k.box(C, 2 * r, hb, 2 * r, x, y, z); k.box(Rd, 2 * r + .1, r * .12, 2 * r + .1, x, y, z);
  for (let i = 0; i < 4; i++) { const ry = i * PI / 2; niche(k, D, r * .62, r * 1.05, x + Math.sin(ry) * r, y + r * .2, z + Math.cos(ry) * r, ry, Rd); }
  if (D) for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(C, r * .22, hb, r * .22, x + sx * (r - .02), y, z + sz * (r - .02));
  k.chala(Rd, r * 2.5, r * .42, x, y + hb, z, r * .2); k.chala(C, r * 2.4, r * .42, x, y + hb + .06, z, r * .2);
  // the spire: a curving ribbed cone, bulging a little at its foot
  const sh = r * 2.7, y1 = y + hb + r * .25, pts = [], rad = t => r * .9 * (1 + .14 * Math.sin(t * PI * .9)) * Math.pow(1 - t, .7) + r * .16 * t;
  for (let i = 0; i <= (D ? 12 : 5); i++) { const t = i / (D ? 12 : 5); pts.push([rad(t), sh * t]); }
  const g = lathe(pts, D ? 64 : 12); k.add(C, D ? ribbed(g, 16, .07) : g, x, y1, z);
  for (const t of [0, .38]) k.cyl(Rd, rad(t + .015) * 1.02, rad(t) * 1.02, r * .08, x, y1 + sh * t, z, D ? 24 : 8);
  // the amalaka (a ribbed disc), the kalash, the trident
  const ya = y1 + sh; k.add(Rd, ribbed(new THREE.SphereGeometry(r * .3, D ? 24 : 8, 6).scale(1, .42, 1), 12, D ? .12 : 0), x, ya + r * .08, z);
  finial(k, M.gold, x, ya + r * .18, z, r * .42, D);
  if (D) { const yt = ya + r * .18 + r * .42 * 1.6; k.add(M.gold, new THREE.BoxGeometry(r * .42, .05, .05), x, yt, z); for (const s of [-1, 0, 1]) k.add(M.gold, new THREE.BoxGeometry(.05, r * (s ? .2 : .3), .05), x + s * r * .2, yt + r * (s ? .1 : .15), z); }
}

// a storey: a cream block w square, h tall from y, red bands, corner pilasters, n arched niches a side (the middle one on the front
// a doorway if door)
function storey(k, D, w, h, y, n, nw, nh, door = 0) {
  const C = rmat('plasterY'), Rd = rmat('red');
  k.box(C, w, h, w, 0, y, 0); k.box(Rd, w + .3, .35, w + .3, 0, y, 0); k.box(Rd, w + .3, .35, w + .3, 0, y + h - .35, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(C, .7, h, .7, sx * (w / 2 - .2), y, sz * (w / 2 - .2));
  for (let f = 0; f < 4; f++) { const ry = f * PI / 2, nx = Math.sin(ry), nz = Math.cos(ry), ax = Math.cos(ry), az = -Math.sin(ry);
    for (let i = 0; i < n; i++) { const o = -w / 2 + w * (i + .5) / n, big = door && f === 0 && i === (n - 1) / 2;
      niche(k, D, big ? nw * 1.25 : nw, big ? nh * 1.15 : nh, nx * w / 2 + ax * o, y + (big ? .4 : (h - nh) / 2), nz * w / 2 + az * o, ry, Rd); } }
}

function navaratna(k, D) {
  const C = rmat('plasterY'), Rd = rmat('red'), St = M.stone;
  // the platform, the plinth with a row of small niches, the steps on the front
  k.box(St, 31, .9, 31, 0, 0, 0); k.box(C, 27, 2.6, 27, 0, .9, 0); k.box(Rd, 27.4, .35, 27.4, 0, 3.25, 0); k.box(Rd, 27.4, .35, 27.4, 0, .9, 0);
  if (D) for (let f = 0; f < 4; f++) { const ry = f * PI / 2; for (let i = 0; i < 9; i++) { const o = -13.5 + 27 * (i + .5) / 9; if (f === 0 && Math.abs(o) < 5.5) continue;
    niche(k, D, .9, 1.4, Math.sin(ry) * 13.5 + Math.cos(ry) * o, 1.5, Math.cos(ry) * 13.5 - Math.sin(ry) * o, ry, Rd); } }
  for (let i = 0; i < 8; i++) k.box(St, 10, 3.5 * (8 - i) / 8, .7, 0, 0, 13.85 + i * .7);
  // the ground storey: the sanctum, its porch of cusped arches on the front
  storey(k, D, 15, 8, 3.5, 3, 1.9, 4, 1); block(k, 0, 0, 15, 15, 3.5, 60);
  const pz = 10.6; k.box(C, 15, 2.2, 3.4, 0, 9.3, 9.2); k.box(Rd, 15.3, .35, 3.7, 0, 9.3, 9.2); k.add(rmat('marbleIn'), new THREE.BoxGeometry(14.6, .05, 3.2), 0, 3.52, 9.2);
  for (let i = 0; i < 4; i++) { const x = -6.9 + i * 4.6; k.box(C, .8, 5.8, .8, x, 3.5, pz); k.box(Rd, 1, .3, 1, x, 3.5, pz); post(k, x, pz, .5, 3.5, 9.3); }
  for (let i = 0; i < 3; i++) { const x = -4.6 + i * 4.6, w = 3.8, h = 5.8, s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, PI, 0, true); s.lineTo(w / 2, 0); s.lineTo(w / 2 + .01, 0); s.lineTo(w / 2 + .01, h + .02); s.lineTo(-w / 2 - .01, h + .02); s.lineTo(-w / 2 - .01, 0);
    k.add(C, new THREE.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false, curveSegments: D ? 10 : 4 }), x, 3.5, pz + .2 - .4);
    if (D) for (const a of [.35, .7, 1.05, 1.4]) for (const sg of [-1, 1]) { const aa = PI / 2 + sg * a * .9; k.add(C, new THREE.SphereGeometry(.22, 5, 4), x + Math.cos(aa) * w / 2, 3.5 + h - w / 2 + Math.sin(aa) * w / 2, pz + .1); } }
  k.chala(Rd, 16.2, .8, 0, 11.5, 9.2, .4, 4.4);
  // the first terrace: its curved roof, the four corner ratnas
  k.chala(Rd, 19.2, 1.8, 0, 11.5, 0, 1.1); k.chala(C, 18.5, 1.8, 0, 11.62, 0, 1.1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) ratna(k, D, sx * 6.4, 11.75, sz * 6.4, 1.65);
  // the second storey, its terrace and ratnas; the middle ratna
  storey(k, D, 9.6, 6.6, 11.8, 3, 1.3, 3.2);
  k.chala(Rd, 12.5, 1.3, 0, 18.3, 0, .8); k.chala(C, 12, 1.3, 0, 18.42, 0, .8);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) ratna(k, D, sx * 3.9, 18.6, sz * 3.9, 1.3);
  ratna(k, D, 0, 19.3, 0, 2.7);
}

// an aat-chala Shiva temple facing +z: a plinth with steps, the cell with its arched doorway, two tiers of curved roofs, the trident
function shiva(k, D) {
  const C = rmat('plasterY'), Rd = rmat('red'), St = M.stone;
  k.box(St, 7.6, 1.1, 7.6, 0, 0, 0); for (let i = 0; i < 3; i++) k.box(St, 2.6, 1.1 * (3 - i) / 3, .5, 0, 0, 4.05 + i * .5);
  storey(k, D, 5.4, 4.5, 1.1, 1, 1.5, 3.1, 1); block(k, 0, 0, 5.4, 5.4, 1.1, 12);
  k.chala(Rd, 7.4, 1.9, 0, 5.6, 0, .9); k.chala(C, 7, 1.9, 0, 5.72, 0, .9); k.box(C, 2.9, 1.6, 2.9, 0, 6.5, 0); k.box(Rd, 3.1, .2, 3.1, 0, 6.5, 0);
  if (D) for (let f = 0; f < 4; f++) { const ry = f * PI / 2; niche(k, D, .7, 1, Math.sin(ry) * 1.45, 6.7, Math.cos(ry) * 1.45, ry, Rd); }
  k.chala(Rd, 4.4, 1.7, 0, 8, 0, .6); k.chala(C, 4, 1.7, 0, 8.1, 0, .6);
  k.add(Rd, ribbed(new THREE.SphereGeometry(.42, D ? 16 : 6, 5).scale(1, .45, 1), 8, D ? .12 : 0), 0, 9.75, 0); finial(k, M.gold, 0, 9.85, 0, .55, D);
  if (D) { k.add(M.gold, new THREE.BoxGeometry(.04, .9, .04), 0, 11.1, 0); k.add(M.gold, new THREE.BoxGeometry(.34, .04, .04), 0, 11.3, 0); for (const s of [-1, 1]) k.add(M.gold, new THREE.BoxGeometry(.04, .22, .04), s * .17, 11.4, 0); }
}

function temples(k, D) {
  xform(k, PI / 2, kk => navaratna(kk, D), -12, -80); // its front to the south (+x)
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) xform(k, PI, kk => shiva(kk, D), s * (17.6 + i * 11.2), -13); // facing inland
}

export function dakshineswarTemples(k) { lod(k, (kk, D) => temples(kk, D), 360); }
