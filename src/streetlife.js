// Life on the footpaths: tea stalls against the house fronts with their benches and customers, men at adda on a rowak (the
// raised ledge outside old houses), phuchka and jhalmuri sellers at the kerb with people round them, hand-pulled rickshaws
// parked at the kerb with their shafts on the ground, stray dogs asleep or sitting on the footpath.
// Places come from their own seed (rng(6161)), drawn after the props, so the city's R() and the props stay where they were.
// Their colliders wait for settle() (late), when every rebuilt landmark's walls are in: a group that would stand in one is
// dropped then. The things are built in code (one coloured geometry per model, a few glowing parts for the stalls' lamps and
// coals) and drawn instanced near the camera like the props (desktop 120 m, phones 65 m). The people are baked like the
// standing crowd and merged per 50 m square, built when the camera comes near and freed when it leaves.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, rng } from './kit.js';
import { SEG, nearestRoad, POLES } from './world.js';
import { hits, addBox, addCirc, late } from './collide.js';
import { bankX, PARKED } from './data.js';
import { inCut, zones } from './landmarks.js';
import { bakeModel } from './chars.js';
import { bake, look } from './human.js';

const PI = Math.PI, CELL = 30, PCELL = 50;
const sph = (a, b, c, w = 8, h = 6) => new THREE.SphereGeometry(1, w, h).scale(a, b, c);

// the models: a Kit whose "materials" are colours ('*' in front: a lamp or coals, drawn unlit and bright)
const MODELS = {
  tea: k => { // a tea stall against the wall: counter, clay oven with the kettle on its coals, jars of biscuits, cups, a tarpaulin on bamboo poles, a bulb
    const W = '#6b4a2e', T = '#8a6a44', B = '#c8a66a';
    k.box(W, 1.5, .72, .6, 0, 0, .86); k.box(T, 1.62, .05, .68, 0, .72, .86);
    k.box('#9a5a3a', .36, .26, .36, .5, .77, .8); k.add('*#ff6a1a', new THREE.CylinderGeometry(.13, .13, .02, 10), .5, 1.04, .8);
    k.cyl('#b8bcc0', .1, .12, .17, .5, 1.05, .8, 10); k.beam('#b8bcc0', [.6, 1.1, .8], [.72, 1.2, .8], .025); k.add('#9aa0a6', sph(.04, .03, .04), .5, 1.24, .8);
    for (let i = 0; i < 4; i++) { k.cyl('#d9c48a', .065, .065, .2, -.62 + i * .16, .77, .68, 8); k.cyl(['#c43a2a', '#2a5aa8', '#e0b030', '#3a8a4a'][i], .07, .07, .03, -.62 + i * .16, .97, .68, 8); }
    k.cyl('#b0603a', .045, .035, .26, -.04, .77, 1.0, 8); k.cyl('#b0603a', .045, .035, .2, .1, .77, 1.04, 8); // stacks of clay cups
    k.box(W, 1.4, .04, .24, 0, 1.38, .13); for (let i = 0; i < 6; i++) k.cyl(['#e8e0cc', '#c43a2a', '#e0b030', '#e8e0cc', '#3a8a4a', '#2a5aa8'][i], .04, .04, .16, -.55 + i * .22, 1.42, .13, 6);
    for (const x of [-.85, .85]) for (const [z, h] of [[.1, 2.24], [1.3, 2.08]]) k.cyl(B, .028, .03, h, x, 0, z, 6);
    k.add('#2f5fa8', new THREE.BoxGeometry(1.95, .025, 1.55), 0, 2.17, .7, 0, .13); // the tarpaulin, falling to the front
    for (let i = 0; i < 5; i++) k.box(['#e0b030', '#c43a2a', '#2a8a5a', '#e86a2a', '#2a5aa8'][i], .12, .18, .02, -.5 + i * .25, 1.72, 1.36); // packets hung on a string
    k.beam('#111111', [-.7, 1.92, 1.36], [.7, 1.92, 1.36], .01);
    k.beam('#111111', [.1, 1.98, .8], [.1, 2.2, .8], .01); k.add('*#ffd890', sph(.05, .06, .05), .1, 1.94, .8); // the bulb
  },
  bench: k => { k.box('#7a5a3a', 1.5, .05, .34, 0, .38, 0); for (const x of [-.62, .62]) k.box('#5a4028', .06, .38, .3, x, 0, 0); },
  rowak: k => { k.box('#8f8c84', 2.4, .4, .55, 0, 0, .275); k.box('#7a3226', 2.46, .05, .6, 0, .4, .3); }, // grey plaster, red oxide on top
  phuchka: k => { // a cane tripod with a wide basket on it: the heap of phuchkas in an aluminium frame, the pot of tamarind water, potato, leaf bowls
    const C = '#b48a52';
    for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3 + .3; k.beam(C, [Math.cos(a) * .34, 0, Math.sin(a) * .34], [-Math.cos(a) * .1, .8, -Math.sin(a) * .1], .035); }
    k.add(C, new THREE.TorusGeometry(.17, .02, 5, 12).rotateX(PI / 2), 0, .46, 0);
    k.cyl('#a07840', .52, .44, .08, 0, .78, 0, 16); k.cyl('#e4ddcc', .5, .5, .015, 0, .86, 0, 16);
    k.dome('#d9a24a', .26, -.05, .86, -.12, .6, 12); for (let i = 0; i < 9; i++) { const a = i * 2.4, rr = .1 + (i % 3) * .06; k.add('#e0b058', sph(.04, .035, .04, 6, 4), -.05 + Math.cos(a) * rr, 1.0 - rr * .3, -.12 + Math.sin(a) * rr); }
    const F = '#c0c4c8', bx = .62, by = .34, bz = .46, y0 = .87, z0 = -.12; // the frame round the heap (its glass is left out)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.beam(F, [-.05 + sx * bx / 2, y0, z0 + sz * bz / 2], [-.05 + sx * bx / 2, y0 + by, z0 + sz * bz / 2], .015);
    for (const y of [y0 + by]) { for (const sz of [-1, 1]) k.beam(F, [-.05 - bx / 2, y, z0 + sz * bz / 2], [-.05 + bx / 2, y, z0 + sz * bz / 2], .015); for (const sx of [-1, 1]) k.beam(F, [-.05 + sx * bx / 2, y, z0 - bz / 2], [-.05 + sx * bx / 2, y, z0 + bz / 2], .015); }
    k.cyl('#a8adb2', .16, .13, .24, .3, .87, .22, 12); k.cyl('#5a3a1a', .15, .15, .01, .3, 1.105, .22, 12); // the pot and its dark water
    k.dome('#c9a46a', .1, -.24, .87, .26, .55, 8); k.cyl('#5f7a3a', .06, .05, .07, .02, .87, .32, 8);
  },
  muri: k => { // jhalmuri: a folding stand, the big tin with its little tins round the waist, a red cloth, puffed rice heaped on the lid
    const W = '#6b4a2e';
    for (const s of [-1, 1]) { k.beam(W, [-.2, 0, s * .18], [.2, .62, s * .16], .03); k.beam(W, [.2, 0, s * .18], [-.2, .62, s * .16], .03); }
    k.box(W, .48, .04, .42, 0, .62, 0);
    k.cyl('#c9ccd0', .19, .19, .5, 0, .66, 0, 14); k.cyl('#c43a2a', .196, .196, .12, 0, .84, 0, 14);
    for (let i = 0; i < 10; i++) { const a = i * PI / 5; k.cyl(i % 2 ? '#b8bcc0' : '#d6d9dc', .042, .042, .12, Math.cos(a) * .235, .98, Math.sin(a) * .235, 6); }
    k.cyl('#dcdde0', .2, .2, .02, 0, 1.16, 0, 14); k.dome('#ece2c6', .15, 0, 1.18, 0, .5, 10);
    for (const [c, x, z] of [['#3a8a3a', .1, .08], ['#f2f2f2', -.08, .1], ['#b03050', .06, -.1], ['#3a8a3a', -.1, -.05]]) k.add(c, sph(.035, .025, .045, 6, 4), x, 1.24, z);
    k.cone('#e8e0c8', .05, .16, -.13, 1.18, .12, 6);
  },
  rick: k => { // a hand-pulled rickshaw (x forward), tipped onto its shafts as it stands at the kerb
    const Wd = '#5a3a22', Bk = '#1c1a18', Rd = '#8c1c1c';
    for (const z of [-.62, .62]) {
      k.add('#3a2a1c', new THREE.TorusGeometry(.62, .035, 5, 20), -.5, .66, z); k.add(Bk, new THREE.TorusGeometry(.645, .022, 4, 20), -.5, .66, z);
      for (let i = 0; i < 6; i++) k.add(Wd, new THREE.BoxGeometry(1.2, .022, .022), -.5, .66, z, 0, 0, i * PI / 6);
      k.add(Wd, new THREE.CylinderGeometry(.06, .06, .1, 8).rotateX(PI / 2), -.5, .66, z);
    }
    k.box(Bk, .06, .06, 1.3, -.5, .63, 0);
    k.box(Bk, .85, .2, 1.04, -.55, .58, 0); k.box(Rd, .7, .12, 1.0, -.52, .78, 0); k.box(Rd, .12, .62, 1.0, -.96, .88, 0);
    for (const z of [-.52, .52]) { k.box(Bk, .9, .28, .04, -.55, .58, z); k.box('#c9a040', .9, .03, .045, -.55, .86, z); }
    k.box(Wd, .75, .05, .9, .24, .5, 0);
    k.add(Bk, new THREE.CylinderGeometry(.42, .42, 1.06, 10, 1, true, 0, PI).rotateX(PI / 2), -1.02, 1.34, 0, 0, 0, PI); // the hood, folded back
    for (const z of [-.53, .53]) k.add('#2a2622', new THREE.TorusGeometry(.42, .015, 4, 10, PI), -1.02, 1.34, z, 0, 0, PI / 2);
    for (const z of [-.5, .5]) { k.box(Bk, .04, 1.0, .04, -.25, .62, z); k.beam(Wd, [-.25, .78, z], [2.2, 1, z * .84], .05); }
    k.beam(Wd, [2.2, 1, -.42], [2.2, 1, .42], .045); k.add('#c9a040', sph(.04, .04, .04, 6, 4), 2.1, 1.02, .4); // the cross bar, the bell
  },
  dogLie: k => { // a dog asleep on the footpath, head on its paws (z forward); white, tinted per dog
    const F = '#ffffff', D = '#2a2420';
    k.add(F, sph(.2, .13, .36, 10, 7), 0, .13, 0); k.add(F, sph(.16, .12, .15), .05, .13, -.24);
    k.add(F, sph(.09, .075, .11), .02, .09, .42); k.add(F, sph(.05, .04, .07, 6, 4), .02, .072, .53); k.add(D, sph(.022, .02, .02, 5, 4), .02, .085, .6);
    for (const s of [-1, 1]) { k.add(F, new THREE.ConeGeometry(.035, .07, 4), .02 + s * .05, .16, .39, 0, -.5); k.add(F, new THREE.BoxGeometry(.05, .04, .22), s * .07, .02, .4); }
    k.add(F, sph(.05, .05, .13, 6, 4), .17, .06, -.14); k.beam(F, [-.1, .05, -.34], [-.18, .04, -.06], .04);
  },
  dogSit: k => { // a dog sitting up, watching
    const F = '#ffffff', D = '#2a2420';
    k.add(F, sph(.14, .24, .15, 10, 7), 0, .3, 0, 0, .35); k.add(F, sph(.15, .12, .2), 0, .13, -.1);
    for (const s of [-1, 1]) { k.beam(F, [s * .06, 0, .15], [s * .06, .32, .07], .045); k.add(F, new THREE.ConeGeometry(.035, .08, 4), s * .055, .65, .11, 0, -.3); k.add(F, sph(.05, .06, .09, 6, 4), s * .12, .08, -.02); }
    k.add(F, sph(.085, .08, .105), 0, .56, .13); k.add(F, sph(.045, .04, .07, 6, 4), 0, .535, .24); k.add(D, sph(.02, .02, .02, 5, 4), 0, .55, .31);
    k.beam(F, [0, .04, -.26], [.16, .03, -.06], .035);
  },
};
// how each model is tinted: colours picked per instance (multiplied with its own), and its collider: [box?, w|r, d, h, nf]
const LOOK = {
  dogLie: { cols: ['#c8955a', '#d9b98a', '#3a322c', '#8a5a36', '#b07a45', '#e8dccb', '#c8955a'] }, dogSit: { cols: ['#c8955a', '#d9b98a', '#3a322c', '#8a5a36', '#e8dccb'] },
  rick: { cols: ['#ffffff', '#e8e0e0', '#d8e0e8'] },
};

function build(fn) {
  const k = new Kit(), body = [], glow = []; fn(k);
  for (const [key, list] of k.parts) {
    const g0 = key[0] === '*', c = new THREE.Color(g0 ? key.slice(1) : key);
    for (const g of list) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); (g0 ? glow : body).push(g); }
  }
  return { geo: mergeGeometries(body), glow: glow.length ? mergeGeometries(glow) : null };
}

export function makeStreetLife(scene, kit, lite, extra = []) { // extra: groups placed elsewhere (the riverside's sellers), drawn and made solid here
  const t0 = performance.now(), r = rng(6161), groups = [], taken = new Map();
  const tkey = (x, z) => Math.floor(x / 8) + ',' + Math.floor(z / 8);
  const free = (x, z, rad) => { const cx = Math.floor(x / 8), cz = Math.floor(z / 8); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b, c] of taken.get((cx + i) + ',' + (cz + j)) || []) if (Math.hypot(a - x, b - z) < c + rad + .3) return false; return true; };
  const poleNear = (x, z, rad) => POLES.list.some(l => Math.abs(l.x - x) < rad + .5 && Math.abs(l.z - z) < rad + .5);
  const parkNear = (x, z) => PARKED.some(q => Math.hypot(q.x - x, q.z - z) < 8);
  for (const g of SEG) {
    const len = Math.hypot(g.bx - g.ax, g.bz - g.az), tx = (g.bx - g.ax) / len, tz = (g.bz - g.az) / len;
    for (const side of [-1, 1]) for (let s = 8 + r() * 25; s < len - 9; s += 26 + r() * 44) {
      const nx = tz * side, nz = -tx * side, at = (u, o) => [g.ax + tx * (s + u) + nx * o, g.az + tz * (s + u) + nz * o];
      const kind = r(), seed = (r() * 2 ** 31) | 0, q = rng(seed); // each group's details come from its own seed
      const things = [], folk = [];
      // a frame: origin (ox, oz), yaw turning a model's +z to (sin, cos); t(name, lx, lz, ry, rad, col) places a thing, f(pose, …) a person
      const frame = (ox, oz, yaw) => {
        const c = Math.cos(yaw), sn = Math.sin(yaw), P = (lx, lz) => [ox + c * lx + sn * lz, oz - sn * lx + c * lz];
        return {
          // chk: the points [lx, lz, radius] (in the frame) its footprint is tested at; by default its own place
          t: (n, lx, lz, ry = 0, rad = .5, chk = null) => { const [x, z] = P(lx, lz); things.push({ n, x, y: 0, z, ry: yaw + ry, col: q(), chk: (chk || [[lx, lz, rad]]).map(([a, b, rr]) => [...P(a, b), rr]) }); },
          f: (pose, lx, lz, ry = 0, y = 0, woman = q() < .25) => { const [x, z] = P(lx, lz); folk.push({ pose, x, y, z, ry: yaw + ry, woman, seed: (q() * 2 ** 31) | 0 }); },
        };
      };
      if (kind < .4) { // against a wall: find it as the props do, the same distance at five points along the group
        const wall = u => { for (let o = g.w / 2 + 3.6; o < g.w / 2 + 7; o += .2) { const [x, z] = at(u, o); if (hits(x, z, .05)) return o; } return null; };
        const os = [-1.6, -.8, 0, .8, 1.6].map(wall); if (os.some(o => o === null) || Math.max(...os) - Math.min(...os) > .3) continue;
        const [wx, wz] = at(0, os[2] - .05), { t, f } = frame(wx, wz, Math.atan2(-nx, -nz));
        if (kind < .22) { // the tea stall: the man behind his counter, customers on the bench and standing with their cups, perhaps a dog
          t('tea', 0, 0, 0, 0, [[-.55, .8, .45], [.55, .8, .45]]); t('bench', 0, 1.85, 0, 0, [[-.5, 1.85, .25], [.5, 1.85, .25]]); f('stand', -.35, .3, 0, 0, false);
          f('teasit', -.4, 1.85, PI + (q() - .5) * .4, 0, false); if (q() < .7) f(q() < .5 ? 'teasit' : 'sit', .4, 1.85, PI + (q() - .5) * .4, 0, q() < .2);
          if (q() < .6) f('tea', 1.35, 1.45, PI - .7 + (q() - .5) * .4, 0, false);
          if (q() < .45) t(q() < .7 ? 'dogLie' : 'dogSit', -1.45, 1.3, (q() - .5) * 2, .4);
        } else { // adda on the rowak: two or three sitting, now and then a friend standing in front of them
          t('rowak', 0, 0, 0, 0, [[-.85, .3, .3], [0, .3, .3], [.85, .3, .3]]); const n = 2 + (q() < .5);
          for (let i = 0; i < n; i++) f(q() < .3 ? 'teasit' : 'sit', (i - (n - 1) / 2) * .75 + (q() - .5) * .15, .5, (q() - .5) * .5, 0, q() < .15);
          if (q() < .4) f('stand', 1.7, 1.0, -PI / 2 - .5, 0, false);
          if (q() < .3) t('dogSit', -1.6, .7, (q() - .5) * 1.5, .3);
        }
      } else { // at the kerb: z away from the road
        const d0 = g.w / 2, [ox, oz] = at(0, d0), { t, f } = frame(ox, oz, Math.atan2(nx, nz));
        if (kind < .58) { // phuchka: the seller behind his basket, two or three eating from leaf bowls
          t('phuchka', 0, .95, (q() - .5) * .6, .55); f('stand', 0, .35, 0, 0, false);
          const n = 2 + (q() < .4); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .8; f('tea', Math.sin(a) * .85, .95 + Math.cos(a) * .7, PI + a, 0, q() < .55); }
        } else if (kind < .7) { // jhalmuri: the seller beside his tin, a customer waiting
          t('muri', 0, .9, (q() - .5) * .8, .35); f('stand', .6, .55, -.7, 0, false); if (q() < .7) f('stand', -.15, 1.65, PI, 0, q() < .4);
        } else if (kind < .86) { // a rickshaw stand: two or three in a line, a puller waiting by the last
          const n = 2 + (q() < .45); for (let i = 0; i < n; i++) t('rick', i * 3.9 - (n - 1) * 1.95, .8, (q() - .5) * .08, 1.9);
          if (q() < .6) f('stand', (n - 1) * 1.95 + 2.7, .7, -PI / 2 + (q() - .5) * .6, 0, false);
        } else { // dogs: one, sometimes two, asleep or sitting
          t(q() < .7 ? 'dogLie' : 'dogSit', (q() - .5) * 2, .5 + q() * 2.6, q() * 6.28, .4);
          if (q() < .3) t(q() < .6 ? 'dogLie' : 'dogSit', 1.2 + q(), .5 + q() * 2.6, q() * 6.28, .4);
        }
      }
      // keep it only if every piece is clear of walls, stalls, props, lamp posts, parked vehicles, other groups and the river, on this
      // side's footpath (not across another road), outside the ground the later landmarks took
      const wallG = kind < .4, pts = [...things.flatMap(o => o.n === 'rick' ? [[o.x, o.z, .7]] : o.chk), ...folk.map(o => [o.x, o.z, .3])];
      const ok = pts.every(([x, z, rad]) => { const d = nearestRoad(x, z).d; return x > bankX(z) + 4 && d > (wallG ? 1.8 : .1) && d < (wallG ? 9 : 3.4) && !hits(x, z, rad * .8) && !poleNear(x, z, rad) && !parkNear(x, z) && free(x, z, rad) && !inCut(x, z, 2) && !inCut(x, z, 0, zones); });
      // the rickshaws are long: their ends as well
      if (!ok || things.some(o => o.n === 'rick' && [-1.4, 2.2].some(u => { const x = o.x + Math.cos(o.ry) * u, z = o.z - Math.sin(o.ry) * u; return hits(x, z, .5) || poleNear(x, z, .4) || nearestRoad(x, z).d < .1; }))) continue;
      for (const [x, z, rad] of pts) { const k = tkey(x, z); (taken.get(k) || taken.set(k, []).get(k)).push([x, z, rad]); }
      groups.push({ things, folk, ok: true });
    }
  }
  for (const G of extra) groups.push({ things: G.things, folk: G.folk, ok: true });
  // colliders once everything is in (settle): a group now standing in a rebuilt landmark's wall goes
  const SZ = { tea: [1.62, 1.25, 2.1, 0, .66], bench: [1.5, .34, .43], rowak: [2.46, .6, .45, 0, .3], rick: [3.6, 1.3, 1.4, .35], muri: [.5, .45, 1.2], phuchka: [1.0, 1.0, 1.0], dogLie: [.42, .8, .3], dogSit: [.3, .5, .6] };
  const box = (o, fn) => { const [w, d, h, ox = 0, oz = 0] = SZ[o.n], c = Math.cos(o.ry), s = Math.sin(o.ry); return fn(o.x + c * ox + s * oz, o.z - s * ox + c * oz, w, d, h); };
  late(() => {
    for (const G of groups) {
      if (G.things.some(o => box(o, (x, z, w, d) => hits(x, z, Math.min(w, d) * .35))) || G.folk.some(p => hits(p.x, p.z, .2, p.y + .6))) { G.ok = false; continue; }
      for (const o of G.things) box(o, (x, z, w, d, h) => o.n.startsWith('dog') ? addCirc(x, z, Math.max(w, d) * .5, h, 0, true) : addBox(x, z, w, d, o.ry, h, 0, o.n === 'rick'));
      for (const p of G.folk) addCirc(p.x, p.z, .26, p.y + 1.4, p.y);
    }
    stats.groups = groups.filter(G => G.ok).length;
  });

  // drawing: one instanced mesh per model (and one for its glowing parts), filled near the camera
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide });
  const gmat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const ims = {}, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
  const geos = {}; for (const [n, fn] of Object.entries(MODELS)) geos[n] = build(fn);
  // the rickshaw tips forward about its axle until the shafts' ends touch the ground
  geos.rick.geo.translate(.5, -.66, 0).rotateZ(-.351).translate(-.5, .66, 0);
  const cap = lite ? 60 : 140;
  for (const [n, { geo, glow }] of Object.entries(geos)) {
    const mk = (g, m, sh) => { const im = new THREE.InstancedMesh(g, m, cap); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); im.name = 'life'; im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = sh && !lite; im.receiveShadow = !!sh; scene.add(im); return im; };
    ims[n] = [mk(geo, mat, true), glow ? mk(glow, gmat, false) : null];
  }
  let items = null, grid = null, people = null, pgrid = null;
  const stats = { groups: groups.length, things: 0, folk: 0 };
  const prep = () => { // after settle(): only the groups that stayed
    items = []; people = []; grid = new Map(); pgrid = new Map();
    for (const G of groups) if (G.ok) { items.push(...G.things); people.push(...G.folk); }
    items.forEach((o, i) => { const k = Math.floor(o.x / CELL) + ',' + Math.floor(o.z / CELL); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
    people.forEach((p, i) => { const k = Math.floor(p.x / PCELL) + ',' + Math.floor(p.z / PCELL); (pgrid.get(k) || pgrid.set(k, { list: [], mesh: null }).get(k)).list.push(i); });
    stats.things = items.length; stats.folk = people.length;
  };
  const RAD = lite ? 65 : 120, PRAD = lite ? 60 : 110, lastP = new THREE.Vector3(1e9, 0, 0), m4 = new THREE.Matrix4();
  const bakeCell = c => {
    const t1 = performance.now(); try { return bakeCell0(c); } finally { const d = performance.now() - t1; stats.bakeMax = Math.max(stats.bakeMax || 0, d); stats.bakeAll = (stats.bakeAll || 0) + d; }
  };
  const bakeCell0 = c => {
    const L = c.list.map(i => { const p = people[i], o = look(rng(p.seed), p.woman); return (kit ? bakeModel(kit, o, p.pose) : bake(o, p.pose)).applyMatrix4(m4.makeRotationY(p.ry).setPosition(p.x, p.y, p.z)); });
    const me = new THREE.Mesh(mergeGeometries(L), pmat); me.name = 'life'; me.castShadow = !lite; me.receiveShadow = true; me.frustumCulled = true; me.geometry.computeBoundingSphere(); scene.add(me); L.forEach(g => g.dispose()); return me;
  };
  const pmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
  return {
    stats, ims, get items() { return items; }, get people() { return people; }, ms: 0,
    update(cam) {
      if (!items) { prep(); this.ms = performance.now() - t0; }
      // the people's squares: build one a frame (all at once the first time), free those left behind
      let budget = lastP.x === 1e9 ? 1e9 : 1;
      for (const [k, c] of pgrid) {
        const [cx, cz] = k.split(',').map(Number), dx = Math.max(0, Math.abs(cam.x - (cx + .5) * PCELL) - PCELL / 2), dz = Math.max(0, Math.abs(cam.z - (cz + .5) * PCELL) - PCELL / 2), d = Math.hypot(dx, dz);
        if (d < PRAD && !c.mesh && budget-- > 0) c.mesh = bakeCell(c);
        else if (d > PRAD + 30 && c.mesh) { scene.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = null; }
      }
      if (lastP.distanceToSquared(cam) < 36) return; lastP.copy(cam); // the things: refill after every 6 m
      for (const [a, b] of Object.values(ims)) { a.count = 0; if (b) b.count = 0; }
      const c0x = Math.floor((cam.x - RAD) / CELL), c1x = Math.floor((cam.x + RAD) / CELL), c0z = Math.floor((cam.z - RAD) / CELL), c1z = Math.floor((cam.z + RAD) / CELL);
      for (let cx = c0x; cx <= c1x; cx++) for (let cz = c0z; cz <= c1z; cz++) for (const i of grid.get(cx + ',' + cz) || []) {
        const o = items[i], [a, b] = ims[o.n]; if (a.count >= cap) continue;
        const dx = o.x - cam.x, dz = o.z - cam.z; if (dx * dx + dz * dz > RAD * RAD) continue;
        M4.compose(V.set(o.x, o.y, o.z), Q.setFromEuler(E.set(0, o.ry, 0)), S1);
        const cs = LOOK[o.n]?.cols; C.set(cs ? cs[(o.col * cs.length) | 0] : '#ffffff').multiplyScalar(.9 + o.col * .15);
        for (const im of [a, b]) if (im) { im.setMatrixAt(im.count, M4); im.setColorAt(im.count, C); im.count++; }
      }
      // the first time, everything is drawn (if empty), so the shaders are compiled with the first frame rather than when the first stall comes into view
      const first = !this.warm; this.warm = true;
      if (first) { this.dummy = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)).setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(9), 3)).setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), pmat); this.dummy.castShadow = !lite; this.dummy.frustumCulled = false; scene.add(this.dummy); }
      else if (this.dummy) { scene.remove(this.dummy); this.dummy.geometry.dispose(); this.dummy = null; }
      for (const [a, b] of Object.values(ims)) for (const im of [a, b]) if (im) { im.visible = first || im.count > 0; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
    },
  };
}
