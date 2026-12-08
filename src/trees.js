import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lean } from './kit.js';
import { addCirc, late } from './collide.js';

// Kolkata's trees, by species: the rain tree (shirish) that shades the Maidan, krishnachura (red) and radhachura (yellow)
// in flower, the banyan with its hanging roots, the tall narrow debdaru that lines avenues and compounds, and coconut palms.
// Every species is one geometry (trunk, limbs, leaf clumps, leaf-cluster cards) with one shared texture atlas and material,
// instanced per 350 m square, so a species costs one draw call per square. Phones get coarser clumps and fewer cards.
// Layout and looks use their own random numbers (rng), so the city's seeded sequence R() is untouched.

const PI = Math.PI, TAU = PI * 2;
export const TREE_T = { value: 0 }; // wind clock

// ── texture atlas: top half leaf dapple (tiled twice across), bottom-left a leaf cluster with alpha, then bark and a palm frond
function atlas(S) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), q = rng(911), H = S / 2;
  const leaf = (x, y, l, a, sz, al = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgba(${l},${Math.min(255, l * 1.04 | 0)},${l * .86 | 0},${al})`; g.beginPath(); g.ellipse(0, 0, sz, sz * .45, 0, 0, TAU); g.fill(); g.restore(); };
  // leaf dapple: a seamless tile of overlapping leaves over dark gaps (grey: each tree tints it)
  const T = H; g.fillStyle = '#5a5a52'; g.fillRect(0, 0, S, H);
  const n = S > 256 ? 1700 : 850, sz = S / 120;
  for (let i = 0; i < n; i++) { const x = q() * T, y = q() * T, l = 115 + q() * 135 | 0, a = q() * PI, s = sz * (.6 + q() * .8);
    for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) if (y + dy > -10 && y + dy < T + 10) leaf(x + dx, y + dy, l, a, s); }
  g.drawImage(c, 0, 0, T, T, T, 0, T, T); // the second copy, so a wrapped seam still lands on leaves
  // leaf cluster card: dense in the middle, thinning to single leaves at the edge
  g.clearRect(0, H, H, H);
  for (let i = 0; i < (S > 256 ? 900 : 450); i++) { const r = Math.sqrt(q()) * H * .47, a = q() * TAU, x = H / 2 + Math.cos(a) * r, y = H + H / 2 + Math.sin(a) * r * .9;
    if (q() < r / (H * .47) * .55) continue; leaf(x, y, 90 + q() * 160 | 0, a + (q() - .5), sz * (.8 + q() * .7)); }
  g.strokeStyle = 'rgba(60,45,30,.8)'; g.lineWidth = Math.max(1, S / 400); for (let i = 0; i < 7; i++) { const a = q() * TAU; g.beginPath(); g.moveTo(H / 2, H * 1.5); g.lineTo(H / 2 + Math.cos(a) * H * .3, H * 1.5 + Math.sin(a) * H * .28); g.stroke(); }
  // bark: grey-brown with vertical fissures
  const bx = H, bw = S / 4; g.fillStyle = '#6e6152'; g.fillRect(bx, H, bw, H);
  for (let i = 0; i < 260; i++) { const x = bx + q() * bw, y = H + q() * H, l = q() < .5 ? 40 + q() * 40 : 120 + q() * 60 | 0; g.fillStyle = `rgba(${l},${l * .9 | 0},${l * .78 | 0},.55)`; g.fillRect(x, y, 1 + q() * 2, 6 + q() * 30); }
  // coconut frond: a rib with leaflets swept towards the tip, on transparent
  const fx = H + bw, fw = S / 8; g.clearRect(fx, H, S - fx, H);
  g.strokeStyle = '#d8d6b0'; g.lineWidth = Math.max(1.5, S / 260); g.beginPath(); g.moveTo(fx + fw / 2, S); g.lineTo(fx + fw / 2, H + 2); g.stroke();
  for (let y = S - 4; y > H + 4; y -= Math.max(1.5, S / 260)) { const t = (S - y) / H, L = fw * .49 * (1 - t * .6); g.lineWidth = Math.max(1.5, S / 200); g.strokeStyle = `rgb(${105 + q() * 55 | 0},${140 + q() * 55 | 0},${70 + q() * 35 | 0})`;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(fx + fw / 2, y); g.lineTo(fx + fw / 2 + s * L, y - L * .9); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// atlas regions in uv (flipY: canvas top is v = 1)
const LEAF = (u, v) => [u * .5, .505 + v * .49], CARD = (u, v) => [.01 + u * .48, .01 + v * .48], BARK = (u, v) => [.505 + u * .24, .01 + v * .48], FROND = (u, v) => [.753 + u * .119, .01 + v * .48];

// every part carries: position, normal, uv, color (shade), kk = (foliage 0|1, 1 where a flowering tree is green rather than in flower)
function finish(g, uvs, shade, kk) {
  const n = g.attributes.position.count, uv = new Float32Array(n * 2), col = new Float32Array(n * 3), k = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const [u, v] = uvs(i); uv[i * 2] = u; uv[i * 2 + 1] = v; const s = shade(i); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = s; const [a, b] = kk(i); k[i * 2] = a; k[i * 2 + 1] = b; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('kk', new THREE.BufferAttribute(k, 2));
  return g;
}
// a lumpy clump of leaves, wrapped once in the dapple
function clump(q, r, x, y, z, sy, det, flower) {
  let g = new THREE.IcosahedronGeometry(1, det); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const p = g.attributes.position, a = q() * 9, b = q() * 9, c = q() * 9;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), k = 1 + .2 * Math.sin(X * 4.1 + a) * Math.sin(Y * 3.7 + b) * Math.sin(Z * 4.9 + c) + .09 * Math.sin(X * 9 + Y * 7 + a); p.setXYZ(i, X * k * r, Y * k * r * sy, Z * k * r); }
  g.computeVertexNormals(); g = g.toNonIndexed(); const P = g.attributes.position, Nr = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { v.set(P.getX(i), P.getY(i) / sy, P.getZ(i)).normalize(); v.lerp(new THREE.Vector3(Nr.getX(i), Nr.getY(i), Nr.getZ(i)), .4).normalize(); Nr.setXYZ(i, v.x, v.y, v.z); } // soft, rounded light over the crown
  const us = new Float32Array(P.count); for (let i = 0; i < P.count; i++) us[i] = Math.atan2(P.getZ(i), P.getX(i)) / TAU + .5;
  for (let i = 0; i < P.count; i += 3) { const m = Math.max(us[i], us[i + 1], us[i + 2]); for (let j = 0; j < 3; j++) if (m - us[i + j] > .5) us[i + j] += 1; } // no smeared seam
  const ru = Math.max(2, Math.round(r * 2.4)); // leaves about 10 cm across: the dapple tiles, wrapped in the shader (kk.x = 2)
  finish(g, i => [us[i] * ru, (P.getY(i) / (r * sy) + 1) * ru * .45], i => .5 + .5 * Math.min(1, Math.max(0, P.getY(i) / (r * sy) * .6 + .45)),
    i => { if (!flower) return [2, 0]; const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i); return [2, Math.sin(X * 2.3 + a) * Math.sin(Z * 2.1 + b) + Y / (r * sy) * 1.3 > .15 ? 0 : 1]; });
  return g.translate(x, y, z);
}
// a limb from a to b, tapering
function limb(a, b, r0, r1, seg) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  let g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); const uv0 = g.attributes.uv; g = g.toNonIndexed(); const u = g.attributes.uv;
  return finish(g, i => BARK(u.getX(i), u.getY(i) * Math.min(1, L / 4)), i => .78, () => [0, 0]);
}
// a leaf-cluster card, both faces, its normals pointing out from the crown centre so it lights like the clumps
function card(q, x, y, z, s, cx, cy, cz, droop, flower) {
  let g = new THREE.PlaneGeometry(s, s); g.rotateX(-PI / 2 + (q() - .5) * 1.2 + droop); g.rotateY(q() * TAU); g.translate(x, y, z); g = g.toNonIndexed();
  const back = g.clone(), ix = back.attributes.position.array; for (let i = 0; i < ix.length; i += 9) for (let k = 0; k < 3; k++) { const t = ix[i + 3 + k]; ix[i + 3 + k] = ix[i + 6 + k]; ix[i + 6 + k] = t; }
  const bu = back.attributes.uv.array; for (let i = 0; i < bu.length; i += 6) for (let k = 0; k < 2; k++) { const t = bu[i + 2 + k]; bu[i + 2 + k] = bu[i + 4 + k]; bu[i + 4 + k] = t; }
  g = mergeGeometries([g, back]); const P = g.attributes.position, U = g.attributes.uv, N = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { v.set(P.getX(i) - cx, (P.getY(i) - cy) * 1.4, P.getZ(i) - cz).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  const fl = flower && q() < .6 ? 0 : 1;
  return finish(g, i => CARD(U.getX(i), U.getY(i)), i => .55 + .45 * Math.min(1, Math.max(0, (P.getY(i) - cy) * .3 + .6)), () => [1, flower ? fl : 0]);
}
// a coconut frond: a strip arching out and down from the crown
function frond(th, L, top) {
  const c = Math.cos(th), s = Math.sin(th), pos = [], uv = [], N = 8;
  const pt = (x, t) => { const w = 1.6 * (1 - t * .6), r = L * t * .92, h = L * (t * .5 - t * t * .78); return [top[0] + c * r - s * x * w, top[1] + h - Math.abs(x) * .25, top[2] + s * r + c * x * w]; };
  const tri = (...v) => { for (const [x, t] of v) { pos.push(...pt(x, t)); uv.push(x + .5, t); } };
  for (let j = 0; j < N; j++) for (const [x0, x1] of [[-.5, 0], [0, .5]]) { const t0 = j / N, t1 = (j + 1) / N, a = [x0, t0], b = [x1, t0], cc = [x1, t1], d = [x0, t1];
    tri(a, b, cc); tri(a, cc, d); tri(a, cc, b); tri(a, d, cc); } // both faces
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const Nn = g.attributes.normal; for (let i = 0; i < Nn.count; i++) if (Nn.getY(i) < 0) Nn.setXYZ(i, -Nn.getX(i), -Nn.getY(i), -Nn.getZ(i)); // lit from above on both faces
  return finish(g, i => FROND(uv[i * 2], uv[i * 2 + 1]), i => .62 + .38 * Math.min(1, Math.max(0, (pos[i * 3 + 1] - top[1]) * .5 + .8)), () => [1, 0]);
}

// ── the species, at scale 1 (an instance scale of 1 to 1.5 on the Maidan, .7 to 1 on avenues)
function species(lite) {
  const det = lite ? 0 : 1, q = rng(1234), out = {}, per = lite ? 2 : 6;
  // a clump with leaf-cluster cards scattered over its surface, sticking out past it: a ragged, leafy outline instead of a ball
  const leafy = (p, r, x, y, z, sy, flower, cx, cy, cz) => {
    p.push(clump(q, r * .92, x, y, z, sy, det, flower));
    for (let i = 0; i < per; i++) { const a = q() * TAU, e = q() * 1.6 - .5, d = r * (1 + q() * .3); p.push(card(q, x + Math.cos(a) * Math.cos(e) * d, y + Math.sin(e) * d * sy, z + Math.sin(a) * Math.cos(e) * d, r * (1 + q() * .5), cx, cy, cz, .1, flower)); }
  };
  const crown = (parts, n, cx, cy, cz, R, h, s, droop = 0, flower = false) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + q() * .6, r = R * (.75 + q() * .3); parts.push(card(q, cx + Math.cos(a) * r, cy + (q() - .4) * h, cz + Math.sin(a) * r, s * (.8 + q() * .4), cx, cy, cz, droop, flower)); } };
  // rain tree: a short trunk forking into spreading limbs under a broad, flat-topped umbrella
  const umbrella = flower => {
    const p = [limb([0, 0, 0], [0, 2.1, 0], .4, .3, 7)];
    const fs = flower ? .85 : 1;
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4 + q() * .4; p.push(limb([0, 1.9, 0], [Math.cos(a) * 2.1 * fs, 3.9 * fs, Math.sin(a) * 2.1 * fs], .22, .1, 5)); if (!lite) p.push(limb([Math.cos(a) * 1, 2.9 * fs, Math.sin(a) * 1], [Math.cos(a + .7) * 1.9 * fs, 4 * fs, Math.sin(a + .7) * 1.9 * fs], .1, .05, 4)); }
    const cy = 4.4 * fs; leafy(p, 2.7 * fs, 0, 4.9 * fs, 0, .62, flower, 0, cy, 0);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + q() * .5, r = 3 * fs; leafy(p, (1.9 + q() * .4) * fs, Math.cos(a) * r, (4.1 + q() * .5) * fs, Math.sin(a) * r, .66, flower, 0, cy, 0); }
    crown(p, lite ? 5 : 12, 0, 4.1 * fs, 0, 4.5 * fs, 1.2, 2.6, .35, flower);
    return mergeGeometries(p);
  };
  out.rain = umbrella(false); out.flame = umbrella(true);
  // banyan: a massive trunk, heavy limbs, a wide dome, and aerial roots hanging to the ground
  { const p = [limb([0, 0, 0], [0, 3.2, 0], 1, .7, 9)];
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + q(); p.push(limb([0, 2.8, 0], [Math.cos(a) * 3.6, 5.6, Math.sin(a) * 3.6], .45, .2, 6)); }
    leafy(p, 3.2, 0, 7.4, 0, .55, false, 0, 6.6, 0); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + q() * .4, r = 4 + q() * .6; leafy(p, 2.4 + q() * .5, Math.cos(a) * r, 6.2 + q() * .8, Math.sin(a) * r, .6, false, 0, 6.6, 0); }
    out.roots = []; // the roots that reach the ground block (in the tree's frame: x, z, radius)
    for (let i = 0; i < (lite ? 8 : 22); i++) { const a = q() * TAU, r = 1.6 + q() * 3.4, x = Math.cos(a) * r, z = Math.sin(a) * r, end = q() < .45 ? 0 : 1 + q() * 2.6, w = q() < .2 ? .14 : .035 + q() * .03, ex = x + (q() - .5) * .4, ez = z + (q() - .5) * .4; p.push(limb([x, 5.6, z], [ex, end, ez], w * .8, w, lite ? 3 : 4)); if (!end) out.roots.push([ex, ez, Math.max(w, .1)]); }
    crown(p, lite ? 5 : 12, 0, 6.6, 0, 5.2, 1.4, 2.8, .15);
    out.banyan = mergeGeometries(p); }
  // debdaru: a tall, narrow spire of drooping foliage, almost to the ground
  { const p = [limb([0, 0, 0], [0, 3, 0], .2, .15, 6)], n = lite ? 6 : 9;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); p.push(clump(q, 1.35 - t * 1.05, (q() - .5) * .2, 1.9 + t * 9.6, (q() - .5) * .2, 1.9, det)); }
    for (let i = 0; i < (lite ? 8 : 30); i++) { const t = Math.sqrt(q()) * .95, a = q() * TAU, r = (1.35 - t * 1.05) * 1.1; p.push(card(q, Math.cos(a) * r, 1.6 + t * 9.6, Math.sin(a) * r, 1.7 - t * .9, 0, 1.6 + t * 9.6, 0, 1)); }
    out.debdaru = mergeGeometries(p); }
  // coconut palm: a slim leaning trunk and a crown of arching fronds
  { const p = [], lean = .9, pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([lean * t * t, 8.6 * t, 0]); }
    for (let i = 0; i < 5; i++) p.push(limb(pts[i], pts[i + 1], .2 - i * .015, .185 - i * .015, lite ? 5 : 7));
    const top = pts[5]; for (let i = 0; i < (lite ? 8 : 13); i++) p.push(frond(i / (lite ? 8 : 13) * TAU + q() * .3, 3.8 + q() * .8, top));
    if (!lite) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; p.push(clump(q, .17, top[0] + Math.cos(a) * .25, top[1] - .25, top[2] + Math.sin(a) * .25, 1, 0)); p.at(-1).attributes.kk.array.fill(0); p.at(-1).attributes.color.array.fill(.45); }
    out.palm = mergeGeometries(p); }
  for (const k in out) if (k !== 'roots') lean(out[k]); // packed normals and colours, memory copy freed once on the card
  return out;
}

const C = a => a.map(c => new THREE.Color(c));
const TINTS = { rain: C(['#8cbc55', '#80b24c', '#96c25e', '#79a94a', '#9cc05c']), flame: C(['#ff6a34', '#ff5a30', '#ff7c3c']), gold: C(['#ffd23c', '#ffc834']),
  jarul: C(['#b98ae0', '#a878d4', '#c79cea']), pink: C(['#ff8fbf', '#ff7fb0', '#ffa3c9']), // the gardens' flowering trees: jarul (pride of India) and pink cassia
  banyan: C(['#74a24a', '#7fae50', '#6a9a44']), debdaru: C(['#5f9440', '#56883a', '#689e44']), palm: C(['#86b04e', '#90b858', '#7da84a']) };
const TRUNK = { rain: .38, flame: .34, gold: .34, jarul: .3, pink: .3, banyan: 1, debdaru: .22, palm: .2 };

function material(map) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .9, alphaTest: .5 });
  m.onBeforeCompile = s => {
    s.uniforms.kT = TREE_T; s.uniforms.kLeaf = { value: new THREE.Color('#7aa84a') };
    s.vertexShader = 'attribute vec2 kk;\nuniform float kT;\nuniform vec3 kLeaf;\nvarying vec2 kTile;\nvarying float kIsTile;\n' + s.vertexShader
      .replace('#include <color_vertex>', 'vColor = vec3(1.0); vColor *= color; vColor *= mix(vec3(1.0), mix(instanceColor.xyz, kLeaf, kk.y), min(kk.x, 1.0)); kTile = uv; kIsTile = step(1.5, kk.x);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float wy = max(0.0, position.y - 1.5) * min(kk.x, 1.0), ph = kT * 1.1 + instanceMatrix[3][0] * .043 + instanceMatrix[3][2] * .031;
        transformed.x += (sin(ph) * .5 + sin(ph * 2.3 + position.y * .8) * .25) * .018 * wy;
        transformed.z += (cos(ph * .9) * .5 + sin(ph * 2.7 + position.x) * .25) * .018 * wy;`);
    // leaf clumps tile the dapple (top half of the atlas) with their own wrap; gradients from the unwrapped uv keep the seams clean
    s.fragmentShader = 'varying vec2 kTile;\nvarying float kIsTile;\n' + s.fragmentShader.replace('#include <map_fragment>', `
      vec4 sampledDiffuseColor;
      if (kIsTile > .5) { vec2 S = vec2(.5, .49); sampledDiffuseColor = textureGrad(map, vec2(fract(kTile.x) * S.x, .505 + fract(kTile.y) * S.y), dFdx(kTile) * S, dFdy(kTile) * S);
        // towards the clump's outline only the leaves themselves remain, so the crown edge is ragged and see-through
        float ndv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
        if (sampledDiffuseColor.g < smoothstep(.6, .05, ndv) * .75) discard; }
      else sampledDiffuseColor = texture2D(map, vMapUv);
      diffuseColor *= sampledDiffuseColor;`);
  };
  m.customProgramCacheKey = () => 'kktree'; return m;
}

// which tree grows here: decided by the spot itself, so it never changes
export function plantTrees(scene, trees, lite) {
  const G = species(lite), Lo = lite ? null : species(true), mat = material(atlas(lite ? 256 : 512)), by = {}; // desktop: full trees near, the phone version past 300 m
  for (const [x, z, s, kind] of trees) { // kind: a species chosen by hand (the gardens' flowering trees), else by the spot
    const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, h2 = Math.abs(Math.sin(x * 39.35 + z * 11.13) * 24634.63) % 1;
    const k = kind || (h < .4 ? 'rain' : h < .53 ? 'flame' : h < .6 ? 'gold' : h < .72 ? 'banyan' : h < .9 ? 'debdaru' : 'palm');
    const sc = k === 'banyan' ? s * .9 : k === 'debdaru' ? s * (.85 + h2 * .3) : k === 'palm' ? s * (.9 + h2 * .25) : s;
    (by[k] ||= []).push([x, z, sc, h2]); addCirc(x, z, TRUNK[k] * sc, 5);
    // late (after props and people are placed, so nothing moves): the debdaru's foliage reaches the ground, the banyan's roots stand in it
    if (k === 'debdaru') late(() => addCirc(x, z, 1.05 * sc, 12));
    if (k === 'banyan') { const w = .9 + (h2 * 7 % 1) * .25, sx = sc * w, sz = sc * (2 - w) * .98, c = Math.cos(h2 * 40), sn = Math.sin(h2 * 40);
      late(() => { for (const [rx, rz, r] of G.roots) { const X = rx * sx, Z = rz * sz; addCirc(x + X * c + Z * sn, z - X * sn + Z * c, r * sc, 5); } }); }
  }
  const dm = new THREE.Object3D();
  for (const [k, list] of Object.entries(by)) {
    const cells = new Map(); for (const e of list) { const c = Math.floor(e[0] / 350) + ',' + Math.floor(e[1] / 350); (cells.get(c) || cells.set(c, []).get(c)).push(e); }
    const tints = TINTS[k], gk = k === 'gold' || k === 'jarul' || k === 'pink' ? 'flame' : k;
    for (const l of cells.values()) {
      let cx = 0, cz = 0; for (const e of l) { cx += e[0] / l.length; cz += e[1] / l.length; }
      const lod = new THREE.LOD(); lod.position.set(cx, 0, cz); scene.add(lod);
      for (const [geo, d] of Lo ? [[G[gk], 0], [Lo[gk], 300]] : [[G[gk], 0]]) lod.addLevel(mk(geo, l, cx, cz), d);
    }
    function mk(geo, l, cx, cz) {
      const im = new THREE.InstancedMesh(geo, mat, l.length); im.name = "tree:" + k;
      l.forEach(([x, z, s, h2], i) => { dm.position.set(x - cx, 0, z - cz); dm.rotation.set(0, h2 * 40, 0); const w = .9 + (h2 * 7 % 1) * .25; dm.scale.set(s * w, s * (.92 + (h2 * 13 % 1) * .18), s * (2 - w) * (k === 'palm' ? 1 : .98)); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, tints[Math.floor(h2 * 97) % tints.length]); });
      im.castShadow = !lite; im.receiveShadow = true; im.computeBoundingSphere(); return im;
    }
  }
}
