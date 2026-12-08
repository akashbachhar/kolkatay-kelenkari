import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, PI } from './kit.js';
import { addCirc } from './collide.js';

// Traffic lights at the junctions of the traffic graph where three or more roads meet. A junction has two phases: the roads
// along one axis have green while the roads across it wait at red, and every CYCLE seconds they swap, so a red lasts 30 s.
// Only red and green are ever lit (the amber lens stays dark). Junctions start at different points of the cycle (from where
// they are, not from a random number: the city's sequence is not touched).
// One post per approach, on the left kerb at the stop line (traffic keeps left), the head facing the oncoming traffic: a black
// housing with three hooded lenses on a backplate. Vehicles stop with their nose at the stop line (traffic.js); each post is a
// collider. Drawn instanced, refilled with the posts within reach (`near`: 200 m, phones 130 m) as the player moves.
export const CYCLE = 30;
const LIT = { r: new THREE.Color(4.5, .3, .15), g: new THREE.Color(.25, 3.6, 1.4) }, DIM = { r: new THREE.Color(.16, .025, .02), a: new THREE.Color(.16, .1, .015), g: new THREE.Color(.02, .1, .05) };
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

export class Signals {
  constructor(scene, E) {
    this.t = 0; this.near = 200; this.posts = []; this.lx = 1e9; this.lz = 1e9;
    const nodes = [...new Set(E.map(e => e.a))].filter(n => n.out.length >= 3);
    for (const n of nodes) {
      const inc = n.out.map(e => e.rev), a0 = Math.atan2(inc[0].tz, inc[0].tx), sig = { off: hash(n.x, n.z) * CYCLE * 2 };
      for (const e of inc) e.grp = Math.abs(Math.cos(Math.atan2(e.tz, e.tx) - a0)) > .7 ? 0 : 1;
      for (const e of inc) {
        const cross = Math.max(0, ...inc.filter(o => o.grp !== e.grp).map(o => o.w)) || Math.max(...inc.map(o => o.w));
        e.stop = Math.min(cross / 2 + 2.5, e.len - 4); e.sig = sig; // the stop line, metres before the junction's centre
        const off = e.w / 2 + .7, x = n.x - e.tx * e.stop + e.tz * off, z = n.z - e.tz * e.stop - e.tx * off; // on the left kerb
        this.posts.push({ x, z, ry: Math.atan2(e.tz, -e.tx), e }); addCirc(x, z, .14, 3.4);
      }
    }
    // the post (pole, base, housing, backplate, hoods) facing +x, and its three lenses
    const L = [new THREE.CylinderGeometry(.06, .07, 3.0, 8).translate(0, 1.5, 0), new THREE.BoxGeometry(.26, .3, .26).translate(0, .15, 0),
      new THREE.BoxGeometry(.22, .82, .3).translate(.05, 2.95, 0), new THREE.BoxGeometry(.02, 1.0, .48).translate(-.07, 2.95, 0)];
    for (const y of [3.2, 2.95, 2.7]) { L.push(new THREE.BoxGeometry(.16, .015, .22).translate(.24, y + .1, 0)); for (const s of [-1, 1]) L.push(new THREE.BoxGeometry(.16, .12, .012).translate(.24, y + .045, s * .105)); }
    const lens = y => new THREE.CircleGeometry(.085, 14).rotateY(PI / 2).translate(.165, y, 0), N = this.posts.length;
    const im = (g, m) => { const i = new THREE.InstancedMesh(g, m, Math.max(1, N)); i.count = 0; i.frustumCulled = false; scene.add(i); return i; };
    this.body = im(mergeGeometries(L.map(g => g.index ? g.toNonIndexed() : g)), M.iron || M.dark); this.body.castShadow = true;
    this.lens = { r: im(lens(3.2), new THREE.MeshBasicMaterial()), a: im(lens(2.95), new THREE.MeshBasicMaterial()), g: im(lens(2.7), new THREE.MeshBasicMaterial()) };
    for (const [c, l] of Object.entries(this.lens)) for (let i = 0; i < Math.max(1, N); i++) l.setColorAt(i, DIM[c]);
    // the white stop line across the lanes coming in (painted on the road, held above it like the road markings), from the
    // centre line to the kerb: one unit wide here, stretched to each road (refill)
    this.line = im(new THREE.PlaneGeometry(.35, 1).rotateX(-PI / 2), M.paint); this.line.castShadow = false; this.line.receiveShadow = true; this.line.renderOrder = M.paint.userData.order || 0;
    this.on = []; this.o3 = new THREE.Object3D();
  }
  // is the light red for traffic on edge e (heading for its junction e.b)?
  red(e) { return !!e.sig && (Math.floor((this.t + e.sig.off) / CYCLE) & 1) !== e.grp; }
  update(dt, p) {
    this.t += dt;
    if ((p.x - this.lx) ** 2 + (p.z - this.lz) ** 2 > 100) { // refill with the posts near the player
      this.lx = p.x; this.lz = p.z; const r2 = this.near * this.near, o = this.o3; this.on = this.posts.filter(q => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < r2);
      this.on.forEach((q, i) => {
        o.position.set(q.x, 0, q.z); o.rotation.set(0, q.ry, 0); o.scale.set(1, 1, 1); o.updateMatrix(); this.body.setMatrixAt(i, o.matrix); for (const l of Object.values(this.lens)) l.setMatrixAt(i, o.matrix);
        const e = q.e, n = e.b, w = e.w / 2 - .4; // the line: the stop line's centre, half the road to the left, across it
        o.position.set(n.x - e.tx * (e.stop - .3) + e.tz * (w / 2 + .2), .02, n.z - e.tz * (e.stop - .3) - e.tx * (w / 2 + .2)); o.scale.set(1, 1, w); o.updateMatrix(); this.line.setMatrixAt(i, o.matrix);
      });
      for (const m of [this.body, this.line, ...Object.values(this.lens)]) { m.count = this.on.length; m.instanceMatrix.needsUpdate = true; }
    }
    this.on.forEach((q, i) => { const r = this.red(q.e); this.lens.r.setColorAt(i, r ? LIT.r : DIM.r); this.lens.g.setColorAt(i, r ? DIM.g : LIT.g); });
    this.lens.r.instanceColor.needsUpdate = this.lens.g.instanceColor.needsUpdate = true;
  }
}
