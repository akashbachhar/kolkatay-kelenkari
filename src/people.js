import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeFigure, animate, bake, look } from './human.js';
import { makePerson, bakeModel } from './chars.js';
import { lean, R } from './kit.js';
import { SEG, POLES } from './world.js';
import { addCirc, hits, resolve, floorAt, late } from './collide.js';

const PI = Math.PI, BODY = .28, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), lerpA = (a, b, t) => a + wrap(b - a) * t;
export class People {
  constructor(scene, folk, roams = [], count = 48, lite = false, kit = null) {
    // hawkers, shopkeepers, customers, spectators: all baked into a single mesh
    // (posed from the models when they loaded, chars.js; the seeded look() draws are the same either way, so the city does not move)
    this.kit = kit; this.lite = lite; this.folk = folk;
    const m4 = new THREE.Matrix4(), list = folk.map(f => { const q = f.o?.rng || R, o = { ...look(q, f.woman ?? (q() < .35)), ...f.o }; /* Nandan's crowd brings its own random numbers: the city's sequence is untouched */ return (kit ? bakeModel(kit, o, f.pose) : bake(o, f.pose)).applyMatrix4(m4.makeRotationY(f.ry).setPosition(f.x, f.y || 0, f.z)); });
    // merged by district (300 m squares), so only the crowd near the camera is drawn
    { const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), cells = new Map(); folk.forEach((f, i) => { const k = Math.floor(f.x / 300) + ',' + Math.floor(f.z / 300); (cells.get(k) || cells.set(k, []).get(k)).push(list[i]); });
      for (const l of cells.values()) { const me = new THREE.Mesh(lean(mergeGeometries(l)), mat); me.castShadow = !lite; scene.add(me); } }
    for (const f of folk) (f.late ? late : g => g())(() => addCirc(f.x, f.z, .24, (f.y || 0) + 1.7, f.y || 0)); // standing people are in the way too (a later landmark's after settle(), collide.js)
    // walkers and visitors (police at Lalbazar too): from the Quaternius models when they loaded (chars.js), else drawn
    const rig = ov => { const o = ov ? { ...look(Math.random, false), ...ov } : look(), r = kit ? makePerson(kit, o, lite) : makeFigure(o); r.g.visible = false; scene.add(r.g); return [r, o]; };
    this.w = []; // pavement walkers
    for (let i = 0; i < count; i++) { const [r, o] = rig(); this.w.push({ rig: r, seg: null, sp: o.woman ? .95 + Math.random() * .35 : 1.1 + Math.random() * .6, x: 0, z: 0 }); }
    this.r = []; // visitors wandering in gardens and courtyards
    for (const zn of roams) for (let i = 0; i < (lite ? Math.ceil(zn.n * .6) : zn.n); i++) { const [r, o] = rig(zn.o), q = this.spot(zn); this.r.push({ rig: r, zn, x: q[0], z: q[1], t: this.spot(zn), wait: Math.random() * 4, sp: o.woman ? .8 + Math.random() * .3 : .9 + Math.random() * .5 }); }
    this.all = [...this.w, ...this.r]; this.first = true;
  }
  spot(zn) {
    for (let t = 0; ; t++) { const lx = (Math.random() * 2 - 1) * zn.hw, lz = (Math.random() * 2 - 1) * zn.hd, q = [zn.x + lx * zn.c + lz * zn.s, zn.z - lx * zn.s + lz * zn.c]; if (t > 8 || !hits(q[0], q[1], BODY)) return q; }
  }
  // where a walker on its pavement line stands at distance s along it, `lo` metres further from the road than its lane
  at(w, s, lo) { const o = w.side * (w.off + lo); return [w.seg.ax + w.tx * s + w.tz * o, w.seg.az + w.tz * s - w.tx * o]; }
  // is (x, z) taken by a wall, stall, step too high, lamp post, vehicle, the player or another person?
  taken(x, z, me, p) {
    if (hits(x, z, BODY)) return true;
    if (Math.abs(p.x - x) < .75 && Math.abs(p.z - z) < .75) return true;
    for (const o of this.all) if (o !== me && o.vis && !(o.down > 0) && Math.abs(o.x - x) < .6 && Math.abs(o.z - z) < .6) return true;
    for (const l of POLES.list) if (!l.down && Math.abs(l.x - x) < .4 && Math.abs(l.z - z) < .4) return true;
    for (const v of this.traffic?.v || []) {
      const dx = x - v.x, dz = z - v.z; if (dx * dx + dz * dz > 64) continue;
      const c = Math.cos(v.a), s = Math.sin(v.a); if (Math.abs(dx * c - dz * s) < v.hl + BODY + .1 && Math.abs(dx * s + dz * c) < v.hw + BODY + .1) return true;
    }
    return false;
  }
  place(w, p, fresh) {
    for (let t = 0; t < 14; t++) {
      const s = SEG[(Math.random() * SEG.length) | 0], f = Math.random(), x = s.ax + (s.bx - s.ax) * f, z = s.az + (s.bz - s.az) * f, d = Math.hypot(x - p.x, z - p.z);
      if (d > 125 || d < (fresh ? 12 : 55)) continue;
      const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
      Object.assign(w, { seg: s, len, s: f * len, dir: Math.random() < .5 ? 1 : -1, side: Math.random() < .5 ? 1 : -1, tx: (s.bx - s.ax) / len, tz: (s.bz - s.az) / len, off: s.w / 2 + 1.5 + Math.random() * 1.4, lo: 0, lt: 0, v: w.sp, wait: 0, back: 0 });
      const q = this.at(w, w.s, 0); if (hits(q[0], q[1], BODY)) continue;
      [w.x, w.z] = q; w.hd = Math.atan2(w.tx * w.dir, w.tz * w.dir); w.rig.g.visible = w.vis = true; return;
    }
    w.seg = null; w.rig.g.visible = w.vis = false;
  }
  fall(o, dt) { // knocked over by a car: flung, lies a while, then gets up
    o.down -= dt; o.x += o.fx * dt; o.z += o.fz * dt; const d = 1 - Math.min(1, 3.5 * dt); o.fx *= d; o.fz *= d;
    const k = o.down <= 0 ? 0 : o.down < 1.2 ? o.down / 1.2 : Math.min(1, (7 - o.down) * 5), g = o.rig.g; g.position.set(o.x, .14 * k, o.z); g.rotation.x = -PI / 2 * k;
  }
  // face where you are going, turning at a person's pace, and stand on whatever step is underfoot
  pose(o, dt, sp, face) {
    if (face !== null) o.hd = lerpA(o.hd ?? face, face, Math.min(1, dt * 5)); else o.hd ??= Math.random() * 6;
    const g = o.rig.g; o.y = floorAt(o.x, o.z, o.y || 0); g.position.set(o.x, o.y, o.z); g.rotation.y = o.hd; animate(o.rig, sp, dt);
  }
  update(dt, p, traffic) {
    this.traffic = traffic; const q = { x: 0, z: 0 };
    for (const w of this.w) {
      const far = Math.hypot(w.x - p.x, w.z - p.z);
      if (w.down > 0) { this.fall(w, dt); if (w.down <= 0) w.dazed = true; continue; }
      if (w.dazed) { animate(w.rig, 0, dt); if (far > 60) { w.dazed = false; this.place(w, p, false); } continue; }
      if (!w.seg || far > 135) { this.place(w, p, !w.seg && this.first || far > 320); if (!w.seg) continue; }
      if (dt <= 0) continue;
      // look a step ahead on the current line; if it is taken, sidestep to a free line, else stop, wait and turn back
      const look = (lo, d) => { const a = this.at(w, w.s + w.dir * d, lo); return this.taken(a[0], a[1], w, p); };
      const minLo = w.seg.w / 2 + .5 - w.off; let want = w.sp;
      if (look(w.lo, .9) || look(w.lt, .9)) {
        let best = null;
        const rt = -w.side * w.dir; // keep to your right, as people coming the other way do too
        for (const d of [.6, -.6, 1.2, -1.2, 1.8, -1.8]) { const lt = w.lo + d * rt; if (lt < minLo || lt > 3) continue; if (!look(lt, .9) && !look(lt, 1.8)) { best = lt; break; } }
        if (best !== null) { w.lt = best; want = w.sp * .7; } else { want = 0; w.wait += dt; if (w.wait > 1.2 + Math.random()) { w.dir *= -1; w.wait = 0; } }
      } else { w.wait = 0; if (w.lt !== 0 && (w.back -= dt) < 0) { w.back = .6; if (!look(0, 1.2) && !look(0, 2.5) && !look(w.lo * .5, .8)) w.lt = 0; } }
      const turn = Math.cos(wrap(w.hd - Math.atan2(w.tx * w.dir, w.tz * w.dir))); if (turn < .3) want = 0; // turning round on the spot
      w.v += Math.max(-dt * 3, Math.min(dt * 1.6, want - w.v));
      const side = Math.max(-dt * .9, Math.min(dt * .9, w.lt - w.lo)); w.lo += side;
      w.s += w.dir * w.v * dt; if (w.s > w.len - 1) w.dir = -1; else if (w.s < 1) w.dir = 1;
      [q.x, q.z] = this.at(w, w.s, w.lo); resolve(q, BODY); // never inside a wall, whatever happens
      const mx = q.x - w.x, mz = q.z - w.z, md = Math.hypot(mx, mz); w.x = q.x; w.z = q.z;
      this.pose(w, dt, Math.min(md / dt, w.sp * 1.2), md > dt * .15 ? Math.atan2(mx, mz) : Math.atan2(w.tx * w.dir, w.tz * w.dir));
    }
    for (const r of this.r) {
      const g = r.rig.g, on = Math.hypot(r.zn.x - p.x, r.zn.z - p.z) < 230; g.visible = r.vis = on; if (!on) continue;
      if (r.down > 0) { this.fall(r, dt); continue; }
      if (dt <= 0) continue;
      r.v ??= 0; let want = 0, face = null;
      if (r.wait > 0) r.wait -= dt;
      else {
        const dx = r.t[0] - r.x, dz = r.t[1] - r.z, d = Math.hypot(dx, dz);
        if (d < .5) { r.wait = 1 + Math.random() * 6; r.t = this.spot(r.zn); }
        else { // head for the target, bending round anything in the way; give up on it if boxed in
          const a0 = Math.atan2(dx, dz); let a = null;
          for (const da of [0, .45, -.45, .9, -.9, 1.4, -1.4]) { const t = a0 + da; if (!this.taken(r.x + Math.sin(t) * .9, r.z + Math.cos(t) * .9, r, p)) { a = t; break; } }
          if (a === null) { r.wait = .6 + Math.random(); r.t = this.spot(r.zn); }
          else { r.a = r.a === undefined ? a : lerpA(r.a, a, Math.min(1, dt * 4)); want = r.sp * (.55 + .45 * Math.max(0, Math.cos(r.a - a0))) * Math.min(1, d); face = r.a; }
        }
      }
      r.v += Math.max(-dt * 3, Math.min(dt * 1.6, want - r.v));
      if (r.v > .01 && r.a !== undefined) { q.x = r.x + Math.sin(r.a) * r.v * dt; q.z = r.z + Math.cos(r.a) * r.v * dt; resolve(q, BODY); r.x = q.x; r.z = q.z; }
      this.pose(r, dt, r.v, face);
    }
    this.first = false;
  }
  push(p) {
    const R = .8, f = (x, z) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < R && d > 1e-3) { p.x = x + dx / d * R; p.z = z + dz / d * R; } };
    for (const w of this.w) if (w.seg && !(w.down > 0)) f(w.x, w.z); for (const r of this.r) if (r.rig.g.visible && !(r.down > 0)) f(r.x, r.z);
  }
  hitAt(x, z, fx, fz, snd) { // the nearest person within reach of a punch falls over
    let best = null, bd = .95;
    for (const o of [...this.w.filter(w => w.seg), ...this.r.filter(r => r.rig.g.visible)]) { if (o.down > 0) continue; const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; best = o; } }
    if (best) { best.down = 7; best.dazed = false; best.fx = fx * 2.2; best.fz = fz * 2.2; snd.yelp(best.x, best.z); }
    return best;
  }
  carHit(v, snd) { // a moving car knocks down anyone it touches
    const sp = v.sp; if (Math.abs(sp) < 1.5) return 0;
    const c = Math.cos(v.a), s = Math.sin(v.a); let n = 0;
    const test = (o, vis) => {
      if (!vis || o.down > 0) return; const dx = o.x - v.x, dz = o.z - v.z; if (dx * dx + dz * dz > 80) return;
      const lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) > v.hl + .3 || Math.abs(lz) > v.hw + .3) return;
      const side = Math.sign(lz || 1) * 3; o.down = 7; o.dazed = false; o.fx = c * sp * .7 + s * side; o.fz = -s * sp * .7 + c * side; n++; snd.yelp(o.x, o.z);
    };
    for (const w of this.w) test(w, !!w.seg); for (const r of this.r) test(r, r.rig.g.visible);
    return n;
  }
}
