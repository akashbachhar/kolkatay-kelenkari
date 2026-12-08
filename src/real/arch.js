import * as THREE from 'three';
import { Kit, M, T, PI, wallPatch, isLite } from '../kit.js';
import { TILE } from '../assets.js';

// Architecture for the rebuilt landmarks (src/real/): mouldings run along walls, columns turned on a lathe with bases and capitals,
// walls with real arched openings, turned balustrades, domes from a profile, Indian chhatris and finials. Every helper takes the
// Kit to add to and works in the landmark's own frame (+z out of its front). D is the level of detail: 1 near, 0 far.

// ── materials: the real CC0 sets (marble, sandstone, roof tiles; plaster's relief for painted steel) when they loaded, plain colours when not
const RM = {};
export function rmat(name) {
  if (RM[name]) return RM[name];
  const S = T.S, m = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...o });
  const mk = {
    marble: () => wallPatch(m('#f4f2ee', { roughness: .42 }), { set: S?.marble, tile: TILE.marble * 2.2, mode: 'detail', k: .45, ns: .5, grime: .28 }), // Makrana marble: white, its veining and relief only, a little weathered
    marbleW: () => wallPatch(m('#fbfaf7', { roughness: .38 }), { set: S?.marble, tile: TILE.marble * 2.2, mode: 'detail', k: .35, ns: .4, grime: .1 }), // its carved, cleaner parts
    marbleIn: () => m('#e9e2d4', { roughness: .6 }), // the shadowed insides of openings
    steel: () => wallPatch(m('#959da0', { roughness: .62, metalness: .2 }), { set: S?.plaster, tile: 3, mode: 'detail', k: .25, ns: .3, grime: .45 }), // steel in silver-grey paint, weathered
    steelD: () => wallPatch(m('#7c8487', { roughness: .66, metalness: .2 }), { set: S?.plaster, tile: 3, mode: 'detail', k: .25, ns: .3, grime: .5 }),
    sandstone: () => wallPatch(m('#efe0c8'), { set: S?.sandstone, tile: TILE.sandstone, mode: 'full', gain: 1.05, grime: .4 }),
    tiles: () => wallPatch(m('#e8b9a0', { side: THREE.DoubleSide }), { set: S?.tiles, tile: TILE.tiles, mode: 'full', grime: .3 }),
    plasterW: () => wallPatch(m('#efe9dc'), { set: S?.plaster, tile: TILE.plaster * 2, mode: 'detail', k: .25, ns: .5, grime: .4 }), // white-painted plaster trim
    red: () => wallPatch(m('#a3412e'), { set: S?.plaster, tile: TILE.plaster * 2, mode: 'detail', k: .3, ns: .5, grime: .5 }), // the Writers' Building's red
    roof: () => wallPatch(m('#8e8a83'), { set: S?.plaster, tile: TILE.plaster * 2, mode: 'detail', k: .5, grime: .8 }), // flat roofs: grey, stained
    brick: () => wallPatch(m('#ffffff'), { set: S?.brick, tile: TILE.brick, mode: 'full', gain: 1.1, grime: .45 }), // exposed red brick
    plasterY: () => wallPatch(m('#e9d6a8'), { set: S?.plaster, tile: TILE.plaster, mode: 'detail', k: .6, grime: .55 }), // cream-yellow wash
    slate: () => wallPatch(m('#3e4145', { roughness: .78 }), { set: S?.plaster, tile: TILE.plaster * 2, mode: 'detail', k: .35, grime: .35 }), // slate roofs
    bronze: () => m('#5a4a30', { metalness: .75, roughness: .38 }),
    glassD: () => m('#20262b', { metalness: .6, roughness: .12 }), // window glass in a dark room
    void: () => m('#141210', { roughness: 1 }), // deep shadow behind an opening
  };
  return RM[name] = mk[name]();
}

// ── one landmark, two levels of detail: build(kit, D) is called for the near version (with colliders) and the far one, which is
// drawn past `far` metres (phones nearer). Both go into a THREE.LOD among the site's extras
export function lod(k, build, far = 320) {
  const near = new Kit(); near.cl = k.cl; build(near, 1);
  const lo = new Kit(); build(lo, 0);
  const L = new THREE.LOD(); L.addLevel(near.build(), 0); L.addLevel(lo.build(!isLite()), isLite() ? far * .6 : far); k.extras.push(L); return L;
}

// ── mouldings: a profile [[out, up], …] (from the wall face, starting and ending on it) run along a wall from a to b at height y.
// The wall face is on the line a→b and the moulding stands out to its right (a → b with the outside on your right)
export function mould(k, mat, prof, a, b, y, ext = 0) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < .01) return;
  const sh = new THREE.Shape(); sh.moveTo(0, prof[0][1]); for (const [u, v] of prof) sh.lineTo(u, v); sh.lineTo(0, prof[prof.length - 1][1]);
  const g = new THREE.ExtrudeGeometry(sh, { depth: L + 2 * ext, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -(L + 2 * ext) / 2);
  k.add(mat, g, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, Math.atan2(dx, dz));
}
// a moulding round a w × d rectangle centred on (cx, cz), standing out from all four faces, corners overlapped
export function ring(k, mat, prof, w, d, cx, cz, y) {
  const e = Math.max(...prof.map(p => p[0])), x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  mould(k, mat, prof, [x1, z1], [x0, z1], y, e); mould(k, mat, prof, [x1, z0], [x1, z1], y, e); mould(k, mat, prof, [x0, z0], [x1, z0], y, e); mould(k, mat, prof, [x0, z1], [x0, z0], y, e);
}
// stock profiles (metres): a full classical cornice, a plain string course, a plinth's base, a sill
export const PROF = {
  cornice: s => [[0, 0], [.12 * s, 0], [.12 * s, .1 * s], [.2 * s, .14 * s], [.22 * s, .26 * s], [.55 * s, .32 * s], [.6 * s, .45 * s], [.75 * s, .5 * s], [.8 * s, .62 * s], [0, .62 * s]],
  course: s => [[0, 0], [.1 * s, 0], [.14 * s, .05 * s], [.14 * s, .16 * s], [.08 * s, .2 * s], [0, .2 * s]],
  base: s => [[0, 0], [.3 * s, 0], [.3 * s, .25 * s], [.2 * s, .32 * s], [.16 * s, .45 * s], [0, .5 * s]],
  sill: s => [[0, 0], [.08 * s, -.02], [.16 * s, .04 * s], [.16 * s, .1 * s], [0, .12 * s]],
};

// ── columns: a lathed shaft with entasis, an Attic base, a capital (doric, ionic, corinthian); radius r at the foot, h tall overall
export function column(k, mat, x, z, y0, h, r, order = 'ionic', D = 1) {
  const seg = D ? 14 : 7, bh = r * .9, ch = order === 'corinthian' ? r * 2.4 : order === 'ionic' ? r * .9 : r * .7, sh = h - bh - ch;
  const shaft = []; for (let i = 0; i <= (D ? 6 : 2); i++) { const t = i / (D ? 6 : 2); shaft.push(new THREE.Vector2(r * (1 - .16 * t * t), bh + sh * t)); }
  k.add(mat, new THREE.LatheGeometry(shaft, seg), x, y0, z);
  if (D) { const base = [[r * 1.42, 0], [r * 1.42, r * .22], [r * 1.3, r * .3], [r * 1.36, r * .44], [r * 1.12, r * .58], [r * 1.2, r * .72], [r * 1.02, r * .9]].map(p => new THREE.Vector2(...p)); k.add(mat, new THREE.LatheGeometry(base, seg), x, y0, z); }
  else k.cyl(mat, r * 1.35, r * 1.4, bh, x, y0, z, 8);
  const yc = y0 + bh + sh, rt = r * .84;
  if (order === 'corinthian') { // a bell of acanthus: two rings of leaves curling out, then the abacus
    k.add(mat, new THREE.LatheGeometry([[rt, 0], [rt * 1.05, ch * .3], [rt * 1.3, ch * .62], [rt * 1.55, ch * .82], [rt * .6, ch * .84]].map(p => new THREE.Vector2(...p)), seg), x, yc, z);
    if (D) for (let i = 0; i < 8; i++) { const a = i * PI / 4; for (const [lv, ls] of [[.18, .55], [.45, .75]]) k.add(mat, new THREE.SphereGeometry(r * .32, 5, 4).scale(1, ls * 2.2, .6), x + Math.cos(a + lv) * rt * 1.12, yc + ch * lv + r * .25, z + Math.sin(a + lv) * rt * 1.12, -(a + lv) + PI / 2); }
    k.box(mat, rt * 3.4, ch * .16, rt * 3.4, x, yc + ch * .84, z);
  } else if (order === 'ionic') { // echinus, abacus and the two volutes
    k.cyl(mat, rt * 1.25, rt, ch * .35, x, yc, z, seg); k.box(mat, rt * 2.9, ch * .2, rt * 2.6, x, yc + ch * .8, z);
    for (const s of [-1, 1]) k.add(mat, new THREE.CylinderGeometry(ch * .42, ch * .42, rt * 2.3, D ? 12 : 6).rotateX(PI / 2), x + s * rt * 1.3, yc + ch * .5, z);
    k.box(mat, rt * 2.6, ch * .3, rt * 2.2, x, yc + ch * .35, z);
  } else { k.cyl(mat, rt * 1.4, rt, ch * .5, x, yc, z, seg); k.box(mat, rt * 3, ch * .5, rt * 3, x, yc + ch * .5, z); }
}
// a row of columns from a to b (n of them), paired if pair > 0 (the gap inside each pair)
export function colonnade(k, mat, a, b, n, y0, h, r, order, D, pair = 0) {
  for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : .5, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    if (pair) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; for (const s of [-.5, .5]) column(k, mat, x + ux * pair * s, z + uz * pair * s, y0, h, r, order, D); }
    else column(k, mat, x, z, y0, h, r, order, D); }
}
// an entablature over columns: architrave, frieze, cornice, w long (along x), centred at (x, z), its face dep out from z
export function entab(k, mat, w, x, z, y, s, dep = 0) {
  k.box(mat, w, .45 * s, .9 * s + dep, x, y, z); k.box(mat, w + .1 * s, .55 * s, .8 * s + dep, x, y + .45 * s, z);
  mould(k, mat, PROF.cornice(s * .9), [x + w / 2, z + (.8 * s + dep) / 2], [x - w / 2, z + (.8 * s + dep) / 2], y + 1 * s, .5 * s);
}

// ── a wall with arched (or square) openings, cut right through: w wide, h tall, t thick, its face at z (local +z out), centred on x.
// open: [{ x, w, h, y, arch }] in the wall's own coordinates (x from the wall's centre, y from its foot). back: what is seen through
// them, set `deep` metres behind the face (glass, a dark room). Rotated by ry about its centre. arch: true round, false square,
// 'pointed' Gothic (equilateral: the crown 0.87 w above the springing)
export function opening(o) {
  const s = new THREE.Shape(), r = o.w / 2, top = o.y + o.h;
  s.moveTo(o.x - r, o.y);
  if (o.arch === false) { s.lineTo(o.x - r, top); s.lineTo(o.x + r, top); }
  else if (o.arch === 'pointed') { const sp = top - .866 * o.w; s.lineTo(o.x - r, sp); s.absarc(o.x + r, sp, o.w, PI, PI * 2 / 3, true); s.absarc(o.x - r, sp, o.w, PI / 3, 0, true); }
  else { s.lineTo(o.x - r, top - r); s.absarc(o.x, top - r, r, PI, 0, true); }
  s.lineTo(o.x + r, o.y); s.lineTo(o.x - r, o.y); return s;
}
export function archWall(k, mat, w, h, t, x, y, z, ry = 0, open = [], back = null, deep = .6, D = 1) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  for (const o of open) s.holes.push(opening(o));
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: D ? 10 : 4 }).translate(0, 0, -t);
  const c = Math.cos(ry), sn = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
  k.add(mat, g, x, y, z, ry);
  if (back) { const [bx, bz] = at(0, -deep); for (const o of open) k.add(back, new THREE.ShapeGeometry(opening(o), D ? 10 : 4), bx, y, bz, ry); }
}
// arched openings in a row: n bays across w, each ow wide and oh tall from oy; returns the open list for archWall
export const bays = (w, n, ow, oh, oy = 0, arch = true) => Array.from({ length: n }, (_, i) => ({ x: -w / 2 + w * (i + .5) / n, w: ow, h: oh, y: oy, arch }));

// ── a balustrade from a to b at height y: plinth, turned balusters, handrail, a pier every `pier` metres. Far: a pierced slab
const BAL = new Map();
export function balustrade(k, mat, a, b, y, h = 1, D = 1, pier = 5) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz) + PI / 2, ux = dx / L, uz = dz / L, cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
  k.add(mat, new THREE.BoxGeometry(L, h * .16, h * .32), cx, y + h * .08, cz, ry); k.add(mat, new THREE.BoxGeometry(L + h * .1, h * .14, h * .36), cx, y + h * .93, cz, ry);
  const np = Math.max(1, Math.round(L / pier)); for (let i = 0; i <= np; i++) k.add(mat, new THREE.BoxGeometry(h * .34, h * 1.02, h * .36), a[0] + dx * i / np, y + h * .51, a[1] + dz * i / np, ry);
  if (!D) { k.add(mat, new THREE.BoxGeometry(L, h * .7, h * .12), cx, y + h * .5, cz, ry); return; }
  const key = h; if (!BAL.has(key)) BAL.set(key, [[.07, 0], [.07, .04], [.05, .07], [.1, .25], [.11, .33], [.06, .5], [.05, .54], [.08, .57], [.08, .62], [0, .62]].map(([r, v]) => new THREE.Vector2(r * h, v * h + h * .16)));
  const sp = h * .3, n = Math.floor(L / sp), seg = isLite() ? 4 : 5;
  for (let i = 0; i < n; i++) { const t = (i + .5) / n; k.add(mat, new THREE.LatheGeometry(BAL.get(key), seg), a[0] + dx * t, y, a[1] + dz * t); }
}
// balustrades round a rectangle
export function balRing(k, mat, w, d, cx, cz, y, h = 1, D = 1, gaps = []) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, cut = (a, b) => { // leave gaps [x or z centre, width, side]
    let segs = [[a, b]]; for (const [side, c, gw] of gaps) segs = segs.flatMap(([p, q]) => { if (side !== (p[1] === q[1] ? (p[1] === z1 ? 'n' : 's') : (p[0] === x1 ? 'e' : 'w'))) return [[p, q]]; const ax = p[1] === q[1] ? 0 : 1, lo = Math.min(p[ax], q[ax]), hi = Math.max(p[ax], q[ax]); if (c - gw / 2 <= lo || c + gw / 2 >= hi) return [[p, q]]; const m1 = [...p], m2 = [...p]; m1[ax] = c - gw / 2; m2[ax] = c + gw / 2; return [[p.map((v, i) => i === ax ? lo : v), m1], [m2, p.map((v, i) => i === ax ? hi : v)]]; });
    for (const [p, q] of segs) balustrade(k, mat, p, q, y, h, D); };
  cut([x0, z1], [x1, z1]); cut([x0, z0], [x1, z0]); cut([x0, z0], [x0, z1]); cut([x1, z0], [x1, z1]);
}

// ── domes from a profile: 'hemi' (half sphere), 'raised' (taller, Renaissance), 'onion' (bulbous, Mughal), 'bangla' kept for later.
// r at the base, h tall; ribs: raised ribs down it
export function domeL(k, mat, r, h, x, y, z, kind = 'raised', D = 1, ribs = 0, ribMat = mat) {
  const n = D ? 16 : 7, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * PI / 2;
    let rr = r * Math.cos(a), yy = h * Math.sin(a);
    if (kind === 'onion') { const bulge = 1 + .28 * Math.sin(t * PI * 1.15) ; rr = r * Math.cos(a) * bulge * (t > .82 ? (1 - (t - .82) * 3.6) : 1); }
    pts.push(new THREE.Vector2(Math.max(0, rr), yy)); }
  k.add(mat, new THREE.LatheGeometry(pts, D ? 40 : 14), x, y, z);
  if (ribs && D) for (let i = 0; i < ribs; i++) { const a = i / ribs * PI * 2, rp = pts.map(p => new THREE.Vector3(Math.cos(a) * (p.x + .06 * r * .1 + .05), p.y, Math.sin(a) * (p.x + .06 * r * .1 + .05)));
    const curve = new THREE.CatmullRomCurve3(rp.slice(0, -1)); k.add(ribMat, new THREE.TubeGeometry(curve, n, Math.max(.06, r * .012), 4), x, y, z); }
}
// a finial: a stack of lathed bulbs and a spike (kalash)
export function finial(k, mat, x, y, z, s = 1, D = 1) {
  const p = [[.0, 0], [.22, 0], [.24, .1], [.12, .2], [.3, .42], [.32, .56], [.14, .72], [.1, .8], [.2, .92], [.12, 1.04], [.05, 1.1], [.03, 1.6], [0, 1.7]].map(([a, b]) => new THREE.Vector2(a * s, b * s));
  k.add(mat, new THREE.LatheGeometry(p, D ? 10 : 6), x, y, z);
}
// a chhatri: a raised domed kiosk on slender pillars, a sloping chhajja (eave), r its radius, h its pillars' height; sides 6 or 8
export function chhatri(k, mat, x, y, z, r, h, D = 1, sides = 8, domeMat = mat, kind = 'onion', fm = M.gold) {
  k.cyl(mat, r * 1.08, r * 1.12, r * .22, x, y, z, sides);
  for (let i = 0; i < sides; i++) { const a = (i + .5) / sides * PI * 2; k.cyl(mat, r * .07, r * .08, h, x + Math.cos(a) * r * .88, y + r * .22, z + Math.sin(a) * r * .88, D ? 8 : 4); }
  if (D) for (let i = 0; i < sides; i++) { const a0 = i / sides * PI * 2, a1 = (i + 1) / sides * PI * 2, ac = (a0 + a1) / 2; // little cusped arches between the pillars
    k.add(mat, new THREE.TorusGeometry(r * .3, r * .035, 4, 8, PI), x + Math.cos(ac) * r * .88, y + r * .22 + h * .78, z + Math.sin(ac) * r * .88, -ac + PI / 2); }
  const ye = y + r * .22 + h;
  k.add(mat, new THREE.CylinderGeometry(r * 1.0, r * 1.38, r * .26, sides), x, ye + r * .13, z); k.cyl(mat, r * 1.4, r * 1.4, r * .05, x, ye, z, sides); // the chhajja
  k.cyl(mat, r * .9, r * .92, r * .3, x, ye + r * .26, z, sides); domeL(k, domeMat, r * .88, r * 1.05, x, ye + r * .56, z, kind, D);
  finial(k, fm, x, ye + r * 1.58, z, r * .45, D);
}

// ── a statue, roughly: a standing robed figure (plinth to head), for porches and rooflines
export function figure(k, mat, x, y, z, h = 2.4, ry = 0, D = 1) {
  const s = h / 2.4; k.add(mat, new THREE.CylinderGeometry(.28 * s, .42 * s, 1.5 * s, D ? 10 : 5), x, y + .75 * s, z, ry); // the robe
  k.add(mat, new THREE.CylinderGeometry(.24 * s, .3 * s, .55 * s, D ? 10 : 5), x, y + 1.75 * s, z, ry); k.add(mat, new THREE.SphereGeometry(.14 * s, D ? 8 : 5, 6), x, y + 2.15 * s, z);
  if (D) { k.add(mat, new THREE.CylinderGeometry(.06 * s, .07 * s, .7 * s, 5).rotateZ(.35), x + Math.cos(ry) * .3 * s, y + 1.55 * s, z - Math.sin(ry) * .3 * s); k.add(mat, new THREE.CylinderGeometry(.06 * s, .07 * s, .75 * s, 5).rotateZ(-.9), x - Math.cos(ry) * .35 * s, y + 1.85 * s, z + Math.sin(ry) * .35 * s); }
}

// ── build part of a landmark in its own frame turned by ry about the origin (a front built facing +z becomes a side or the back);
// its colliders turn with it
export function xform(k, ry, fn, ox = 0, oz = 0) {
  const s = new Kit(); s.cl = k.cl ? [] : null; fn(s);
  const m = new THREE.Matrix4().makeRotationY(ry).setPosition(ox, 0, oz), c = Math.cos(ry), sn = Math.sin(ry);
  for (const [mat, list] of s.parts) { if (!k.parts.has(mat)) k.parts.set(mat, []); for (const g of list) k.parts.get(mat).push(g.applyMatrix4(m)); }
  if (k.cl) for (const [b, x, z, a, d, r2, y0, top, nf] of s.cl) k.cl.push([b, ox + x * c + z * sn, oz - x * sn + z * c, a, d, r2 + ry, y0, top, nf]);
  k.extras.push(...s.extras.map(e => { e.position.applyMatrix4(m); e.rotation.y += ry; return e; }));
}
// colliders by hand (for parts added as plain geometry): a box w × d turned by ry, a post of radius r; from y0 up to top
export const block = (k, x, z, w, d, y0, top, ry = 0) => k.cl && k.cl.push([true, x, z, w, d, ry, y0, top, false]);
export const post = (k, x, z, r, y0, top) => k.cl && k.cl.push([false, x, z, r, 0, 0, y0, top, false]);

// ── windows. The arch outline (w wide, h tall to the crown), and an arched band round it (an architrave), open at the foot
export const archShape = (w, h, x0 = 0, y0 = 0) => { const r = w / 2, s = new THREE.Shape(); s.moveTo(x0 - r, y0); s.lineTo(x0 + r, y0); s.lineTo(x0 + r, y0 + h - r); s.absarc(x0, y0 + h - r, r, 0, PI, false); s.lineTo(x0 - r, y0); return s; };
export function archBand(w, h, t) { const r = w / 2, ro = r + t, cy = h - r, f = new THREE.Shape();
  f.moveTo(-ro, 0); f.lineTo(-ro, cy); f.absarc(0, cy, ro, PI, 0, true); f.lineTo(ro, 0); f.lineTo(r, 0); f.lineTo(r, cy); f.absarc(0, cy, r, 0, PI, false); f.lineTo(-r, 0); f.lineTo(-ro, 0); return f; }
let LOUV = null;
export function louvre() { // green louvred shutters, the slats catching the light
  if (LOUV) return LOUV;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#2c5a3a'; g.fillRect(0, 0, 64, 128); for (let y = 10; y < 118; y += 5) { g.fillStyle = '#1b3a25'; g.fillRect(6, y, 52, 2); g.fillStyle = '#3f7350'; g.fillRect(6, y + 2, 52, 1); }
  g.strokeStyle = '#244b30'; g.lineWidth = 6; g.strokeRect(3, 3, 58, 122); g.fillStyle = '#244b30'; g.fillRect(3, 62, 58, 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return LOUV = new THREE.MeshStandardMaterial({ map: t, roughness: .7, side: THREE.DoubleSide });
}
// a window on a wall whose face is at (x, z) looking along ry, its sill at y: glass, a moulded frame, a sill, a pediment over it
// ('tri', 'seg', 'cornice' or none), louvred shutters (open: 0 shut, 1 one leaf folded back, 2 both). arch: a round head
export function rwin(k, D, w, h, x, y, z, ry, o = {}) {
  const { trim = rmat('plasterW'), ped = null, open = 2, arch = false, glass = rmat('glassD') } = o;
  const nx = Math.sin(ry), nz = Math.cos(ry), ax = Math.cos(ry), az = -Math.sin(ry);
  const put = (mat, g, d, yy, u = 0) => k.add(mat, g, x + nx * d + ax * u, yy, z + nz * d + az * u, ry);
  put(glass, arch ? new THREE.ShapeGeometry(archShape(w, h), D ? 8 : 3) : new THREE.PlaneGeometry(w, h), .03, arch ? y : y + h / 2);
  const sh = arch ? h - w / 2 : h; // the shutters' height
  if (open < 2) for (const s of open ? [1] : [-1, 1]) put(louvre(), new THREE.PlaneGeometry(w / 2, sh), .06, y + sh / 2, s * w / 4);
  if (!D) return;
  if (open > 0) for (const s of open === 1 ? [-1] : [-1, 1]) put(louvre(), new THREE.PlaneGeometry(w / 2, sh), .05, y + sh / 2, s * (w * .75 + .14));
  const t = Math.max(.14, w * .12);
  if (arch) put(trim, new THREE.ExtrudeGeometry(archBand(w, h, t), { depth: .12, bevelEnabled: false, curveSegments: 8 }), 0, y);
  else { put(trim, new THREE.BoxGeometry(w + 2 * t, t, .12), .06, y + h + t / 2); for (const s of [-1, 1]) put(trim, new THREE.BoxGeometry(t, h, .12), .06, y + h / 2, s * (w + t) / 2); }
  put(trim, new THREE.BoxGeometry(w + 2 * t + .3, .14, .3), .15, y - .07);
  if (ped === 'cornice' || ped === 'tri' || ped === 'seg') put(trim, new THREE.BoxGeometry(w + 2 * t + .4, .16, .32), .16, y + h + t + .08);
  if (ped === 'tri') { const s = new THREE.Shape(); s.moveTo(-w / 2 - t - .2, 0); s.lineTo(w / 2 + t + .2, 0); s.lineTo(0, w * .32); s.lineTo(-w / 2 - t - .2, 0); put(trim, new THREE.ExtrudeGeometry(s, { depth: .26, bevelEnabled: false }), 0, y + h + t + .16); }
  if (ped === 'seg') { const R = w * .9, s = new THREE.Shape(), a = Math.asin((w / 2 + t + .2) / R); s.absarc(0, -R * Math.cos(a), R, PI / 2 + a, PI / 2 - a, true); s.lineTo(w / 2 + t + .2, 0); s.lineTo(-w / 2 - t - .2, 0); put(trim, new THREE.ExtrudeGeometry(s, { depth: .26, bevelEnabled: false, curveSegments: 8 }), 0, y + h + t + .16); }
  if (arch) put(trim, new THREE.BoxGeometry(.36, .5, .2), .1, y + h + t * .4);
}
// a pilaster on a wall face at (x, z) looking along ry, from y up h: base, flat shaft, capital (a simple Corinthian block)
export function pilaster(k, mat, w, x, y, z, ry, h, D = 1) {
  const nx = Math.sin(ry), nz = Math.cos(ry), put = (g, d, yy) => k.add(mat, g, x + nx * d, yy, z + nz * d, ry);
  put(new THREE.BoxGeometry(w * 1.25, w * .45, .34), .17, y + w * .22); put(new THREE.BoxGeometry(w, h - w * 1.5, .22), .11, y + w * .45 + (h - w * 1.5) / 2);
  put(new THREE.BoxGeometry(w * 1.1, w * .7, .3), .15, y + h - w * .7); put(new THREE.BoxGeometry(w * 1.45, w * .35, .4), .2, y + h - w * .17);
  if (D) for (const s of [-1, 1]) k.add(mat, new THREE.BoxGeometry(w * .3, w * .3, .36), x + nx * .2 + Math.cos(ry) * s * w * .55, y + h - w * .48, z + nz * .2 - Math.sin(ry) * s * w * .55, ry); // the volutes at its corners
}
// a pediment: a triangle w wide and h high on a wall face at z (front +z), y its foot, d deep; a raking cornice round it; the tympanum in mat
export function pediment(k, trim, tym, w, h, x, y, z, d, D = 1) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  k.add(tym, new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d), x, y, z);
  const L = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2);
  for (const sg of [-1, 1]) k.add(trim, new THREE.BoxGeometry(L + .5, .45, d + .5).translate(0, .22, -d / 2 + .25), x + sg * w / 4, y + h / 2, z, 0, 0, -sg * a);
  k.add(trim, new THREE.BoxGeometry(w + .6, .5, d + .5), x, y + .25 - .4, z - d / 2 + .25);
}
