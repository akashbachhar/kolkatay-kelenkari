import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeFigure, animate, bake, look } from './human.js';
import { makePerson, bakeModel } from './chars.js';
import { lean, rng } from './kit.js';
import { addCirc } from './collide.js';
import { seats, walks } from './gardens.js';

// Couples in the gardens (gardens.js says where): sitting together on the benches and the ponds' edges, turned a little to each
// other, and strolling hand in hand round the walks. Their looks come from their own seed, so the city's sequence is untouched.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), lerpA = (a, b, t) => a + wrap(b - a) * t, GAP = .36;
export class Couples {
  constructor(scene, kit, lite) {
    const q = rng(2718), m4 = new THREE.Matrix4(), cells = new Map();
    const one = (o, pose, x, y, z, ry) => { const g = (kit ? bakeModel(kit, o, pose) : bake(o, pose)).applyMatrix4(m4.makeRotationY(ry).setPosition(x, y, z)); const k = Math.floor(x / 300) + ',' + Math.floor(z / 300); (cells.get(k) || cells.set(k, []).get(k)).push(g); addCirc(x, z, .26, y + 1.4, y); };
    for (const s of seats) {
      const cs = Math.cos(s.ry), sn = Math.sin(s.ry), at = lx => [s.x + lx * cs, s.z - lx * sn];
      if (s.one) { const p = at((q() - .5) * .8); one(look(q, q() < .4), 'sit', p[0], s.y, p[1], s.ry + (q() - .5) * .3); continue; }
      const man = look(q, false), wom = look(q, true), pm = at(-GAP), pw = at(GAP);
      one(man, 'sit', pm[0], s.y, pm[1], s.ry + .28); one(wom, 'sit', pw[0], s.y, pw[1], s.ry - .3); // side by side, turned to each other
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
    for (const l of cells.values()) { const me = new THREE.Mesh(lean(mergeGeometries(l)), mat); me.castShadow = !lite; scene.add(me); }
    // the strollers: a man and a woman side by side, her hand in his, round a closed walk
    const rig = o => { const r = kit ? makePerson(kit, o, lite) : makeFigure(o); r.g.visible = false; scene.add(r.g); return r; };
    this.p = [];
    for (const w of walks) {
      const cum = [0]; for (let i = 0; i < w.pts.length; i++) { const a = w.pts[i], b = w.pts[(i + 1) % w.pts.length]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
      const L = cum.at(-1), n = lite ? Math.ceil(w.n / 2) : w.n;
      for (let i = 0; i < n; i++) this.p.push({ w, cum, L, s: L * (i + q() * .5) / n, v: 0, sp: .85 + q() * .25, man: rig(look(q, false)), wom: rig(look(q, true)), vis: false });
    }
  }
  // where on the walk, and which way it runs, at distance s
  at(c, s) {
    const { w, cum, L } = c; s = ((s % L) + L) % L; let i = 0; while (cum[i + 1] < s) i++;
    const a = w.pts[i], b = w.pts[(i + 1) % w.pts.length], l = cum[i + 1] - cum[i], f = l > 0 ? (s - cum[i]) / l : 0;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / (l || 1), (b[1] - a[1]) / (l || 1)];
  }
  update(dt, p) {
    for (const c of this.p) {
      const [x, z, tx, tz] = this.at(c, c.s), on = Math.hypot(x - p.x, z - p.z) < 170;
      if (on !== c.vis) { c.vis = c.man.g.visible = c.wom.g.visible = on; c.hd = undefined; }
      if (!on || dt <= 0) continue;
      // wait while someone stands in their way, else stroll on
      const ax = x + tx * 1.1, az = z + tz * 1.1, blocked = Math.hypot(ax - p.x, az - p.z) < 1.1;
      c.v += Math.max(-dt * 3, Math.min(dt * 1.2, (blocked ? 0 : c.sp) - c.v)); c.s += c.v * dt;
      // face along the walk, turning at a walker's pace round the corners
      const face = Math.atan2(tx, tz); c.hd = c.hd === undefined ? face : lerpA(c.hd, face, Math.min(1, dt * 3));
      const lx = Math.cos(c.hd), lz = -Math.sin(c.hd); // the couple's left: she walks on his left
      for (const [r, sd] of [[c.man, -1], [c.wom, 1]]) { const g = r.g; g.position.set(x + lx * GAP * sd, 0, z + lz * GAP * sd); g.rotation.y = c.hd; animate(r, c.v, dt); }
      // holding hands: his left arm and her right reach out to each other, a little forward
      c.man.armL.rotation.set(-.15, 0, .55); c.wom.armR.rotation.set(-.15, 0, -.55);
    }
  }
  push(p) { for (const c of this.p) { if (!c.vis) continue; for (const r of [c.man, c.wom]) { const g = r.g.position, dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz); if (d < .7 && d > 1e-3) { p.x = g.x + dx / d * .7; p.z = g.z + dz / d * .7; } } } }
}
