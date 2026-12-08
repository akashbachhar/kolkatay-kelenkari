// Street props (stage 4): plastic chairs and a bench outside a tea stall, crates and sacks of shop stock, rubbish bags,
// drums by an electric box, a stool and clay pots: CC0 models from Poly Haven (tools/assets.mjs, public/assets/props).
// They stand in small groups against house fronts and compound walls, on the strip between the footpath and the wall,
// clear of where people walk. Places are fixed (their own seeded sequence, so the city's R() is untouched); every one is
// a collider, so you walk round them and step onto the low ones. Only those near the camera are drawn: one instanced
// mesh per model, refilled as you move (desktop 110 m, phones 60 m).
import * as THREE from 'three';
import { rng } from './kit.js';
import { SEG, nearestRoad } from './world.js';
import { hits, addBox } from './collide.js';
import { bankX } from './data.js';
import { inCut, zones } from './landmarks.js';

const PI = Math.PI, CELL = 30;
// how each model looks in the game: roughness, metalness, colours to pick from (multiplied with its texture), whether it blocks
const LOOK = {
  chair: { r: .45, cols: ['#d8322c', '#f2f2ee', '#2f7a3e', '#2a5aa8', '#e8e2d2', '#d8322c'] },
  bench: { r: .8, cols: ['#ffffff', '#c9d7c0', '#d8c6a6'] },
  stool: { r: .8 }, wcrate: { r: .85 }, pot: { r: .9 }, ubox: { r: .6, m: .3 },
  crate: { r: .5, cols: ['#d23a2e', '#2b5fb0', '#e7b72a', '#3a8a4a', '#e8e4da'] },
  sack: { r: .95, soft: true }, bag: { r: .35, soft: true, cols: ['#ffffff', '#5a6070', '#2a2a2a'] },
  tyre: { r: .9 }, drum: { r: .55, m: .35, cols: ['#ffffff', '#3a6ab0', '#c43a2a', '#e0b030'] },
};

// a group of props, laid out in front of a wall: x along the wall, z out from it (towards the road), turn, height, size
// p(name, x, z, turn, y = 0, size = 1, sizeAlongX = 1, tilt = 0); H[name] is a model's height, for stacking
const GROUPS = [
  (p, r, H) => { // tea stall adda: a long bench against the wall, chairs pulled up, a crate for the glasses
    p('bench', 0, .3, 0, 0, 1, 1.5); p('chair', -1.5, 1.05, PI + r() * 1.4 - .7); p('chair', 1.5, .95, PI + r() * 1.6 - .8);
    if (r() < .5) p('chair', .3, 1.45, r() * 6); if (r() < .6) p('crate', 2.3, .35, r() - .5); },
  (p, r, H) => { // shop stock: crates stacked two or three high, a long wooden crate, a pile of sacks
    const n = 2 + (r() * 4 | 0); for (let i = 0; i < n; i++) p('crate', -.8 + (i % 2) * .54, .28, (r() - .5) * .15, (i >> 1) * H.crate);
    p('wcrate', .65, .32, PI / 2 + (r() - .5) * .2); if (r() < .7) { p('sack', 1.55, .42, PI / 2 + (r() - .5) * .4); p('sack', 1.6, .45, PI / 2 + (r() - .5) * .5, H.sack * .9); } },
  (p, r, H) => { // rubbish bags heaped by the wall, an old tyre leaning on it
    p('bag', 0, .32, r() * 6); p('bag', .5, .42, r() * 6, 0, .85); if (r() < .6) p('bag', .15, .8, r() * 6, 0, .9);
    if (r() < .6) p('tyre', -.85, .14, (r() - .5) * .3, 0, 1, 1, -.22); },
  (p, r, H) => { // an electric box against the wall, oil drums beside it
    p('ubox', 0, .24, 0); p('drum', 1.05, .4, r() * 6); if (r() < .5) p('drum', 1.75, .42, r() * 6); },
  (p, r, H) => { // a stool by the doorway, clay water pots, a chair
    p('stool', 0, .45, r() * 6); p('pot', .55, .25, r() * 6, 0, 1.6); p('pot', .9, .32, r() * 6, 0, 1.4); if (r() < .5) p('chair', -.85, .75, PI + r() - .5); },
];

export function makeProps(scene, kit, lite) {
  if (!kit) return { update() { } };
  const t0 = performance.now(), r = rng(4242), H = {}, size = {};
  for (const [n, k] of Object.entries(kit)) { k.geo.computeBoundingBox(); const b = k.geo.boundingBox; H[n] = b.max.y - b.min.y; size[n] = [b.max.x - b.min.x, b.max.z - b.min.z]; }
  const items = []; // [name, x, y, z, yaw, s, sx, tilt]
  const tmp = new THREE.Vector3();
  for (const g of SEG) {
    const len = Math.hypot(g.bx - g.ax, g.bz - g.az), tx = (g.bx - g.ax) / len, tz = (g.bz - g.az) / len;
    for (const side of [-1, 1]) for (let s = 6 + r() * 8; s < len - 6; s += 9 + r() * 12) {
      if (r() < .4) continue;
      const nx = tz * side, nz = -tx * side, at = (u, o) => [g.ax + tx * (s + u) + nx * o, g.az + tz * (s + u) + nz * o];
      // find the wall: the first solid thing 3.6 to 7 m beyond the kerb, the same distance at both ends of the group
      const wall = u => { for (let o = g.w / 2 + 3.6; o < g.w / 2 + 7; o += .2) { const [x, z] = at(u, o); if (hits(x, z, .05)) return o; } return null; };
      const o0 = wall(0), o1 = wall(-1.9), o2 = wall(2.5); // a group reaches from 1.6 m one side to 2.4 m the other
      if (o0 === null || o1 === null || o2 === null || Math.abs(o1 - o0) > .3 || Math.abs(o2 - o0) > .3) continue;
      { const [x, z] = at(0, o0); if (x < bankX(z) + 4) continue; }
      // the group's frame: x along the wall, z out of it; yaw turns a model's +z (its front) towards the road
      const yaw = Math.atan2(-nx, -nz), ex = [Math.cos(yaw), -Math.sin(yaw)], ez = [Math.sin(yaw), Math.cos(yaw)], [wx, wz] = at(0, o0 - .05);
      const put = [], p = (n, lx, lz, ry = 0, y = 0, sc = 1, sx = 1, tilt = 0) => { if (kit[n]) put.push([n, wx + ex[0] * lx + ez[0] * lz, y, wz + ex[1] * lx + ez[1] * lz, yaw + ry, sc, sx, tilt]); };
      GROUPS[r() * GROUPS.length | 0](p, r, H);
      // keep the whole group only if every piece is clear of stalls, trees and other walls, and off every road and its walkers' line
      if (put.some(([n, x, y, z, , sc, sx]) => y === 0 && (hits(x, z, Math.min(size[n][0] * sx, size[n][1]) * sc * .45) || nearestRoad(x, z).d < 2.9))) continue;
      items.push(...put);
    }
  }
  // the groups set against houses a later landmark replaced (cuts, landmarks.js), or against a rebuilt landmark's old walls (zones), go: they were placed as before, so nothing else moves
  for (let i = items.length - 1; i >= 0; i--) if (inCut(items[i][1], items[i][3], 3) || inCut(items[i][1], items[i][3], 0, zones)) items.splice(i, 1);
  // colliders: you walk round them; the low ones (a crate, a stack under .55 m) you step onto. Bags and sacks are soft: no collider
  for (const [n, x, y, z, yw, sc, sx] of items) if (!LOOK[n]?.soft) addBox(x, z, size[n][0] * sc * sx, size[n][1] * sc, yw, y + H[n] * sc, y);
  // one instanced mesh per model, filled with the items near the camera
  const ims = {}, mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), col = new THREE.Color();
  const M = new Float32Array(items.length * 16), C = new Float32Array(items.length * 3), byName = {};
  items.forEach(([n, x, y, z, yw, sc, sx, tilt], i) => {
    mat4.compose(tmp.set(x, y, z), q.setFromEuler(e.set(tilt, yw, 0, 'YXZ')), sv.set(sc * sx, sc, sc)).toArray(M, i * 16);
    const cs = LOOK[n]?.cols; col.set(cs ? cs[((i * 7 + (x * 13 | 0)) % cs.length + cs.length) % cs.length] : '#ffffff').multiplyScalar(.88 + ((i * 37) % 23) / 23 * .2); col.toArray(C, i * 3);
    (byName[n] ||= []).push(i);
  });
  for (const [n, k] of Object.entries(kit)) {
    const cap = Math.min(byName[n]?.length || 0, lite ? 220 : 480); if (!cap) continue;
    const L = LOOK[n] || {}, im = new THREE.InstancedMesh(k.geo, new THREE.MeshStandardMaterial({ map: k.map, roughness: L.r ?? .8, metalness: L.m ?? 0 }), cap);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = !lite; im.receiveShadow = true; scene.add(im); ims[n] = im;
  }
  const grid = new Map(); items.forEach((it, i) => { const k = Math.floor(it[1] / CELL) + ',' + Math.floor(it[3] / CELL); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  const RAD = lite ? 60 : 110, lastP = new THREE.Vector3(1e9, 0, 0);
  return {
    items, ims, ms: performance.now() - t0,
    update(cam) {
      if (lastP.distanceToSquared(cam) < 36) return; lastP.copy(cam); // refill after every 6 m
      for (const im of Object.values(ims)) im.count = 0;
      const c0x = Math.floor((cam.x - RAD) / CELL), c1x = Math.floor((cam.x + RAD) / CELL), c0z = Math.floor((cam.z - RAD) / CELL), c1z = Math.floor((cam.z + RAD) / CELL);
      for (let cx = c0x; cx <= c1x; cx++) for (let cz = c0z; cz <= c1z; cz++) for (const i of grid.get(cx + ',' + cz) || []) {
        const it = items[i], im = ims[it[0]]; if (!im || im.count >= im.instanceMatrix.count) continue;
        const dx = it[1] - cam.x, dz = it[3] - cam.z; if (dx * dx + dz * dz > RAD * RAD) continue;
        im.instanceMatrix.array.set(M.subarray(i * 16, i * 16 + 16), im.count * 16); im.instanceColor.array.set(C.subarray(i * 3, i * 3 + 3), im.count * 3); im.count++;
      }
      for (const im of Object.values(ims)) { im.visible = im.count > 0; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
    },
  };
}
