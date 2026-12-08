import * as THREE from 'three';
import { FAC, rng, FONT } from './kit.js';

// ── the filler houses in 3D (world.js draws their walls as textured quads; this puts the depth on them)
// Old Kolkata houses: a sunshade (chajja) over every painted window, a cast-iron balcony wherever the painting has one, a string
// course at each floor, the cornice, a parapet with its coping, now and then an air conditioner; shop awnings over the ground
// floor; the offices' long sunshade fins; a stair head on the roof. Everything is placed from the house's own position (rng), never
// R(), so the city does not move. It all stands above head height or on the roof, so the houses' colliders stay right.
// Drawn instanced, one set per CELL metres square, only the squares near the camera (NEAR, phones less).
const CELL = 160, BASE = ['#d6b46c', '#c79183', '#c4c2b6', '#93a4ad', '#b5c4a0', '#dbd5c5'].map(c => new THREE.Color(c));
const CREAM = new THREE.Color('#ece5d3'), AWN = ['#2f5f9a', '#2c7a5a', '#c2512a', '#d9a531', '#7a3b2c', '#3d6e8f', '#8a8f6a', '#b23a32'].map(c => new THREE.Color(c));
const OLD = st => st < 2 || st > 3;

// rooftop hoardings: eight made-up local advertisers (no real brands) in one atlas, 2 across and 4 down, 512 × 256 each
const ADS = [
  ['রূপসী শাড়ি', 'RUPOSHI SAREE HOUSE', 'বিয়ের বেনারসি · তাঁত · জামদানি', ['#a0124f', '#e0407a'], '#ffe7a3'],
  ['সোনার বাংলা জুয়েলার্স', 'PURE GOLD SINCE 1961', 'বৌবাজার · গড়িয়াহাট', ['#5a0d12', '#9c2a22'], '#f2c75c'],
  ['দার্জিলিং গোল্ড চা', 'DARJEELING GOLD TEA', 'এক কাপেই সকাল', ['#0f4a2c', '#2f8a4e'], '#fff3c4'],
  ['মা দুর্গা সিমেন্ট', 'DURGA CEMENT', 'শক্ত ভিত, নিশ্চিন্ত ঘর', ['#3b3f46', '#6d747e'], '#ff9a2e'],
  ['নবরূপ নারকেল তেল', 'NABARUP COCONUT OIL', 'ঘন কালো চুলের যত্নে', ['#0d3f78', '#2a7fc9'], '#ffffff'],
  ['মিষ্টিমুখ', 'ROSOGOLLA · SANDESH · DOI', 'সেই ১৯৫২ থেকে', ['#f6e7c8', '#f1d39a'], '#b3261e'],
  ['জয় মোবাইল', 'RECHARGE · REPAIR · 5G', 'কলেজ স্ট্রিট মোড়ে', ['#c8171d', '#f04a2a'], '#ffe04a'],
  ['আকাশকুসুম', 'NOW SHOWING · NANDAN', 'একটি নতুন বাংলা ছবি', ['#1d1235', '#5a2d82'], '#f7d36b'],
];
function adAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  ADS.forEach(([bn, en, tag, [c0, c1], ink], i) => {
    const x = (i % 2) * 512, y = ((i / 2) | 0) * 256, gr = g.createLinearGradient(x, y, x + 512, y + 256); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip(); g.fillStyle = gr; g.fillRect(x, y, 512, 256);
    g.globalAlpha = .18; g.fillStyle = ink; g.beginPath(); g.arc(x + 430, y + 70, 120, 0, 7); g.fill(); g.globalAlpha = 1; // a big soft disc behind
    g.textAlign = 'left'; g.textBaseline = 'middle';
    const fit = (t, px, max, w) => { g.font = `${w} ${px}px ${FONT}`; while (g.measureText(t).width > max && px > 10) { px--; g.font = `${w} ${px}px ${FONT}`; } };
    g.fillStyle = 'rgba(0,0,0,.35)'; fit(bn, 78, 470, 800); g.fillText(bn, x + 24, y + 86); g.fillStyle = ink; g.fillText(bn, x + 21, y + 82);
    fit(en, 34, 470, 800); g.fillStyle = ink; g.globalAlpha = .92; g.fillText(en, x + 22, y + 156); g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y + 196, 512, 60); fit(tag, 28, 470, 600); g.fillStyle = '#fff'; g.fillText(tag, x + 22, y + 226);
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, 504, 248); // the frame's white edge
    for (let k = 0; k < 6; k++) { const sx = x + Math.random() * 500, gg = g.createLinearGradient(0, y, 0, y + 256); gg.addColorStop(0, 'rgba(40,30,20,.0)'); gg.addColorStop(1, 'rgba(40,30,20,.22)'); g.fillStyle = gg; g.fillRect(sx, y, 6 + Math.random() * 18, 256); } // rain streaks
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// one sagging wire from a to b ([x, y, z]), a thin cross of two ribbons per piece (seen from below and from the side), into o
function wire(o, a, b, sag, w = .035) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.min(9, Math.ceil(L / 3))), P = [];
  for (let i = 0; i <= n; i++) { const t = i / n; P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
  for (let i = 0; i < n; i++) { const p = P[i], q = P[i + 1], dx = q[0] - p[0], dz = q[2] - p[2], hl = Math.hypot(dx, dz) || 1, hx = -dz / hl * w / 2, hz = dx / hl * w / 2;
    for (const [ox, oy, oz] of [[hx, 0, hz], [0, w / 2, 0]]) o.push(p[0] - ox, p[1] - oy, p[2] - oz, q[0] - ox, q[1] - oy, q[2] - oz, q[0] + ox, q[1] + oy, q[2] + oz, p[0] - ox, p[1] - oy, p[2] - oz, q[0] + ox, q[1] + oy, q[2] + oz, p[0] + ox, p[1] + oy, p[2] + oz); }
}

function railTex() { // cast-iron railing: top and bottom rails, bars, a band of rings; transparent between
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#1d2621'; g.strokeStyle = '#1d2621';
  g.fillRect(0, 0, 256, 10); g.fillRect(0, 118, 256, 10); g.fillRect(0, 92, 256, 4); // handrail, bottom rail, the band's rail
  for (let x = 4; x < 256; x += 16) g.fillRect(x, 8, 4, 112); // bars
  g.lineWidth = 3; for (let x = 12; x < 256; x += 32) { g.beginPath(); g.arc(x + 8, 104, 7, 0, 7); g.stroke(); } // rings between the lower rails
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function awnTex() { // a tarpaulin: soft folds down the slope, a scalloped valance at the bottom of the texture
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  for (let x = 0; x < 128; x++) { const v = 205 + Math.sin(x / 128 * Math.PI * 6) * 28 + (Math.sin(x * 1.7) * 6); g.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; g.fillRect(x, 0, 1, 96); }
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 96, 128, 32); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 96, 128, 3);
  g.clearRect(0, 120, 128, 8); g.fillStyle = '#f2f2f2'; for (let x = 0; x < 128; x += 16) { g.beginPath(); g.arc(x + 8, 120, 8, 0, Math.PI); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// unit shapes: origin at the bottom of the wall's face, x along the wall (centred), y up, z out from the wall
function unitBox() { // a box 1 × 1 × 1 sitting against the wall; darker underneath, so ledges read from the street
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, .5), p = g.attributes.position, n = g.attributes.normal, col = [];
  for (let i = 0; i < p.count; i++) { const ny = n.getY(i), v = ny < -.5 ? .55 : ny > .5 ? 1.08 : .86 + p.getY(i) * .1; col.push(v, v, v); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.deleteAttribute('uv'); return g;
}
function unitRail() { // the railing's front and two sides (1 wide, 1 out, 1 tall), the texture's u in metres-ish
  const p = [], u = [], q = (ax, az, bx, bz, u1) => { p.push(ax, 0, az, bx, 0, bz, bx, 1, bz, ax, 0, az, bx, 1, bz, ax, 1, az); u.push(0, 0, u1, 0, u1, 1, 0, 0, u1, 1, 0, 1); };
  q(-.5, 1, .5, 1, 4); q(-.5, 0, -.5, 1, 1.4); q(.5, 1, .5, 0, 1.4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g;
}
function unitAwning() { // sloping down and out from the wall (y 1 → 0 over z 0 → 1), a valance hanging at the front, closed sides
  const p = [], u = [], v = (x, y, z, uu, cf) => { p.push(x, y, z); u.push(uu, 1 - cf); }; // cf: down the canvas (0 top)
  const quad = (A, B, C, D) => { for (const P of [A, B, C, A, C, D]) v(...P); };
  quad([-.5, 1, 0, 0, 0], [.5, 1, 0, 2, 0], [.5, 0, 1, 2, .74], [-.5, 0, 1, 0, .74]); // the slope
  quad([-.5, 0, 1, 0, .75], [.5, 0, 1, 2, .75], [.5, -.35, 1, 2, 1], [-.5, -.35, 1, 0, 1]); // the valance
  for (const s of [-.5, .5]) for (const P of [[s, 1, 0, 0, .3], [s, 0, 1, .4, .3], [s, 0, 0, 0, .1]]) v(...P); // the cheeks
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g;
}

export const HOUSES = []; // (for tests)
export function houseDetail(scene, houses, lite, { poles = [], road = null } = {}) {
  HOUSES.push(...houses); if (/hd=0/.test(location.search)) return { update() {} }; // ?hd=0: without (budget comparisons)
  // two ranges: what shapes the house from afar (string courses, cornice, parapet, fins, stair head) and what is seen close
  // (window hoods, balconies, air conditioners, awnings). A square's detail is built when the camera comes within range and
  // thrown away when it leaves, so only the near city's is ever in memory
  const RANGE = { far: lite ? 240 : 450, near: lite ? 110 : 200 };
  const G = { box: unitBox(), rail: unitRail(), awn: unitAwning() };
  const MAT = {
    box: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }),
    rail: new THREE.MeshStandardMaterial({ map: railTex(), alphaTest: .5, side: THREE.DoubleSide, roughness: .55, metalness: .5 }),
    awn: new THREE.MeshStandardMaterial({ map: awnTex(), side: THREE.DoubleSide, roughness: .85, alphaTest: .5 }),
    cable: new THREE.MeshBasicMaterial({ color: '#121212', side: THREE.DoubleSide }),
    ad: null, // made at the first build, once the sign font has loaded
  };
  G.ad = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
  const adMat = () => { const t = adAtlas(), m = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .45, roughness: .7 }); // lit by its lamps at dusk
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAd;').replace('#include <uv_vertex>', `#include <uv_vertex>
      vec2 kAd = vec2(mod(aAd, 2.) * .5, .75 - floor(aAd / 2.) * .25); vMapUv = vMapUv * vec2(.5, .25) + kAd; vEmissiveMapUv = vMapUv;`); };
    m.customProgramCacheKey = () => 'kkad'; return m; };
  const STEEL = new THREE.Color(.22, .23, .24);
  // lamp posts by square, for the wires to them
  const pgrid = new Map(); for (const pl of poles) { const k = Math.floor(pl.x / 40) + ',' + Math.floor(pl.z / 40); (pgrid.get(k) || pgrid.set(k, []).get(k)).push(pl); }
  const nearPoles = (x, z, nx, nz) => { const out = []; for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) for (const pl of pgrid.get((Math.floor(x / 40) + gx) + ',' + (Math.floor(z / 40) + gz)) || []) {
    const dx = pl.x - x, dz = pl.z - z, d = Math.hypot(dx, dz); if (d < 28 && dx * nx + dz * nz > 1.5) out.push([d, pl]); } return out.sort((a, b) => a[0] - b[0]).map(e => e[1]); };
  const cells = new Map();
  for (const H of houses) { const k = Math.floor(H.x / CELL) + ',' + Math.floor(H.z / CELL); let c = cells.get(k);
    if (!c) cells.set(k, c = { x: (Math.floor(H.x / CELL) + .5) * CELL, z: (Math.floor(H.z / CELL) + .5) * CELL, houses: [], far: null, near: null }); c.houses.push(H); }
  const tmp = new THREE.Color(), AC = new THREE.Color(.86, .87, .85);
  // neighbours overlap, some almost entirely: the stretches of each wall inside another house ([t0, t1] along it, and that house's
  // height) get no detail below that height, or it would poke out through the other's walls
  const GR = 40, grid = new Map();
  for (const H of houses) { const r = Math.hypot(H.w, H.d) / 2, cs = Math.cos(H.rot), sn = Math.sin(H.rot); Object.assign(H, { r, cs, sn });
    for (let gx = Math.floor((H.x - r) / GR); gx <= Math.floor((H.x + r) / GR); gx++) for (let gz = Math.floor((H.z - r) / GR); gz <= Math.floor((H.z + r) / GR); gz++) { const k = gx + ',' + gz; (grid.get(k) || grid.set(k, []).get(k)).push(H); } }
  function covers(H, W, ux, uz, nx, nz, L) {
    const out = [], seen = new Set(), px = W.a[0] + nx * .05, pz = W.a[1] + nz * .05;
    for (const t of [0, .25, .5, .75, 1]) for (const O of grid.get(Math.floor((W.a[0] + ux * L * t) / GR) + ',' + Math.floor((W.a[1] + uz * L * t) / GR)) || []) {
      if (O === H || seen.has(O)) continue; seen.add(O);
      const dx = px - O.x, dz = pz - O.z, ox = dx * O.cs - dz * O.sn, oz = dx * O.sn + dz * O.cs, vx = ux * O.cs - uz * O.sn, vz = ux * O.sn + uz * O.cs;
      let t0 = 0, t1 = L; // clip the wall's line to O's rectangle, in O's frame
      for (const [o, v, h] of [[ox, vx, O.w / 2], [oz, vz, O.d / 2]]) {
        if (Math.abs(v) < 1e-6) { if (Math.abs(o) >= h) { t0 = 1; t1 = 0; } continue; }
        const a = (-h - o) / v, b = (h - o) / v; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (t1 - t0 > .05) out.push([t0, t1, O.h]);
    }
    return out;
  }
  const hidden = (cv, t, y) => cv.some(c => c[2] > y && t > c[0] - .3 && t < c[1] + .3);
  const open = (cv, y, L) => { let s = [[0, L]]; // the stretches of [0, L] not covered below height y
    for (const c of cv) if (c[2] > y) s = s.flatMap(([a, b]) => c[1] <= a || c[0] >= b ? [[a, b]] : [[a, c[0]], [c[1], b]].filter(([p, q]) => q - p > .4)); return s; };

  // a wall that faces a street close by (its distance to the road's centre line), worked out once
  function street(H, W) {
    if (W.st !== undefined || !road) return W.st || null;
    const ex = W.b[0] - W.a[0], ez = W.b[1] - W.a[1], L = Math.hypot(ex, ez), ux = ex / L, uz = ez / L, nx = -uz, nz = ux, mx = (W.a[0] + W.b[0]) / 2, mz = (W.a[1] + W.b[1]) / 2;
    const r = road(mx + nx * 3, mz + nz * 3), dx = r.qx - mx, dz = r.qz - mz, d = Math.hypot(dx, dz);
    return W.st = dx * nx + dz * nz > d * .7 && d - r.s.w / 2 < 11 ? { L, ux, uz, nx, nz, d, ry: Math.atan2(nx, nz), cv: covers(H, W, ux, uz, nx, nz, L) } : null;
  }
  // the front of the house across the street from (x, z), looking along n: [x, z, its height], or null if there is none
  function across(H, x, z, nx, nz, d) {
    for (let s = 2 * d - 8; s < 2 * d + 10; s += .5) { const px = x + nx * s, pz = z + nz * s;
      for (const O of grid.get(Math.floor(px / GR) + ',' + Math.floor(pz / GR)) || []) { if (O === H) continue; const dx = px - O.x, dz = pz - O.z;
        if (Math.abs(dx * O.cs - dz * O.sn) < O.w / 2 && Math.abs(dx * O.sn + dz * O.cs) < O.d / 2) return [px - nx * .6, pz - nz * .6, O.h]; } }
    return null;
  }

  // one house's items of one range into out: kind → [x, y, z (a point on the wall), turn, size along, up, out, r, g, b, …].
  // Every random draw happens whichever range is asked for, so both agree
  function gen(H, want, out) {
    const put = (tier, kind, x, y, z, ry, sx, sy, sz, col) => { if (tier === want) out[kind].push(x, y, z, ry, sx, sy, sz, col.r, col.g, col.b); };
    const q = rng((Math.round(H.x * 13.7) * 73856093 ^ Math.round(H.z * 7.3) * 19349663) | 0), old = OLD(H.st);
    const wall = BASE[H.st].clone().multiply(tmp.setRGB(...H.col)), trim = old ? wall.clone().lerp(CREAM, .55) : wall.clone().lerp(CREAM, .3);
    const fh = (H.h - 3.3) / Math.max(1, H.f - 1), info = FAC[H.st];
    for (const W of H.walls) {
      const ex = W.b[0] - W.a[0], ez = W.b[1] - W.a[1], L = Math.hypot(ex, ez), ux = ex / L, uz = ez / L, nx = -uz, nz = ux, ry = Math.atan2(nx, nz), bw = L / W.bays;
      const at = j => [W.a[0] + ux * (j + .5) * bw, W.a[1] + uz * (j + .5) * bw], cv = covers(H, W, ux, uz, nx, nz, L);
      // a ledge the length of the wall (ext: how far past the corners), in pieces where another house hides it; o: out from the face
      const run = (tier, y, ext, sy, sz, col, o = 0, cy = y) => { for (const [p, q2] of open(cv, cy, L)) { const a = p === 0 ? -ext / 2 : p, b = q2 === L ? L + ext / 2 : q2, m = (a + b) / 2;
        put(tier, 'box', W.a[0] + ux * m + nx * o, y, W.a[1] + uz * m + nz * o, ry, b - a, sy, sz, col); } };
      // the ground floor's shops: a deeper ledge over the signboards all along, an awning over some
      run('far', 3.18, .3, .2, .3, trim);
      for (let j = 0; j < W.bays; j++) if (q() < (H.st === 3 ? .25 : .5)) { const [x, z] = at(j); if (!hidden(cv, (j + .5) * bw, 2)) put('near', 'awn', x, 2.15, z, ry, bw * (.8 + q() * .12), .38, .85 + q() * .35, AWN[(q() * AWN.length) | 0]); }
      if (old) {
        for (let k = 0; k < H.f - 1; k++) {
          const y0 = 3.3 + k * fh;
          run('far', y0 + .3, .28, .15, .12, trim); // string course
          for (let j = 0; j < W.bays; j++) {
            const cell = info[(3 - (k % 4)) * 4 + ((W.u0 + j) % 4)], [x, z] = at(j), hid = hidden(cv, (j + .5) * bw, y0);
            if (hid) continue;
            put('near', 'box', x, y0 + .885 * fh, z, ry, .56 * bw, .07, .4, trim); // the chajja over the window
            if (cell.balc) { put('near', 'box', x, y0 + .19 * fh - .1, z, ry, .72 * bw, .1, .72, trim); put('near', 'rail', x, y0 + .19 * fh, z, ry, .72 * bw - .04, .95, .7, trim); }
            else if (!cell.open && q() < .06) { const [ax, az] = at(j + (q() < .5 ? -1 : 1) * .36); put('near', 'box', ax, y0 + .3 * fh, az, ry, .78, .52, .3, AC); }
          }
        }
        run('far', H.h - .34, .5, .34, .36, trim); // cornice
      } else if (H.st === 2) { // the office block's sunshade fins, one at each floor's window heads
        for (let k = 0; k < H.f - 1; k++) run('far', 3.3 + k * fh + .82 * fh, .1, .1, .6, trim);
      }
      // the parapet on the roof's edge (standing inward from the wall's face), and its coping
      const ph = H.st === 3 ? 1.1 : .9;
      run('far', H.h, 0, ph, .2, H.st === 3 ? trim : wall, -.2, H.h - 1.5); run('far', H.h + ph, .1, .07, .33, trim, -.25, H.h - 1.5); // (not over a neighbour's roof that is about as high)
    }
    if (H.st !== 3 && q() < .75) { // a stair head on a corner of the roof (the unit box stands out from its origin: start it half its depth back)
      const cs = Math.cos(H.rot), sn = Math.sin(H.rot), lx = (q() < .5 ? -1 : 1) * (H.w / 2 - 2.4), lz = (q() < .5 ? -1 : 1) * (H.d / 2 - 2.6) - 1.6;
      put('far', 'box', H.x + lx * cs + lz * sn, H.h, H.z - lx * sn + lz * cs, H.rot, 2.6, 2.7, 3.2, wall);
    }
    // ── the street's wiring and, on some, a hoarding: from their own random numbers, so everything above stays as it was
    const q2 = rng((Math.round(H.x * 7.1) * 83492791 ^ Math.round(H.z * 11.9) * 2654435761) | 0); let board = H.st !== 3 && H.f >= 3 && q2() < .16;
    for (const W of H.walls) {
      const S = street(H, W); if (!S) continue; const { L, ux, uz, nx, nz, cv, ry } = S, P = t => [W.a[0] + ux * t, W.a[1] + uz * t], wr = want === 'near';
      for (let j = 0, nb = 2 + (q2() * 3 | 0); j < nb; j++) { const y = 4.7 + q2() * 1.3, o = .12 + j * .07, sp = 4 + q2() * 3, sg = .12 + q2() * .25; // a bundle along the front, hooked every few metres
        for (const [a, b] of open(cv, y, L)) for (let t = a; t < b - .5; t += sp) { const [x0, z0] = P(t), [x1, z1] = P(Math.min(b, t + sp)); if (wr) wire(out.cable, [x0 + nx * o, y, z0 + nz * o], [x1 + nx * o, y, z1 + nz * o], sg); } }
      for (const pl of nearPoles(...P(L / 2), nx, nz).slice(0, q2() < .5 ? 2 : 1)) { const t = q2() * L, y = 5.4 + q2() * 1.2, sg = .4 + q2() * .7; // drops to the lamp posts
        if (wr && !hidden(cv, t, 7)) { const [x, z] = P(t); wire(out.cable, [x + nx * .1, y, z + nz * .1], [pl.x, 7.25, pl.z], Math.min(y - 5.2, sg)); } }
      if (q2() < .45) { const t = (.15 + q2() * .7) * L, y = 5.6 + q2() * 1.4, k = 1 + (q2() * 3 | 0), sg = .5 + q2() * .9; // over the street to the house opposite
        if (wr && !hidden(cv, t, 7)) { const [x, z] = P(t), T = across(H, x, z, nx, nz, S.d); if (T && T[2] > y + 1) for (let i = 0; i < k; i++) wire(out.cable, [x + nx * .1, y + i * .12, z + nz * .1], [T[0], y + .3 + i * .1, T[1]], Math.min(y - 5.2, sg + i * .1)); } }
      if (board && L > 9 && H.h > 9 && !hidden(cv, L / 2, H.h)) { // the hoarding on the roof over the street, up on a steel frame, facing it
        board = false; const bw2 = Math.min(11, L - 2), bh = bw2 / 2.1, y0 = H.h + 1.5, [x, z] = P(L / 2), bx = x - nx * 1.6, bz = z - nz * 1.6, ad = (q2() * ADS.length) | 0;
        if (want === 'far') out.ad.push(bx + nx * .02, y0, bz + nz * .02, ry, bw2, bh, 1, ad, 0, 0);
        put('far', 'box', bx - nx * .15, y0 - .05, bz - nz * .15, ry, bw2 + .2, bh + .12, .15, STEEL); // its back
        for (const f of [-.42, 0, .42]) put('far', 'box', bx + ux * f * bw2 - nx * .34, H.h, bz + uz * f * bw2 - nz * .34, ry, .16, y0 - H.h + bh * .85, .16, STEEL); // legs and their braces
        put('far', 'box', bx, y0 - .12, bz, ry, bw2, .06, .7, STEEL); // the walkway along the bottom
        for (const f of [-.33, 0, .33]) put('far', 'box', bx + ux * f * bw2, y0 + bh + .04, bz + uz * f * bw2, ry, .45, .09, .85, STEEL); // its lamps on arms
      }
    }
  }

  const dm = new THREE.Object3D(), col = new THREE.Color(), drop = function () { this.array = null; }, keep = /keepgeo/.test(location.search);
  function build(c, tier) {
    const out = { box: [], rail: [], awn: [], ad: [], cable: [] }, grp = new THREE.Group(); for (const H of c.houses) gen(H, tier, out);
    if (out.cable.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.cable, 3)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, MAT.cable); m.name = 'house:cable'; grp.add(m); }
    delete out.cable;
    if (out.ad.length) { MAT.ad ||= adMat(); const n = out.ad.length / 10, g = G.ad.clone(), at = new Float32Array(n); for (let i = 0; i < n; i++) at[i] = out.ad[i * 10 + 7]; g.setAttribute('aAd', new THREE.InstancedBufferAttribute(at, 1));
      const im = new THREE.InstancedMesh(g, MAT.ad, n); im.name = 'house:ad'; im.userData.own = true;
      for (let i = 0; i < n; i++) { const o = i * 10; dm.position.set(out.ad[o], out.ad[o + 1], out.ad[o + 2]); dm.rotation.set(0, out.ad[o + 3], 0); dm.scale.set(out.ad[o + 4], out.ad[o + 5], 1); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); }
      im.castShadow = !lite; im.computeBoundingSphere(); grp.add(im); }
    delete out.ad;
    for (const kind in out) {
      const a = out[kind], n = a.length / 10; if (!n) continue;
      const im = new THREE.InstancedMesh(G[kind], MAT[kind], n); im.name = 'house:' + kind;
      for (let i = 0; i < n; i++) { const o = i * 10; dm.position.set(a[o], a[o + 1], a[o + 2]); dm.rotation.set(0, a[o + 3], 0); dm.scale.set(a[o + 4], a[o + 5], a[o + 6]); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, col.setRGB(a[o + 7], a[o + 8], a[o + 9])); }
      im.castShadow = !lite && kind !== 'rail'; im.receiveShadow = true; im.computeBoundingSphere(); grp.add(im);
      if (!keep) for (const at of [im.instanceMatrix, im.instanceColor]) at.onUpload(drop); // the memory copies go once on the card
    }
    scene.add(grp); c[tier] = grp;
  }
  function free(c, tier) { const g = c[tier]; scene.remove(g); for (const m of g.children) { if (m.isInstancedMesh) m.dispose(); if (!m.isInstancedMesh || m.userData.own) m.geometry.dispose(); } c[tier] = null; }

  let lx = 1e9, lz = 1e9, first = true; const todo = [];
  return {
    cells,
    update(p) { // near squares are built (a few a frame, nearest first; all at once the first time), far ones freed
      if (p && Math.hypot(p.x - lx, p.z - lz) >= 8) { lx = p.x; lz = p.z; todo.length = 0;
        for (const c of cells.values()) { const d = Math.hypot(c.x - p.x, c.z - p.z);
          for (const t of ['far', 'near']) { const r = RANGE[t] + CELL * .71; if (d < r) { if (!c[t]) todo.push([d, c, t]); } else if (c[t] && d > r + 40) free(c, t); } }
        todo.sort((a, b) => b[0] - a[0]); }
      for (let n = first ? 1e9 : 1; n > 0 && todo.length; n--) { const [, c, t] = todo.pop(); if (!c[t]) build(c, t); }
      first = false;
    },
  };
}
