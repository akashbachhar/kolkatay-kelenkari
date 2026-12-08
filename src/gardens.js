import * as THREE from 'three';
import { M, T, TINT, PI, rng, surface, canvas, isLite } from './kit.js';
import { TILE } from './assets.js';

// The gardens of the Victoria Memorial and the Race Course: striped lawns, red laterite (morrum) paths, flower beds in clipped
// hedges, lily ponds, Victorian lamp posts, benches, the statues, and the flowering trees and couples that fill them.
// Everything here draws from its own seeds, never the city's R(), so the rest of the map does not move.
export const ftrees = []; // flowering trees [x, z, scale, species] (planted with the city's, world.js)
export const seats = [];  // where a couple sits: { x, z, ry, y, one } in world space, facing ry (one: someone on their own)
export const walks = [];  // loops couples stroll round: { pts: [[x, z], …] closed, n }

let G = null;
const ct = (n, f) => { const [c, g] = canvas(n, n); f(g, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
// blobs drawn wrapped round the tile's edges, so a repeating texture shows no seams
const blob = (g, n, x, y, r, draw) => { for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { const X = x + ox, Y = y + oy; if (X > -r && X < n + r && Y > -r && Y < n + r) draw(X, Y); } };
export function gardenMats() {
  if (G) return G;
  const S = T.S, lite = isLite(), q = rng(5150), N = lite ? 128 : 256, u = (a, b) => a + q() * (b - a);
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .9, ...o });
  // walked on, never in the way (kit.js note()); pulled forward in depth, or from afar the Maidan's own ground (a decal) shows through them
  const flat = (m, off = 0) => { m.userData.flat = true; if (off) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -off; } return m; };
  const deco = (m, order) => { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -6; m.userData.order = order; m.side = THREE.DoubleSide; return m; }; // flat on the Maidan's own ground
  const laid = (map, tile, o = {}) => surface({ map }, tile, { tri: true, vary: 'tone', ...o });
  // flowers: a bed of foliage thick with blooms, each with a darker heart
  const bloom = cols => ct(N, (g, n) => {
    g.fillStyle = '#2a461c'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < n * 2.4; i++) { const c = ['#3d6a2a', '#2f5a22', '#4f7d34', '#24401a', '#5a8a3a'][(q() * 5) | 0], rx = n / 64 * u(1, 2.2), ry = rx * u(.35, .6), a = q() * 3; blob(g, n, q() * n, q() * n, rx, (x, y) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); }); }
    for (let i = 0; i < n * 1.1; i++) { const r = n / 128 * u(2.4, 4.6), c = cols[(q() * cols.length) | 0]; blob(g, n, q() * n, q() * n, r, (x, y) => {
      g.fillStyle = 'rgba(20,30,10,.35)'; g.beginPath(); g.arc(x + r * .25, y + r * .3, r, 0, 7); g.fill();
      g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .45, 0, 7); g.fill();
      g.fillStyle = 'rgba(60,30,0,.45)'; g.beginPath(); g.arc(x, y, r * .28, 0, 7); g.fill(); }); }
  });
  const leaves = (base, cols, k = 3) => ct(N, (g, n) => { g.fillStyle = base; g.fillRect(0, 0, n, n); for (let i = 0; i < n * n / 40 * k; i++) { const c = cols[(q() * cols.length) | 0], r = n / 128 * u(1, 2.6); blob(g, n, q() * n, q() * n, r, (x, y) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * .6, q() * 3, 0, 7); g.fill(); }); } });
  const beds = [['#f28a1a', '#f6a821', '#e8761a'], ['#d8202a', '#c4161f', '#e83a3a'], ['#e0559a', '#c23a86', '#f7f2f4', '#e880b8'], ['#f7f4ee', '#8a4fc4', '#f2d23a'], ['#f6c51e', '#f2a81a', '#fbe04a']];
  G = {
    lawn: flat(S ? surface(S.grass, TILE.grass, { tri: true, color: TINT.grass, stripe: 5 }) : M.grass.clone(), 8),
    infield: deco(S ? surface(S.grass, TILE.grass, { tri: true, color: '#a4d066', stripe: 6 }) : std('#5f8a36'), 38),
    turf: deco(S ? surface(S.grass, TILE.grass, { tri: true, color: '#b6dc72', stripe: 3 }) : std('#6f9a3e'), 40),
    morrum: flat(S ? surface(S.ground, TILE.ground, { tri: true, color: '#ffdcc2', vary: 'tone' }) : std('#d49a78'), 8), // the red laterite of Kolkata's garden paths
    path: null,
    hedge: laid(leaves('#24401a', ['#2f5a22', '#3d6a2a', '#1d3614', '#4a7a30', '#365f26']), 1.4),
    flowers: beds.map(c => laid(bloom(c), 1.1, { vary: true })),
    lily: std('#3c7a34', { side: THREE.DoubleSide, roughness: .5, polygonOffset: true, polygonOffsetFactor: -16, polygonOffsetUnits: -16 }), lotus: std('#f6a8c8', { roughness: .6, polygonOffset: true, polygonOffsetFactor: -16, polygonOffsetUnits: -16 }), // (on the pond, which is drawn forward too)
    seat: std('#2f5d3a', { roughness: .7 }), soil: std('#4a3424'),
  };
  for (const m of [...G.flowers, G.lily, G.lotus]) m.userData.noShadow = true; // low and small: their shadows are not worth drawing
  G.path = deco(S ? surface(S.ground, TILE.ground, { tri: true, color: '#ffdcc2', vary: 'tone' }) : std('#d49a78'), 39); // the same laterite, laid on the Maidan's ground
  return G;
}

const ROT = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
// a flower bed in a clipped box hedge, the flowers heaped in mounds
function bed(k, q, x, z, w, d, fm, a = 0) {
  const G = gardenMats(), lite = isLite(), at = (lx, lz) => { const [u, v] = ROT(lx, lz, a); return [x + u, z + v]; };
  k.box(fm, w - .5, .34, d - .5, x, 0, z, a);
  for (const s of [-1, 1]) { let p = at(0, s * (d / 2 - .16)); k.box(G.hedge, w, .5, .32, p[0], 0, p[1], a); p = at(s * (w / 2 - .16), 0); k.box(G.hedge, .32, .5, d - .64, p[0], 0, p[1], a); }
  const n = Math.min(lite ? 14 : 44, Math.round((w - 1) * (d - 1) * (lite ? .35 : 1.1)));
  for (let i = 0; i < n; i++) { const p = at((q() - .5) * (w - 1), (q() - .5) * (d - 1)), r = .16 + q() * .14; k.add(fm, new THREE.IcosahedronGeometry(r, 0).scale(1, .7, 1), p[0], .3 + r * .3, p[1], q() * 3); }
}
// a garden bench: cast-iron ends, wooden slats; faces local +z turned by a. Someone sits on it (seats) unless empty
function bench(k, c, ry, x, z, a, who = 2) {
  const at = (lx, lz) => { const [u, v] = ROT(lx, lz, a); return [x + u, z + v]; };
  for (const s of [-.8, .8]) { let p = at(s, 0); k.box(M.iron, .06, .42, .52, p[0], 0, p[1], a); p = at(s, -.27); k.box(M.iron, .06, .5, .05, p[0], .42, p[1], a); p = at(s, .02); k.box(M.iron, .07, .05, .62, p[0], .6, p[1], a); }
  for (const lz of [-.17, 0, .17]) { const p = at(0, lz); k.box(M.wood, 1.84, .04, .13, p[0], .42, p[1], a); }
  for (const y of [.58, .76]) { const p = at(0, -.28); k.box(M.wood, 1.84, .11, .035, p[0], y, p[1], a); }
  if (who) { const p = c.W(...at(0, .02)); seats.push({ x: p[0], z: p[1], ry: ry + a, y: 0, one: who === 1 }); }
}
// a Victorian cast-iron lamp post with a glass lantern
function lamp(k, x, z) {
  k.cyl(M.iron, .17, .22, .55, x, 0, z, 8); k.cyl(M.iron, .065, .09, 3.25, x, .55, z, 8); k.cyl(M.iron, .11, .11, .1, x, 1.4, z, 8); k.cyl(M.iron, .15, .07, .2, x, 3.8, z, 8);
  k.box(M.lamp, .2, .36, .2, x, 4, z); for (const [u, v] of [[-.12, -.12], [.12, -.12], [-.12, .12], [.12, .12]]) k.box(M.iron, .03, .4, .03, x + u, 3.98, z + v);
  k.pyr(M.iron, .42, .24, x, 4.36, z); k.cone(M.iron, .035, .22, x, 4.6, z, 6);
}
// a balustrade: plinth, balusters, handrail, piers every six metres
function balu(k, W, x1, z1, x2, z2, y, h = .95) {
  const L = Math.hypot(x2 - x1, z2 - z1), a = Math.atan2(-(z2 - z1), x2 - x1), mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
  k.box(W, L, .14, .4, mx, y, mz, a); k.box(W, L + .1, .12, .44, mx, y + h - .12, mz, a);
  k.wins(W, x1, z1, x2, z2, Math.round(L / (isLite() ? .75 : .42)), .13, h - .26, y + .14, .13);
  const n = Math.max(1, Math.round(L / 6)); for (let i = 0; i <= n; i++) k.box(W, .38, h + .06, .38, x1 + (x2 - x1) * i / n, y, z1 + (z2 - z1) * i / n);
}
const wing = (k, mat, x, y, z, side, ry) => { // a feathered wing, a flat blade swept up and back
  const P = [[0, 0], [.5, -.35], [1.1, -.3], [1.6, .1], [2.1, .9], [2.4, 2], [2.3, 2.9], [1.8, 2.1], [1.3, 1.5], [.7, .9], [.1, .55]], s = new THREE.Shape();
  P.forEach(([u, v], i) => i ? s.lineTo(u * side, v) : s.moveTo(u * side, v));
  k.add(mat, new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: false }).translate(0, 0, -.035), x, y, z, ry * side, -.15);
};
// the bronze Angel of Victory on the dome, on her globe, trumpet raised, a wreath in the other hand (faces local +z)
export function angel(k, x, y, z) {
  const B = M.bronze; k.cyl(B, .3, .55, .9, x, y, z, 10); k.add(B, new THREE.SphereGeometry(.7, 14, 10), x, y + 1.5, z);
  k.add(B, new THREE.CylinderGeometry(.26, .6, 2.2, 12), x, y + 3.25, z); k.add(B, new THREE.CylinderGeometry(.3, .26, .9, 10), x, y + 4.8, z);
  k.add(B, new THREE.SphereGeometry(.34, 10, 8).scale(1.3, .7, 1), x, y + 5.25, z); k.add(B, new THREE.SphereGeometry(.22, 12, 10), x, y + 5.62, z + .02);
  k.beam(B, [x + .32, y + 5.2, z], [x + .5, y + 6.2, z + .55], .13); k.add(B, new THREE.ConeGeometry(.12, 1.2, 8).rotateX(PI / 2 + .9), x + .62, y + 6.6, z + .95); // the trumpet
  k.beam(B, [x - .32, y + 5.2, z], [x - .62, y + 4.5, z + .35], .13); k.add(B, new THREE.TorusGeometry(.28, .05, 5, 14), x - .7, y + 4.25, z + .45, 0, .3);
  wing(k, B, x + .12, y + 4.9, z - .22, 1, .55); wing(k, B, x - .12, y + 4.9, z - .22, -1, .55);
}
// Queen Victoria on her throne, bronze on a tall marble pedestal (faces local +z)
export function queen(k, W, x, z) {
  const B = M.bronze;
  k.box(W, 8.4, .35, 8.4, x, 0, z); k.box(W, 7.6, .35, 7.6, x, .35, z); k.box(W, 6.4, .5, 6.4, x, .7, z);
  k.box(W, 5.4, 3.5, 5.4, x, 1.2, z); k.box(W, 6, .45, 6, x, 4.7, z); k.box(W, 5.5, .35, 5.5, x, 5.15, z);
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(W, .6, 3.5, .6, x + s * 2.6, 1.2, z + t * 2.6);
  k.box(B, 2.6, 1.5, .08, x, 2.3, z + 2.72); k.box(B, .08, 1.5, 2.6, x + 2.72, 2.3, z); k.box(B, .08, 1.5, 2.6, x - 2.72, 2.3, z); // the reliefs
  const y = 5.5;
  k.box(B, 2.3, .85, 1.7, x, y, z - .35); k.box(B, 2.3, 2.5, .28, x, y + .85, z - 1.1); k.dome(B, .42, x, y + 3.35, z - 1.1, 1.3, 10); // the throne: seat, tall back with a crest
  for (const s of [-1, 1]) { k.box(B, .22, .5, 1.5, x + s * 1.1, y + .85, z - .35); k.add(B, new THREE.SphereGeometry(.15, 8, 6), x + s * 1.1, y + 1.42, z + .4); }
  k.box(B, 1.45, .38, 1.35, x, y + .85, z + .2); k.box(B, 1.6, 1.23, .62, x, y, z + .78); k.box(B, 1.5, .12, .3, x, y, z + 1.2); // her lap, the gown falling over her knees to her feet
  k.add(B, new THREE.CylinderGeometry(.36, .5, 1.05, 12), x, y + 1.75, z - .4); k.add(B, new THREE.SphereGeometry(.5, 12, 8).scale(1.3, .5, .85), x, y + 2.25, z - .4); // bodice, the mantle round her shoulders
  k.cyl(B, .12, .14, .2, x, y + 2.35, z - .38, 8); k.add(B, new THREE.SphereGeometry(.27, 12, 10).scale(.92, 1.08, 1), x, y + 2.75, z - .34); k.add(B, new THREE.SphereGeometry(.3, 10, 8, 0, PI * 2, 0, PI * .6).scale(1, 1, 1.1), x, y + 2.74, z - .42); // neck, face, veil
  k.cyl(B, .16, .13, .2, x, y + 2.98, z - .36, 10); for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.add(B, new THREE.SphereGeometry(.035, 5, 4), x + Math.cos(a) * .15, y + 3.2, z - .36 + Math.sin(a) * .15); } // the little crown
  for (const s of [-1, 1]) { k.beam(B, [x + s * .55, y + 2.2, z - .4], [x + s * .62, y + 1.6, z - .02], .17); k.beam(B, [x + s * .62, y + 1.6, z - .02], [x + s * .4, y + 1.34, z + .55], .14); }
  k.beam(B, [x + .42, y + 1.1, z + .62], [x + .42, y + 3.3, z + .62], .06); k.add(B, new THREE.SphereGeometry(.08, 6, 4), x + .42, y + 3.35, z + .62); // the sceptre in her right hand
  k.add(B, new THREE.SphereGeometry(.15, 10, 8), x - .4, y + 1.55, z + .6); k.beam(B, [x - .4, y + 1.7, z + .6], [x - .4, y + 1.86, z + .6], .04); // the orb in her left
}
// a bronze lion couchant on a gate pier (faces f: +1 local +z, -1 local -z)
export function lion(k, x, y, z, f) {
  const B = M.bronze;
  k.add(B, new THREE.CapsuleGeometry(.36, .95, 4, 10).rotateX(PI / 2), x, y + .42, z - f * .12); k.add(B, new THREE.SphereGeometry(.44, 10, 8).scale(1, .9, 1.1), x, y + .5, z - f * .6);
  for (const s of [-1, 1]) k.box(B, .17, .16, .72, x + s * .2, y, z + f * .5);
  k.add(B, new THREE.SphereGeometry(.42, 10, 8).scale(1.05, 1.1, .85), x, y + .78, z + f * .42); k.add(B, new THREE.SphereGeometry(.26, 10, 8), x, y + .78, z + f * .7); k.box(B, .22, .16, .2, x, y + .64, z + f * .9);
  k.beam(B, [x + .25, y + .35, z - f * .95], [x + .5, y + .06, z - f * .5], .07);
}

// ───────── the Victoria Memorial's grounds (site frame: the hall at the origin, the north gate at z = 128)
// the old hall's terrace, dome ribs and lantern columns (the hall is rebuilt in real/victoria.js; landmarks.js keeps these as a ghost)
export function victoriaTerrace(k) {
  const W = M.marble, lite = isLite();
  // the terrace round the hall: two broad steps, a balustrade on its edge, a grand staircase to the north door, cornices
  k.box(W, 103, .34, 73, 0, 0, 0); k.box(W, 100.6, .68, 70.6, 0, 0, 0);
  for (let i = 0; i < 6; i++) { const z1 = 42.5 - i * 1.4; k.box(W, 28, (i + 1) * .34, z1 - 34, 0, 0, (34 + z1) / 2); }
  for (const s of [-1, 1]) { k.box(W, 2.2, 2.6, 9, s * 15.1, 0, 38.5); k.box(W, 2.5, .3, 9.3, s * 15.1, 2.6, 38.5); k.add(M.bronze, new THREE.SphereGeometry(.45, 10, 8), s * 15.1, 3.3, 42.4); k.cyl(W, .5, .7, .4, s * 15.1, 2.9, 42.4, 10); }
  const y2 = 2.002;
  balu(k, W, -49, 34, -16.2, 34, y2); balu(k, W, 16.2, 34, 49, 34, y2); balu(k, W, -49, -34, -16, -34, y2); balu(k, W, 16, -34, 49, -34, y2);
  for (const s of [-1, 1]) balu(k, W, s * 49, -34, s * 49, 34, y2);
  for (const s of [-1, 1]) { balu(k, W, -44, s * 29, 44, s * 29, 18.2, .9); balu(k, W, s * 44, -29, s * 44, 29, 18.2, .9); }
  k.box(W, 86.8, .5, 56.8, 0, 2.6, 0); k.box(W, 86.6, .45, 56.6, 0, 9.6, 0); k.box(W, 37, .6, 37, 0, 24, 0);
  // ribs on the great dome, columns round its lantern
  for (let i = 0; i < 16; i++) k.add(W, new THREE.TorusGeometry(13.62, .2, 4, lite ? 8 : 14, PI / 2).scale(1, 1.12, 1), 0, 36.9, 0, i * PI / 8);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; k.cyl(W, .16, .18, 3.4, Math.cos(a) * 2.75, 51.8, Math.sin(a) * 2.75, 6); }
}
export function victoriaGrounds(k, c, ry) {
  const G = gardenMats(), W = M.marble, q = rng(1901), lite = isLite(), F = G.flowers, fl = i => F[i % F.length];
  // the lawns' flower beds: down both sides of the long walk, before the hall, along the cross walk, in the south garden
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) bed(k, q, s * 10.5, 60 + i * 13, 4, 9, fl(i + (s > 0 ? 2 : 0)));
    bed(k, q, s * 33, 40.6, 24, 3, fl(s > 0 ? 0 : 1)); bed(k, q, s * 28, 58.6, 14, 2.8, fl(3)); bed(k, q, s * 70, 58.6, 40, 2.8, fl(s > 0 ? 4 : 2));
    for (const z of [-60, -82]) bed(k, q, s * 22, z, 12, 7, fl(z === -60 ? 1 : 0));
    // clipped hedges inside the railings, gaps for the cross walk
    k.box(G.hedge, 1, 1.1, 150, s * 103.5, 0, -32); k.box(G.hedge, 1, 1.1, 66, s * 103.5, 0, 92);
  }
  // the ponds: a marble coping to sit on, lily pads and lotus
  for (const s of [-1, 1]) {
    const x = s * 70; k.box(W, 57.4, .5, .7, x, 0, 122.35); k.box(W, 57.4, .5, .7, x, 0, 61.65); k.box(W, .7, .5, 61.4, x + 28.35, 0, 92); k.box(W, .7, .5, 61.4, x - 28.35, 0, 92);
    for (let i = 0; i < (lite ? 14 : 34); i++) { const px = x + (q() - .5) * 50, pz = 92 + (q() - .5) * 54, r = .35 + q() * .4; k.add(G.lily, new THREE.CircleGeometry(r, 9, .5, PI * 2 - .5).rotateX(-PI / 2), px, .315, pz, q() * 6);
      if (q() < .3) k.add(G.lotus, new THREE.ConeGeometry(.12, .2, 7, 1, true).rotateX(PI), px + .1, .42, pz); }
  }
  // lamp posts down the long walk and the cross walk
  for (let z = 58; z < 126; z += 17) for (const s of [-1, 1]) lamp(k, s * 6.7, z);
  for (let x = 14; x < 104; x += 20) for (const s of [-1, 1]) { lamp(k, s * x, 45); lamp(k, s * x, 55); }
  // benches: along the long walk between the beds, by the cross walk, round the south garden. Couples sit on most of them
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) bench(k, c, ry, s * 7.7, 66.5 + i * 13, -s * PI / 2, i === 3 && s > 0 ? 1 : 2);
  for (const x of [18, 46, 62, 80]) for (const s of [-1, 1]) bench(k, c, ry, s * x, 56.4, PI, x === 62 && s < 0 ? 0 : 2);
  for (const s of [-1, 1]) for (const z of [-60, -82]) bench(k, c, ry, s * 9, z, s * PI / 2, z === -82 && s > 0 ? 1 : 2);
  // couples on the ponds' coping, looking out over the lawns
  for (const s of [-1, 1]) for (const z of [72, 90, 108]) { const p = c.W(s * 41.4, z); seats.push({ x: p[0], z: p[1], ry: ry - s * PI / 2, y: .05 }); }
  // flowering trees: krishnachura and radhachura down the long walk, jarul and pink cassia by the ponds and round the hall
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) ftrees.push([...c.W(s * 24, 62 + i * 12), 1.05 + q() * .2, (i + (s > 0 ? 1 : 0)) % 2 ? 'gold' : 'flame']);
  for (const z of [70, 85, 100, 115]) for (const s of [-1, 1]) ftrees.push([...c.W(s * 35, z), .9 + q() * .2, z % 30 === 10 ? 'jarul' : 'pink']);
  for (let z = -90; z <= 30; z += 20) for (const s of [-1, 1]) ftrees.push([...c.W(s * 66, z), 1 + q() * .25, ['jarul', 'pink', 'flame', 'gold'][((z + 90) / 20 + (s > 0 ? 2 : 0)) % 4]]);
  // couples strolling: down the long walk and back, along the cross walk, round the hall
  const loop = (pts, n) => walks.push({ pts: pts.map(p => c.W(...p)), n });
  loop([[-5.1, 125], [-5.1, 47.5], [5.1, 47.5], [5.1, 125]], 3); loop([[-98, 48.6], [98, 48.6], [98, 51.4], [-98, 51.4]], 2); loop([[-55, 44], [55, 44], [55, -42], [-55, -42]], 2);
}

// ───────── the Race Course (site frame: the oval at the origin, the grandstand on +x)
export function raceGrounds(k, c, ry, at, A, B) {
  const G = gardenMats(), q = rng(1847), lite = isLite(), N = 144;
  // the infield, mown in stripes
  { const s = new THREE.Shape(); s.absellipse(0, 0, A - 6.7, B - 6.7, 0, PI * 2); k.add(G.infield, new THREE.ShapeGeometry(s, 48).rotateX(-PI / 2), 0, .015, 0); }
  // the walk round the outside of the course, morrum, with lamps, benches and flowering trees; it stops at the stand
  const ok = th => at(th, 20)[0] < 82;
  { const p = [], ix = []; let n = 0; for (let i = 0; i <= N; i++) { const th = i / N * PI * 2; if (!ok(th)) { n = 0; continue; } const a = at(th, 14.6), b = at(th, 17.2); p.push(a[0], .016, a[1], b[0], .016, b[1]); const v = p.length / 3 - 2; if (n++) ix.push(v - 2, v - 1, v, v - 1, v + 1, v); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); k.add(G.path, g); }
  const nrm = th => { const nx = B * Math.cos(th), nz = A * Math.sin(th), l = Math.hypot(nx, nz); return [nx / l, nz / l]; };
  let j = 0;
  for (let i = 0; i < N; i += 6) { const th = i / N * PI * 2; if (!ok(th)) continue; const [nx, nz] = nrm(th);
    if (j % 2 === 0) { const l = at(th, 13.8); lamp(k, l[0], l[1]); }
    else { const b = at(th, 18.3); bench(k, c, ry, b[0], b[1], Math.atan2(-nx, -nz), j % 6 === 5 ? 1 : 2); }
    j++; }
  for (let i = 3; i < N; i += 5) { const th = i / N * PI * 2, t = at(th, 25); if (t[0] > 66) continue; ftrees.push([...c.W(t[0], t[1]), .95 + q() * .25, ['flame', 'jarul', 'gold', 'pink'][(i / 5 | 0) % 4]]); }
  { const out = [], back = []; for (let i = 0; i <= N; i++) { const th = i / N * PI * 2; if (!ok(th)) continue; out.push(c.W(...at(th, 15.4))); back.unshift(c.W(...at(th, 16.5))); }
    // the walk is one arc round the far side: out along it and back
    const s0 = out.findIndex((_, i) => i && Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]) > 20); // where the arc wraps past th = 0
    const arc = s0 > 0 ? [...out.slice(s0), ...out.slice(0, s0)] : out, arcB = s0 > 0 ? [...back.slice(back.length - s0), ...back.slice(0, back.length - s0)] : back;
    walks.push({ pts: [...arc, ...arcB], n: 3 }); }
  // flower beds before the grandstand
  for (let i = 0; i < 6; i++) bed(k, q, 94.2, -30 + i * 12, 1.7, 10, G.flowers[i % 5], PI / 2);
  // the grandstand dressed as the old members' stand: green seats on the terraces, a pitched roof with a fretwork valance,
  // cast-iron brackets, a clock pavilion with a flag, arched windows on the back wall, a railing along the front
  for (let i = 0; i < 6; i++) { k.box(G.seat, .42, .42, 74, 98.8 + i * 2.2, 1 + i * 1.2, 0); k.box(G.seat, .08, .38, 74, 99.02 + i * 2.2, 1.42 + i * 1.2, 0); }
  k.gable(M.tin, 19.6, 2.3, 80, 104.4, 13.4, 0); for (const s of [-1, 1]) k.gable(M.white, 19.8, 2.35, .25, 104.4, 13.38, s * 40.1);
  k.wins(M.white, 95.05, -39.8, 95.05, 39.8, lite ? 60 : 130, .34, .55, 11.55, .05); k.box(M.white, .12, .14, 80, 95.05, 12.05, 0);
  for (let i = 0; i < 9; i++) { const z = -38 + i * 9.5; for (const s of [-1, 1]) k.beam(M.iron, [96, 11.4, z], [96, 12.9, z + s * 1.6], .1); }
  k.box(M.cream, 7, 5.6, 9, 105, 13.4, 0); k.box(M.white, 7.4, .4, 9.4, 105, 19, 0); k.gable(M.tin, 9.6, 2, 7.6, 105, 19.4, 0, PI / 2); k.clock(2.4, 101.45, 16.4, 0, -PI / 2);
  k.cyl(M.white, .06, .06, 6, 105, 21.3, 0, 6); k.box(M.red, .02, 1, 1.6, 105, 26.2, .8);
  k.wins(M.dark, 113.65, -36, 113.65, 36, 14, 1.4, 3.2, 1.6, .2); k.wins(M.dark, 113.65, -36, 113.65, 36, 14, 1.4, 3, 7, .2); k.box(M.white, .3, .4, 78, 113.7, 5.4, 0);
  k.box(M.iron, .06, .06, 76, 96.6, 1.1, 0); k.wins(M.iron, 96.6, -38, 96.6, 38, 90, .03, 1.05, 0, .03);
}
