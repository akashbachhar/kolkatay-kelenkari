import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { lean, M, T, R, rr, pick, PI, surface, TINT, isLite, wallPatch, rng } from './kit.js';
import { plantTrees, TREE_T } from './trees.js';
import { houseDetail } from './houses.js';
import { TILE } from './assets.js';
import { BANK, RIVER_W, WATER_Y, bankX, ROADS, MAIDAN, TRAMS, X0, X1, Z0, Z1, LAT0, LON0, DAK } from './data.js';
import { addBox, addCirc, ghostBox, late } from './collide.js';
import { buildLandmarks, clears, keeps, trees, anims, cuts, inCut } from './landmarks.js';
import { ftrees } from './gardens.js';

export const POLES = { list: [], im: null }; // lamp posts, which a car can knock down
export const SEG = [];
for (const r of ROADS) for (let i = 0; i < r.p.length - 1; i++) {
  const a = r.p[i], b = r.p[i + 1];
  SEG.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], w: r.w, n: r.n, ang: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) });
}
export function nearestRoad(x, z) {
  let d = 1e9, s = null, qx = 0, qz = 0;
  for (const g of SEG) {
    const dx = g.bx - g.ax, dz = g.bz - g.az, t = Math.max(0, Math.min(1, ((x - g.ax) * dx + (z - g.az) * dz) / (dx * dx + dz * dz)));
    const px = g.ax + dx * t, pz = g.az + dz * t, e = Math.hypot(x - px, z - pz) - g.w / 2;
    if (e < d) { d = e; s = g; qx = px; qz = pz; }
  }
  return { d, s, qx, qz };
}
export function inPoly(P, x, z) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
const inClear = (x, z, m) => clears.some(c => { const dx = x - c.x, dz = z - c.z; return Math.abs(dx * c.c - dz * c.s) < c.hw + m && Math.abs(dx * c.s + dz * c.c) < c.hd + m; });

const geo = (o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); if (o.c) g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); if (o.i) g.setIndex(o.i); return g; };
const decal = (mat, order) => { const m = mat.clone(); m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4; m.userData.order = order; return m; };

function flat(pts, tile, y = 0) {
  const tri = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []), o = { p: [], n: [], u: [], i: [] };
  for (const p of pts) { o.p.push(p[0], y, p[1]); o.n.push(0, 1, 0); o.u.push(p[0] / tile, p[1] / tile); }
  for (const [a, b, c] of tri) { const A = pts[a], B = pts[b], C = pts[c]; ((B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) > 0) ? o.i.push(a, b, c) : o.i.push(a, c, b); }
  return geo(o);
}
// left/right offset points of a polyline (mitred)
function sides(pts, half, shift = 0) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], p = pts[i];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    let k = 1;
    if (i > 0 && i < pts.length - 1) { let sx = p[0] - a[0], sz = p[1] - a[1]; const sl = Math.hypot(sx, sz); k = 1 / Math.max(.6, (sx * tx + sz * tz) / sl); }
    const nx = tz * k, nz = -tx * k; // left of travel
    out.push([p[0] + nx * (shift + half), p[1] + nz * (shift + half), p[0] + nx * (shift - half), p[1] + nz * (shift - half)]);
  }
  return out;
}
// kerbstones along both edges of every road, painted in Kolkata's black and yellow bands (a metre each), broken where another road
// crosses or over the river. Long straight pieces, the bands from the texture, so they cost almost nothing to draw. They are low
// steps you walk up onto (colliders added late, so nothing placed while the city is built moves)
const KH = .16, KW = .26;
function kerbs(add) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d');
  g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, 32, 8); g.fillStyle = '#e0b432'; g.fillRect(32, 0, 32, 8);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${i % 2 ? '255,250,235' : '40,36,30'},.18)`; g.fillRect(Math.random() * 64, Math.random() * 8, 1 + Math.random() * 3, 1); } // worn paint
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
  const mat = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: .8 });
  const GR = 60, grid = new Map(); // road segments, to find the crossings
  ROADS.forEach((r, ri) => { for (let i = 0; i < r.p.length - 1; i++) { const a = r.p[i], b = r.p[i + 1], sg = { ri, ax: a[0], az: a[1], bx: b[0], bz: b[1], h: r.w / 2 };
    for (let gx = Math.floor((Math.min(a[0], b[0]) - 20) / GR); gx <= Math.floor((Math.max(a[0], b[0]) + 20) / GR); gx++) for (let gz = Math.floor((Math.min(a[1], b[1]) - 20) / GR); gz <= Math.floor((Math.max(a[1], b[1]) + 20) / GR); gz++) { const k = gx + ',' + gz; (grid.get(k) || grid.set(k, []).get(k)).push(sg); } } });
  const crossed = (x, z, ri) => x < bankX(z) + 2 || (grid.get(Math.floor(x / GR) + ',' + Math.floor(z / GR)) || []).some(sg => { if (sg.ri === ri) return false;
    const dx = sg.bx - sg.ax, dz = sg.bz - sg.az, l2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - sg.ax) * dx + (z - sg.az) * dz) / l2)); return Math.hypot(sg.ax + dx * t - x, sg.az + dz * t - z) < sg.h + .9; });
  const o = { p: [], n: [], u: [], c: [] }, boxes = [];
  const piece = (ax, az, bx, bz, u0) => { // one straight run: top and both faces (the road side darker at the foot)
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < .3) return; const nx = -dz / L * KW / 2, nz = dx / L * KW / 2, u1 = u0 + L / 2;
    const q = (P, n, sh) => { const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], e2 = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
      const up = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2] > 0; // wind to face n
      for (const k of up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { o.p.push(...P[k]); o.n.push(...n); o.u.push(k === 0 || k === 3 ? u0 : u1, 0); o.c.push(...sh[k]); } };
    const A = [ax + nx, az + nz], B = [bx + nx, bz + nz], C = [bx - nx, bz - nz], D = [ax - nx, az - nz], lo = [.55, .55, .55], hi = [1, 1, 1];
    q([[A[0], KH, A[1]], [B[0], KH, B[1]], [C[0], KH, C[1]], [D[0], KH, D[1]]], [0, 1, 0], [hi, hi, hi, hi]);
    for (const [P, Q, sg] of [[A, B, 1], [C, D, -1]]) q([[P[0], 0, P[1]], [Q[0], 0, Q[1]], [Q[0], KH, Q[1]], [P[0], KH, P[1]]], [-dz / L * sg, 0, dx / L * sg], [lo, lo, hi, hi]);
    boxes.push([(ax + bx) / 2, (az + bz) / 2, L, KW, Math.atan2(-dz, dx)]);
  };
  ROADS.forEach((r, ri) => { for (const sd of [1, -1]) {
    const S = sides(r.p, 0, sd * (r.w / 2 + KW / 2)).map(s => [s[0], s[1]]); let u = 0;
    for (let i = 0; i < S.length - 1; i++) { const [ax, az] = S[i], [bx, bz] = S[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L)); let run = null;
      for (let k = 0; k <= n; k++) { const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, ok = !crossed(x, z, ri);
        if (ok && run === null) run = t; if ((!ok || k === n) && run !== null) { const t1 = ok ? t : (k - 1) / n; piece(ax + (bx - ax) * run, az + (bz - az) * run, ax + (bx - ax) * t1, az + (bz - az) * t1, u + L * run / 2); run = null; } }
      u += L / 2; } } });
  add(geo(o), mat, false);
  late(() => { for (const b of boxes) addBox(b[0], b[1], b[2], b[3], b[4], KH); });
}
function ribbon(pts, w, y, vs = 12, shift = 0) {
  const sd = sides(pts, w / 2, shift), o = { p: [], n: [], u: [], i: [] }; let len = 0;
  sd.forEach((s, i) => {
    if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    o.p.push(s[0], y, s[1], s[2], y, s[3]); o.n.push(0, 1, 0, 0, 1, 0); o.u.push(0, len / vs, 1, len / vs);
    if (i) { const a = 2 * i - 2; o.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  return geo(o);
}

let world_clouds = null;
export function buildWorld(scene) {
  const add = (g, mat, shadow = false) => { const me = new THREE.Mesh(lean(g), mat); me.receiveShadow = true; me.castShadow = shadow; me.renderOrder = mat.userData.order || 0; scene.add(me); return me; };
  const S = T.S; // real ground textures (or null: painted ones)
  let ground; if (S) ground = surface(S.ground, TILE.ground, { color: TINT.ground, puddles: 1, urban: { pave: S.paving.map, grass: S.grass.map, paveTile: TILE.paving * 1.7, grassTile: TILE.grass } }); // the open ground: mostly cemented over (kit.js)
  else { ground = new THREE.MeshStandardMaterial({ map: T.ground, roughness: .95 }); if (T.grainN) { const gN = T.grainN.clone(); gN.repeat.set(2, 2); ground.normalMap = gN; ground.normalScale = new THREE.Vector2(.5, .5); } }
  const NB = [[DAK.bx, -3750], [DAK.bx, BANK[0][1] - 84], ...BANK], WB = NB.map(([x, z]) => [x - RIVER_W, z]); // the river runs on north to Dakshineswar
  add(flat([...NB, [X1 + 300, BANK.at(-1)[1]], [X1 + 300, -3750]], 30), ground);
  add(flat([...WB, [X0 - 300, WB.at(-1)[1]], [X0 - 300, -3750]], 30), ground);
  const water = add(new THREE.PlaneGeometry(1700, 5800).rotateX(-PI / 2).translate(-620, WATER_Y, -900), M.water); M.water.bumpMap.repeat.set(68, 100);
  for (const line of [NB, WB]) { // embankment walls
    const o = { p: [], n: [], u: [], i: [] };
    line.forEach((p, i) => { const q = line[Math.min(i + 1, line.length - 1)], r = line[Math.max(i - 1, 0)], l = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1, nx = (q[1] - r[1]) / l, nz = -(q[0] - r[0]) / l; // facing across the river, so the stone courses run along the wall
      o.p.push(p[0], .02, p[1], p[0], WATER_Y - .6, p[1]); o.n.push(nx, 0, nz, nx, 0, nz); o.u.push(i * 20, 0, i * 20, 1); if (i) { const a = 2 * i - 2; o.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    const mt = S ? surface(S.ghat, TILE.ghat, { tri: true, wet: WATER_Y, vary: 'tone', side: THREE.DoubleSide, color: TINT.ghat }) : new THREE.MeshStandardMaterial({ color: '#7d776c', roughness: .95, side: THREE.DoubleSide }); add(geo(o), mt);
  }
  const grassD = S ? surface(S.grass, TILE.grass, { decal: 2, color: TINT.grass }) : decal(new THREE.MeshStandardMaterial({ map: T.grass, roughness: .95 }), 2);
  add(flat(MAIDAN, 22, .02), grassD);

  buildLandmarks(scene);

  // roads
  if (S) { // real concrete footpath slabs and worn asphalt; the lines, patches and oil are painted over the asphalt along each road
    const pave = surface(S.paving, TILE.paving, { decal: 5, vary: 'tone', color: TINT.paving, puddles: .35 });
    ROADS.forEach((r, i) => { add(ribbon(r.p, r.w + 7, .02), pave); add(ribbon(r.p, r.w, .02), surface(S.asphalt, TILE.asphalt, { overlay: T.marks, decal: 10 + i, color: TINT.asphalt, puddles: .55 })); });
  } else {
    for (const t of Object.values(T.paving)) t.repeat.set(3, 1.7);
    const pave = decal(new THREE.MeshStandardMaterial({ ...T.paving, roughness: .9 }), 5), roadM = new THREE.MeshStandardMaterial(T.road.orm ? { map: T.road.map, normalMap: T.road.normalMap, roughnessMap: T.road.orm, roughness: 1, normalScale: new THREE.Vector2(.9, .9) } : { map: T.road.map, roughness: .88 });
    ROADS.forEach((r, i) => { add(ribbon(r.p, r.w + 7, .02), pave); add(ribbon(r.p, r.w, .02), decal(roadM, 10 + i)); });
  }
  kerbs(add);
  const rail = decal(new THREE.MeshStandardMaterial({ color: '#77797c', metalness: .7, roughness: .4 }), 60);
  // every tram line's two tracks, and over them the overhead: a contact wire above each track, hung from span wires between
  // iron poles at both kerbs every 40 m. Where two lines share a road they share all of it. Merged: one mesh each, no colliders
  { const done = new Set(), rails = [], ohe = [], key = (a, b) => [a, b].map(q => q.map(v => Math.round(v)).join(',')).sort().join('|');
    const bar = (ax, ay, az, bx, by, bz, t) => { const L = Math.hypot(bx - ax, by - ay, bz - az), g = new THREE.BoxGeometry(L, t, t), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3((bx - ax) / L, (by - ay) / L, (bz - az) / L)); g.applyQuaternion(q).translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); ohe.push(g); };
    for (const t of TRAMS) for (let i = 0; i < t.p.length - 1; i++) {
      const a = t.p[i], b = t.p[i + 1], k = key(a, b); if (done.has(k)) continue; done.add(k);
      for (const side of [1, -1]) for (const g of [-.72, .72]) rails.push(ribbon([a, b], .16, .02, 12, side * 3.5 + g));
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = uz, nz = -ux, w = nearestRoad((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).s?.w || 14, po = w / 2 + .7;
      for (const s of [1, -1]) bar(a[0] + nx * 3.5 * s, 5.5, a[1] + nz * 3.5 * s, b[0] + nx * 3.5 * s, 5.5, b[1] + nz * 3.5 * s, .025); // contact wires
      for (let d = 8; d < L - 4; d += 40) { const cx = a[0] + ux * d, cz = a[1] + uz * d;
        for (const s of [1, -1]) { const px = cx + nx * po * s, pz = cz + nz * po * s, g = new THREE.CylinderGeometry(.07, .1, 6.6, 7).translate(px, 3.3, pz); ohe.push(g); bar(px, 6.2, pz, px - nx * .9 * s, 6.2, pz - nz * .9 * s, .05); } // poles, with a short arm
        bar(cx + nx * po, 5.95, cz + nz * po, cx - nx * po, 5.95, cz - nz * po, .02); // the span wire across
        for (const s of [1, -1]) bar(cx + nx * 3.5 * s, 5.95, cz + nz * 3.5 * s, cx + nx * 3.5 * s, 5.5, cz + nz * 3.5 * s, .02); // droppers to the contact wires
      }
    }
    add(mergeGeometries(rails), rail);
    add(mergeGeometries(ohe.map(g => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; })), new THREE.MeshStandardMaterial({ color: '#3a3d40', metalness: .55, roughness: .55 }), true);
  }

  // ── filler city: houses, offices, shops
  const A = () => ({ p: [], n: [], u: [], c: [] }), FB = [A(), A(), A(), A(), A(), A()], SH = A(), RF = A(), tanks = [], HS = []; // HS: each house built, for its 3D detail (houses.js)
  const quad = (o, a, b, y0, y1, u0, u1, v0, v1, col) => {
    const ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez), nx = -ez / l, nz = ex / l;
    o.p.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]);
    o.u.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    for (let i = 0; i < 6; i++) { o.n.push(nx, 0, nz); o.c.push(col[0], col[1], col[2]); }
  };
  // neighbours along a street overlap, and walls or roofs on the very same plane flicker (z-fighting): every building is set back
  // and raised by a small step in turn, so no two share a plane (a counter, not R(), so nothing else in the city moves)
  let nb = 0;
  // rnd: the random numbers (R, the city's sequence, unless given); lanes: leave a grid of streets (where there are no real roads);
  // solid: colliders; tk: where the roof water tanks go
  const fill = (x0, x1, z0, z1, far, { rnd = R, lanes = false, solid = true, tk = tanks } = {}) => {
    const rr = (a, b) => a + rnd() * (b - a), pick = a => a[(rnd() * a.length) | 0], R = rnd; // the same draws as kit.js's rr/pick
    for (let gx = x0 + 16, ix = 0; gx < x1 - 10; gx += 27, ix++) for (let gz = z0 + 16, iz = 0; gz < z1 - 10; gz += 27, iz++) {
    if (lanes && (ix % 5 === 2 || iz % 4 === 1)) continue;
    let x = gx + rr(-5, 5), z = gz + rr(-5, 5);
    const w = rr(15, 24), d = rr(13, 22), nr = nearestRoad(x, z), stag = nb++ % 3;
    let rot = 0;
    if (nr.d < d / 2 + 34) { // line the street: front 4.5 from the kerb (and the stagger)
      const cx = nr.qx - x, cz = nr.qz - z, cl = Math.hypot(cx, cz) || 1, sh = nr.d - (d / 2 + 4.5 + stag * .45);
      x += cx / cl * sh; z += cz / cl * sh; rot = nr.s.ang;
      if (nearestRoad(x, z).d < d / 2 + 3.5) continue;
    }
    const be = bankX(z), west = x < be;
    if (x < be + 30 && x > be - RIVER_W - 18) continue;
    if (!west && inPoly(MAIDAN, x, z)) continue;
    if (inClear(x, z, 13)) continue;
    // on a later landmark's ground (cuts): every draw below still happens, so nothing else moves, but the house is not built;
    // until settle() it stays solid as a ghost, so what is placed against walls while the city is built lands as before
    const cut = cuts.length > 0 && [-.5, 0, .5].some(a => [-.5, 0, .5].some(b => { const lx = a * w, lz = b * d; return inCut(x + lx * Math.cos(rot) + lz * Math.sin(rot), z - lx * Math.sin(rot) + lz * Math.cos(rot), 1); }));
    const lat = LAT0 - z / 49770, lon = LON0 + x / 46260, old = far || west || lon > 88.3605 || (lat > 22.5745 && lon > 88.352) || lat > 22.583;
    let f = old ? 2 + (R() * 4 | 0) : 3 + (R() * 6 | 0), st = old ? pick([0, 1, 4, 5, 0, 1]) : pick([2, 2, 5, 0, 1, 4, 3]);
    if (!old && R() < .07) { f = 12 + (R() * 12 | 0); st = pick([3, 3, 2]); } else if (st === 3) f += 3;
    const h = f * 3.3 + stag * .25, cs = Math.cos(rot), sn = Math.sin(rot);
    const C = [[-w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2]].map(([lx, lz]) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs]);
    const t = rr(.7, 1.04), col = [t * rr(.95, 1.04), t, t * rr(.92, 1.02)];
    const walls = [];
    for (let i = 0; i < 4; i++) {
      const a = C[i], b = C[(i + 1) % 4], bays = Math.max(1, Math.round((i % 2 ? w : d) / 3.2)), u0 = (R() * 4 | 0) / 4, s0 = (R() * 8 | 0) / 8;
      if (!cut) { quad(FB[st], a, b, 3.3, h, u0, u0 + bays / 4, 0, (f - 1) / 4, col); quad(SH, a, b, 0, 3.3, s0, s0 + bays / 8, 0, 1, [1, 1, 1]); walls.push({ a, b, bays, u0: u0 * 4 }); }
    }
    if (!cut && solid) HS.push({ x, z, w, d, rot, h, f, st, col, walls }); // (not the north's: seen only from afar)
    const rc = [.42 * t, .41 * t, .4 * t];
    if (!cut) for (const i of [0, 1, 2, 0, 2, 3]) { RF.p.push(C[i][0], h, C[i][1]); RF.n.push(0, 1, 0); RF.u.push(0, 0); RF.c.push(...rc); }
    if (!west) { if (solid) (cut ? ghostBox : addBox)(x, z, w, d, rot, h); if (R() < .6) { const tp = [x + rr(-3, 3), h, z + rr(-3, 3)]; if (!cut) tk.push(tp); } }
  } };
  fill(X0, X1, Z0, Z1); fill(DAK.bx - RIVER_W - 330, DAK.bx + 520, DAK.z - 430, DAK.z + 430, true);
  // with the real plaster (stage 3): every painted house gets its grain and relief, monsoon stains and drips under the ledges;
  // the office block less; the glass towers none. Shop fronts get dirt along the bottom, roofs their stains
  const wp = (mt, o) => S?.plaster ? wallPatch(mt, { set: S.plaster, tile: TILE.plaster, ...o }) : mt;
  const FM = FB.map((o, i) => { const f = T.fac[i], mt = new THREE.MeshStandardMaterial(f.orm ? { map: f.map, normalMap: f.normalMap, roughnessMap: f.orm, metalnessMap: f.orm, roughness: 1, metalness: 1, emissive: '#ffffff', emissiveMap: f.emissiveMap, emissiveIntensity: 2.6, vertexColors: true } : { map: f.map, vertexColors: true, roughness: i === 3 ? .35 : .9, metalness: i === 3 ? .3 : 0 });
    return i === 3 ? mt : wp(mt, i === 2 ? { k: .25, grime: .55, floors: true } : { k: .38, grime: 1, floors: true }); });
  const SM = wp(new THREE.MeshStandardMaterial(T.shops.emissiveMap ? { map: T.shops.map, emissive: '#ffffff', emissiveMap: T.shops.emissiveMap, emissiveIntensity: 1.1, roughness: .8 } : { map: T.shops.map, roughness: .85 }), { set: null, grime: .55 });
  const RM = wp(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), { k: .45, grime: .9 });
  const emit = () => { FB.forEach((o, i) => { if (o.p.length) add(geo(o), FM[i], true); Object.assign(o, A()); }); if (SH.p.length) add(geo(SH), SM, true); if (RF.p.length) add(geo(RF), RM, true); Object.assign(SH, A()); Object.assign(RF, A()); };
  emit();
  // ── north of the city to Dakshineswar (Cossipore, Baranagar; Howrah, Bally across the river): the same old low houses in
  // blocks between a grid of lanes, so the ferry ride and the view north are not open ground. Seen, never walked (past the city
  // limit): no colliders. Its own random numbers, so the city's sequence is untouched; its own meshes, so from the city it is
  // culled when not in view and never drawn into the shadows
  const gz0 = DAK.z + 430, gz1 = Z0, gx0 = DAK.bx - 870, gx1 = DAK.bx + 850, gtk = [], gtr = [], grnd = rng(7311);
  fill(gx0, gx1, gz0, gz1, true, { rnd: grnd, lanes: true, solid: false, tk: gtk }); emit();
  { // the lanes: asphalt strips along the gaps in the grid, both banks, not over the river
    const L = { p: [], n: [], u: [] }, tr = rng(919), strip = (ax, az, bx, bz, w) => { const l = Math.hypot(bx - ax, bz - az); if (l < 20) return; const nx = -(bz - az) / l * w / 2, nz = (bx - ax) / l * w / 2;
      for (const [x, z] of [[ax - nx, az - nz], [bx - nx, bz - nz], [bx + nx, bz + nz], [ax - nx, az - nz], [bx + nx, bz + nz], [ax + nx, az + nz]]) { L.p.push(x, .03, z); L.n.push(0, 1, 0); L.u.push(x / 8, z / 8); }
      for (let s = 25; s < l - 11; s += sp) for (const sd of [-1, 1]) if (tr() < pt) { const t = s / l, k = sd * 1.75; gtr.push([ax + (bx - ax) * t + nx * k, az + (bz - az) * t + nz * k, .8 + tr() * .5]); } }; // trees along the sides
    let sp = 50, pt = .3; // a tree here and there along the lanes (they are most of what this district costs to draw)
    const east = bankX(gz0) + 26, westE = bankX(gz0) - RIVER_W - 14;
    for (let gx = gx0 + 16, ix = 0; gx < gx1 - 10; gx += 27, ix++) if (ix % 5 === 2 && (gx > east || gx < westE)) strip(gx, gz0, gx, gz1 + 8, 9);
    for (let gz = gz0 + 16, iz = 0; gz < gz1 - 10; gz += 27, iz++) if (iz % 4 === 1) { const b = bankX(gz); strip(gx0, gz, b - RIVER_W - 14, gz, 9); strip(b + 26, gz, gx1, gz, 9); }
    // the riverside roads, along the embankment on both banks, more trees on them
    sp = 20; pt = .45;
    for (let z = gz0; z < gz1; z += 40) { const z2 = Math.min(gz1 + 8, z + 40), b1 = bankX(z), b2 = bankX(z2); strip(b1 + 15, z, b2 + 15, z2, 10); strip(b1 - RIVER_W - 15, z, b2 - RIVER_W - 15, z2, 10); }
    add(geo(L), decal(new THREE.MeshStandardMaterial({ color: '#4b4a48', roughness: .92, side: THREE.DoubleSide }), 8)); // (the trees are planted with the city's, below)
  }
  const dm = new THREE.Object3D(), inst = (g, mat, list, fn, shadow = true) => { const im = new THREE.InstancedMesh(g, mat, list.length); list.forEach((e, i) => { fn(e, i, im); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); }); im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; };
  // the same, split into 350 m squares so that only what is near the camera is drawn; key(e) gives an item's [x, z]
  const instC = (g, mat, list, fn, key, shadow = true) => { const cells = new Map(); let last = null; list.forEach((e, i) => { const q = key(e); if (q) last = Math.floor(q[0] / 350) + ',' + Math.floor(q[1] / 350); (cells.get(last) || cells.set(last, []).get(last)).push([e, i]); });
    for (const l of cells.values()) { const im = new THREE.InstancedMesh(g, mat, l.length); l.forEach(([e, i], j) => { fn(e, j, im); dm.updateMatrix(); im.setMatrixAt(j, dm.matrix); }); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); } };
  const tankG = new THREE.CylinderGeometry(.9, .9, 1.7, 6).translate(0, .85, 0), tankF = e => { dm.position.set(e[0], e[1], e[2]); dm.rotation.set(0, 0, 0); dm.scale.setScalar(1); };
  inst(tankG, M.dark, tanks, tankF, false);
  if (gtk.length) { const im = inst(tankG, M.dark, gtk, tankF, false); im.frustumCulled = true; im.computeBoundingSphere(); } // the north's, culled when out of view

  // ── trees: Maidan, avenues, gardens
  const mb = MAIDAN.reduce((b, p) => [Math.min(b[0], p[0]), Math.max(b[1], p[0]), Math.min(b[2], p[1]), Math.max(b[3], p[1])], [1e9, -1e9, 1e9, -1e9]);
  for (let i = 0; i < 900; i++) { const x = rr(mb[0], mb[1]), z = rr(mb[2], mb[3]); if (inPoly(MAIDAN, x, z) && nearestRoad(x, z).d > 4 && !inClear(x, z, 3)) trees.push([x, z, rr(.9, 1.5)]); }
  const lamps = [];
  for (const r of ROADS) for (let i = 0; i < r.p.length - 1; i++) {
    const a = r.p[i], b = r.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
    for (let s = 10, j = 0; s < L - 6; s += 19, j++) for (const sd of [-1, 1]) {
      const lampHere = (j % 2 === 0) && sd === (j % 4 ? 1 : -1), o = r.w / 2 + (lampHere ? 1.3 : 2.4), x = a[0] + tx * s + tz * sd * o, z = a[1] + tz * s - tx * sd * o;
      if (nearestRoad(x, z).d < 1 || x < bankX(z) + 3) continue;
      if (lampHere) lamps.push([x, z, Math.atan2(-tx * sd, -tz * sd)]);
      else if (r.w >= 14 && R() < .5 && !inClear(x, z, 0)) trees.push([x, z, rr(.7, 1)]);
    }
  }
  // a tree on a later landmark's ground (keeps: Nandan) is moved behind it, not dropped, so the count below stays the same
  for (const t of trees) for (const k of keeps) {
    const dx = t[0] - k.x, dz = t[1] - k.z, lx = dx * k.c - dz * k.s, lz = dx * k.s + dz * k.c;
    if (Math.abs(lx) < k.hw + 2 && Math.abs(lz) < k.hd + 2) { const bz = -k.hd - 4 - Math.abs(lx) % 3; t[0] = k.x + lx * k.c + bz * k.s; t[1] = k.z - lx * k.s + bz * k.c; }
  }
  // trees by species (trees.js). The old three-blob trees drew random numbers from the city's seeded sequence:
  // draw exactly as many here (per tree: trunk turn, 2 × 4 for the side blobs, then 3 blob turns and a colour test that
  // picks a green only when the tree was not a flame tree), so everything built after this stays where it was.
  for (let i = 0; i < trees.length * 9; i++) R();
  for (let i = 0; i < trees.length; i++) { R(); if (R() >= .06) R(); R(); R(); }
  plantTrees(scene, trees.concat(gtr, ftrees), isLite()); // (and the gardens' flowering trees, gardens.js) // the lane trees of the north added only here: the draws above count the city's own anims.push(t => { TREE_T.value = t; });
  const lg = mergeGeometries([new THREE.CylinderGeometry(.09, .13, 7.5, 6).translate(0, 3.75, 0), new THREE.BoxGeometry(2.2, .12, .12).translate(1, 7.4, 0), new THREE.BoxGeometry(.9, .16, .36).translate(2.1, 7.3, 0)]);
  POLES.list = lamps.map(l => ({ x: l[0], z: l[1], down: false }));
  POLES.im = inst(lg, M.P.tin, lamps, e => { dm.position.set(e[0], 0, e[1]); dm.rotation.set(0, e[2], 0); dm.scale.setScalar(1); }, false);
  // the lamps are on at dusk: a glowing head on each, and a warm pool on the road beneath
  POLES.head = inst(new THREE.BoxGeometry(.78, .06, .28).translate(2.1, 7.2, 0), new THREE.MeshStandardMaterial({ color: '#fff1c8', emissive: '#ffd58a', emissiveIntensity: 9 }), lamps, e => { dm.position.set(e[0], 0, e[1]); dm.rotation.set(0, e[2], 0); }, false);
  { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,196,120,.4)'); gr.addColorStop(.4, 'rgba(255,170,90,.14)'); gr.addColorStop(1, 'rgba(255,150,70,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
    POLES.glow = inst(new THREE.PlaneGeometry(17, 17).rotateX(-PI / 2).translate(2.1, .05, 0), pm, lamps, e => { dm.position.set(e[0], 0, e[1]); dm.rotation.set(0, e[2], 0); }, false); POLES.glow.receiveShadow = false; POLES.glow.renderOrder = 90; }
  // high evening cloud, lit from the west
  if (T.grainN) { const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
    for (let i = 0; i < 230; i++) { const x = R() * S, y = R() * S, rx = 24 + R() * 120, ry = rx * rr(.14, .4), w = Math.hypot(x - S / 2, y - S / 2) / (S / 2), a = Math.max(0, 1 - w * 1.25) * rr(.05, .2); if (a <= 0) continue;
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); const lit = R() < .55; gr.addColorStop(0, lit ? `rgba(255,222,190,${a})` : `rgba(150,128,150,${a})`); gr.addColorStop(1, lit ? 'rgba(255,200,160,0)' : 'rgba(140,120,150,0)');
      g.save(); g.translate(x, y); g.rotate(rr(-.25, .25)); g.scale(rx, ry); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const cm = new THREE.Mesh(new THREE.CircleGeometry(11000, 48).rotateX(PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
    cm.position.y = 2600; cm.userData.noAO = true; cm.renderOrder = -1; cm.frustumCulled = false; scene.add(cm); world_clouds = cm; }

  const wb = M.water.bumpMap;
  const hd = houseDetail(scene, HS, isLite(), { poles: POLES.list, road: nearestRoad }); // (the lamp posts and roads: for the wires)
  return { update(t, p) { hd.update(p); wb.offset.set(t * .004, t * .011); if (world_clouds) { if (p) world_clouds.position.set(p.x, 2600, p.z); world_clouds.rotation.y = t * .0015; } }, water, clouds: world_clouds };
}
