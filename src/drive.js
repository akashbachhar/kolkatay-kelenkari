import * as THREE from 'three';
import { resolve, solid } from './collide.js';
import { bankX, BRIDGE as B, X1, Z0, Z1, RACE } from './data.js';
import { POLES } from './world.js';
import { M, Kit } from './kit.js';
import { taxiKit, TRAM_FLOOR } from './traffic.js';
import { CARS, carCabin, carPaint, isCar } from './cars.js';
import { makeFigure, look } from './human.js';
import { makePerson } from './chars.js';
import { ICON } from './touch.js';
import { Score, PTS } from './score.js';

// Take any taxi or bus and drive it. E/F enter or leave, W/S throttle and reverse, A/D steer, Space brake, V view, H horn.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), $ = id => document.getElementById(id), UP = new THREE.Vector3(0, 1, 0), O3 = new THREE.Object3D(), V3 = new THREE.Vector3();
const NAME = { 0: 'Yellow taxi', 1: 'Bus', 4: 'Double-decker bus', 5: 'Motorbike' }, BIG = v => v.k === 1 || v.k === 4;
for (const [k, c] of Object.entries(CARS)) NAME[k] = c.name; // the private cars (cars.js)
// where the hero sits at the wheel (vehicle space: x forward, z to the right; y the seat under his hips), and how he holds on:
// at a steering wheel, hands forward at chest height; on a motorbike, leaning to the bars, knees up
// The Ambassador's headliner is at 1.475 m: in the taxi he sinks into the bench, leans back on it and is drawn a little smaller
// (CAB_S), or his head came up through the roof
const CAB_S = .92;
const SEAT = { 0: [.08, .62, .4], 1: [3.5, 1.35, .7], 4: [3.5, 1.24, .7], 5: [-.24, .8, 0] }; // on the bike well forward on the saddle, so his (short) arms reach the grips
const SCALE = { 0: CAB_S }; for (const [k, c] of Object.entries(CARS)) { SEAT[k] = c.seat; SCALE[k] = c.S; } // each car's seat, and how big he is drawn there (low roofs)
const EYE = [.09, .1]; // first person: the eyes, forward of and above the head bone (metres)
const HOLD = {
  car: { legL: [-1.75, 0, 0], legR: [-1.75, 0, 0], shinL: [1.0, 0, 0], shinR: [1.0, 0, 0], /* knees up, feet forward on the pedals (hanging straight down they went through the floor) */ armL: [-1.1, 0, .12], armR: [-1.1, 0, -.12], foreL: [-.35, 0, 0], foreR: [-.35, 0, 0], body: [-.2, 0, 0], head: [.12, 0, 0] }, // leaning back on the bench, chin down a little
  bus: { legL: [-1.45, 0, 0], legR: [-1.45, 0, 0], shinL: [1.4, 0, 0], shinR: [1.4, 0, 0], armL: [-1.25, 0, .3], armR: [-1.25, 0, -.3], foreL: [-.25, 0, 0], foreR: [-.25, 0, 0], body: [.12, 0, 0] }, // the big flat wheel, nearly at shoulder height
  bike: { legL: [-1.25, 0, -.16], legR: [-1.25, 0, .16], /* knees out round the tank, hands out to the grips (the figure's armL/legL are on its right, −x) */ shinL: [1.45, 0, 0], shinR: [1.45, 0, 0], armL: [-1.3, 0, -.2], armR: [-1.3, 0, .2], foreL: [-.2, 0, 0], foreR: [-.2, 0, 0], body: [.6, 0, 0], head: [-.5, 0, 0] },
};
// the steering wheel turns st·SPIN radians (under a quarter turn either way, so the hands never have to cross)
const SPIN = 1.5;
// hands on the rim at ten to two (GRIP_A from the top), following it as it turns: each arm is solved every frame by two-bone IK
// (ik() below), the knuckles just outside and in front of the rim so the closed fingers wrap round it
const GRIP_A = Math.PI / 3, GRIPS = [.4, 1.06, .31] /* the motorbike's handlebar grips (traffic.js bikeKit), vehicle space */, ARMS = ['armL', 'foreL', 'armR', 'foreR'];
// fingers closed round the rim or the handlebar grip: each joint bent about its own bend axis (local +z on these models). The
// bones are set outright from the clip's pose kept at the start (never added to), so the bend cannot pile up from frame to frame
// on the bike the hand is placed whole round the grip: [how far to the front of the top the middle knuckle sits, how steeply the
// back of the hand slopes down over the grip (per unit forward), the knuckle's distance from the grip's axis]
const BIKE_HAND = [.5, .35, .04];
// the finger joints (bones 2, 3 and 4: bone 1 runs from the wrist across the palm) bend about their own x, the line of the
// knuckles (y runs along the finger, z out of the back of the hand), negative towards the palm, on both hands
const CURL = [-.6, -.85, -.6], FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'], FAX = new THREE.Vector3(1, 0, 0), Q = new THREE.Quaternion();
const _fq = new THREE.Quaternion(), _fs = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion(), _pw = new THREE.Quaternion();
// turn bone b (about its joint, in world space) by q, then refresh it and everything below it
function turn(b, q) { b.getWorldQuaternion(_w); b.parent.getWorldQuaternion(_pw); b.quaternion.copy(_pw.invert().multiply(q).multiply(_w)); b.updateMatrixWorld(true); }

function confine(p) { // the same limits as on foot: river, bridge deck, city edge; and no cars inside the race course
  let hit = false;
  if (RACE.a) { const ex = (p.x - RACE.x) / RACE.a, ez = (p.z - RACE.z) / RACE.b, r = Math.hypot(ex, ez); if (r < 1 && r > 1e-4) { p.x = RACE.x + ex / r * RACE.a; p.z = RACE.z + ez / r * RACE.b; hit = true; } } const bx = bankX(p.z) + 2;
  if (p.x < bx) {
    const ax = p.x - B.x, az = p.z - B.z, sn = Math.sin(B.ry), cs = Math.cos(B.ry), a = ax * B.dx + az * B.dz, l = ax * sn + az * cs;
    if (a > -4 && a < B.end + 1 && Math.abs(l) < 9) {
      if (a > B.end - 3) { p.x -= B.dx * (a - B.end + 3); p.z -= B.dz * (a - B.end + 3); hit = true; }
      if (Math.abs(l) > 6.4) { const e = l - Math.sign(l) * 6.4; p.x -= sn * e; p.z -= cs * e; hit = true; }
    } else { p.x = bx; hit = true; }
  }
  if (p.x > X1 - 120) { p.x = X1 - 120; hit = true; } if (p.z < Z0 + 60) { p.z = Z0 + 60; hit = true; } if (p.z > Z1 - 50) { p.z = Z1 - 50; hit = true; }
  return hit;
}

// a steering wheel on its column (o.wheel centre, o.r radius, o.tilt back towards flat), in vehicle space; spin turns it
function wheel(o) {
  const tilt = new THREE.Group(); tilt.position.set(...o.wheel); tilt.rotation.z = -o.tilt;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.03, .04, .6, 8).rotateZ(Math.PI / 2).translate(.3, 0, 0), M.dark); tilt.add(col);
  const spin = new THREE.Group(); tilt.add(spin);
  spin.add(new THREE.Mesh(new THREE.TorusGeometry(o.r, o.r * .1, 8, 32).rotateY(Math.PI / 2), M.dark));
  spin.add(new THREE.Mesh(new THREE.CylinderGeometry(o.r * .22, o.r * .22, .06, 14).rotateZ(Math.PI / 2), M.chrome));
  for (const a of [0, 2.1, 4.2]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.025, o.r, .03).translate(0, o.r / 2, 0), M.dark); sp.rotation.x = a; spin.add(sp); }
  return { tilt, spin };
}
// the inside of the cab for first person (vehicle space, x forward, z right; the driver sits right, at z .4): the whole body
// without the flat lid the passing taxis have over the cabin, and a fitted-out Ambassador cabin: front bench in a checked cotton
// cover, rear bench, floor and footwell with three pedals, door panels with armrests, handles and winders, a wood-faced dash with
// the instrument pod and glovebox, headliner, sun visors, and a marigold garland hanging from the mirror
function seatCover() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#6e1f22'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(236,222,196,.22)'; g.fillRect(i * 8, 0, 2, 64); g.fillRect(0, i * 8, 64, 2); }
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) { g.fillStyle = 'rgba(20,10,10,.12)'; g.fillRect(i * 8 + 2, j * 8 + 2, 6, 6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  return new THREE.MeshStandardMaterial({ map: t, roughness: .95 });
}
function taxiCabin(P = null) { // P: the private Ambassador's paint (cars.js), else the yellow cab
  const g = taxiKit(true, P).build(), k = new Kit(), PI = Math.PI, cover = seatCover();
  const vinyl = new THREE.MeshStandardMaterial({ color: '#4a1618', roughness: .55 }), carpet = new THREE.MeshStandardMaterial({ color: '#1d1a18', roughness: 1 });
  const fascia = new THREE.MeshStandardMaterial({ color: '#4f3220', roughness: .45 }), cream = new THREE.MeshStandardMaterial({ color: '#d9cfb8', roughness: .9 }), dial = new THREE.MeshStandardMaterial({ color: '#efe7d2', roughness: .4, emissive: '#3a3020', emissiveIntensity: .4 });
  const cyl = (r, h, s = 16) => new THREE.CylinderGeometry(r, r, h, s);
  // floor, transmission hump, footwell walls and the firewall
  k.box(carpet, 2.6, .04, 1.56, -.3, .3, 0); k.box(carpet, 2.4, .1, .22, -.35, .3, 0); k.box(carpet, .06, .66, 1.56, .99, .3, 0);
  // front bench: cushion with a rolled front edge, backrest leaning back, all under the cotton cover
  k.box(cover, .64, .19, 1.48, .1, .45, 0); k.add(cover, cyl(.075, 1.48, 12).rotateX(PI / 2), .4, .57, 0);
  k.add(cover, new THREE.BoxGeometry(.13, .62, 1.48), -.19, .95, 0, 0, 0, .2); k.add(cover, cyl(.07, 1.48, 12).rotateX(PI / 2), -.25, 1.25, 0);
  k.box(vinyl, .64, .15, 1.52, .1, .32, 0); // the seat base
  // rear bench
  k.box(cover, .55, .17, 1.48, -.98, .45, 0); k.add(cover, new THREE.BoxGeometry(.13, .58, 1.48), -1.33, .9, 0, 0, 0, .22); k.box(vinyl, .55, .14, 1.52, -.98, .32, 0);
  // door panels with a chrome sill, armrest, door pull and window winder
  for (const s of [-1, 1]) {
    k.box(vinyl, 2.45, .76, .04, -.3, .3, s * .79); k.box(M.chrome, 2.45, .025, .05, -.3, 1.055, s * .785);
    for (const x of [.25, -.95]) {
      k.box(vinyl, .32, .05, .07, x, .8, s * .755); k.box(M.chrome, .1, .02, .03, x + .2, .93, s * .765); // armrest, handle
      k.add(M.chrome, cyl(.03, .02, 10).rotateX(PI / 2), x - .2, .9, s * .765); k.box(M.chrome, .012, .07, .012, x - .2, .9, s * .755); // winder
    }
  }
  // dash: wood fascia facing the driver, instrument pod in front of him, glovebox on the left, a shelf under it
  k.box(M.dark, .34, .14, 1.52, .85, .96, 0); k.add(M.dark, cyl(.07, 1.52, 12).rotateX(PI / 2), .7, 1.06, 0); // padded top, its rolled edge
  k.box(fascia, .03, .2, 1.5, .675, .8, 0); k.box(M.dark, .2, .1, 1.4, .82, .62, -.05);
  k.add(M.dark, cyl(.085, .06, 20).rotateZ(PI / 2), .655, .93, .4); k.add(dial, new THREE.CircleGeometry(.072, 24), .623, .93, .4, -PI / 2);
  for (const z of [.25, .55]) { k.add(M.dark, cyl(.04, .04, 14).rotateZ(PI / 2), .655, .9, z); k.add(dial, new THREE.CircleGeometry(.032, 16), .633, .9, z, -PI / 2); }
  k.add(M.chrome, new THREE.BoxGeometry(.003, .006, .06), .621, .93, .4, 0, .9); // the needle
  k.box(fascia, .015, .1, .3, .655, .86, -.42); k.box(M.chrome, .02, .015, .05, .65, .93, -.42); // glovebox
  k.add(M.chrome, cyl(.015, .03, 8).rotateZ(PI / 2), .66, .86, .16); // ignition
  // pedals: clutch, brake, accelerator
  for (const [z, w] of [[.6, .07], [.44, .07], [.26, .05]]) { k.box(M.dark, .02, .12, .012, .8, .4, z); k.add(M.tyre, new THREE.BoxGeometry(.02, .07, w), .76, .42, z, 0, 0, -.5); }
  // column gear stalk (the Ambassador's column shift)
  k.beam(M.chrome, [.5, 1.0, .33], [.42, .98, .14], .012); k.add(M.dark, new THREE.SphereGeometry(.022, 8, 6), .42, .98, .14);
  // headliner, sun visors, mirror with a marigold garland
  k.box(cream, 1.95, .015, 1.5, -.22, 1.475, 0);
  for (const s of [-1, 1]) k.add(cream, new THREE.BoxGeometry(.18, .015, .38), .6, 1.45, s * .4, 0, 0, -.25);
  // the mirror hangs just behind the top of the windscreen, the garland under it
  k.beam(M.dark, [.75, 1.475, 0], [.81, 1.4, 0], .018); k.box(M.dark, .03, .065, .22, .81, 1.33, 0); k.add(M.chrome, new THREE.PlaneGeometry(.2, .05), .794, 1.3625, 0, -PI / 2);
  for (let i = 0; i <= 14; i++) { const t = i / 14, z = (t - .5) * .14, y = 1.325 - Math.sin(t * PI) * .11; k.add(i % 3 ? M.orange : M.yellow, new THREE.SphereGeometry(.013, 7, 5), .79, y, z); }
  k.add(M.red, new THREE.SphereGeometry(.017, 7, 5), .79, 1.2, 0);
  const cab = k.build(); g.add(cab); return g;
}
// cockpits for first-person driving, in vehicle space (x forward, z to the driver's right side)
function cockpits(scene) {
  const out = {}, mk = (k, o) => {
    const g = new THREE.Group(), add = (mat, geo, x, y, z) => { const me = new THREE.Mesh(geo, mat); me.position.set(x, y, z); g.add(me); return me; }, box = (mat, w, h, d, x, y, z) => add(mat, new THREE.BoxGeometry(w, h, d), x, y, z);
    if (o.cabin) g.add(o.cabin()); else if (o.dash) { // the taxi has a whole cabin of its own; the buses are fitted out inside (traffic.js busInside), so only the wheel
      box(M.dark, o.dash[3], o.dash[4], o.dash[5], o.dash[0], o.dash[1], o.dash[2]); box(M.seatr, o.dash[3] * .7, .05, o.dash[5], o.dash[0] - o.dash[3] * .15, o.dash[1] + o.dash[4] / 2 + .02, o.dash[2]);
      box(M.P.cream, o.roof[3], .03, o.roof[5], o.roof[0], o.roof[1], o.roof[2]);
      for (const s of [-1, 1]) box(o.door, o.side[3], o.side[4], .04, o.side[0], o.side[1], s * o.side[2]);
      if (o.hump) box(M.khaki, ...o.hump);
      const gauge = add(new THREE.MeshStandardMaterial({ color: '#f3ecd8', roughness: .5 }), new THREE.CircleGeometry(o.r * .32, 20), o.wheel[0] + .16, o.dash[1] + o.dash[4] / 2 - .04, o.wheel[2]); gauge.rotation.y = -Math.PI / 2;
    }
    const { tilt, spin } = wheel(o); g.add(tilt);
    g.visible = false; scene.add(g); out[k] = { g, spin, eye: o.eye, down: o.down, o, paint: o.paint };
  };
  // [x, y, z, w, h, d] boxes; wheel = centre; tilt = how far the wheel leans back towards horizontal
  mk(0, { eye: [-.04, 1.3, .4], down: .26, cabin: taxiCabin, wheel: [.56, 1.06, .4], r: .16, tilt: .45 });
  mk(1, { eye: [3.55, 2.1, .7], down: .2, wheel: [4.0, 1.78, .7], r: .27, tilt: 1.05 });
  mk(4, { eye: [3.55, 1.98, .7], down: .18, wheel: [4.0, 1.66, .7], r: .27, tilt: 1.05 });
  // the private cars: each its own cabin, in a paint of its own that takes the colour of the car you are in (camera())
  for (const [k, c] of Object.entries(CARS)) { const P = carPaint().clone(); mk(+k, { eye: c.eye, down: c.down, wheel: c.wheel, r: c.r, tilt: c.tilt, paint: P, cabin: +k === 10 ? () => taxiCabin(P) : () => carCabin(+k, P) }); }
  { const g = new THREE.Group(); g.visible = false; scene.add(g); out[5] = { g, spin: new THREE.Group(), eye: [.02, 1.6, 0], down: .22, bike: true }; } // on a motorbike you simply look over the bars
  return out;
}

export class Drive {
  constructor(player, traffic, sound, hud, camera, people) {
    this.cock = cockpits(player.root.parent);
    // in third person the hero model holds a wheel of his own (the cockpit only shows in first person); it rides on his root,
    // which sits in vehicle space while he drives
    this.wh = {}; for (const k of [0, 1, 4, ...Object.keys(CARS).map(Number)]) { const w = wheel(this.cock[k].o); w.tilt.visible = false; player.root.add(w.tilt); this.wh[k] = w; }
    this.pl = player; this.tr = traffic; this.snd = sound; this.hud = hud; this.cam = camera; this.pp = people; this.v = null; this.near = null; this.fp = false; this.st = 0; this.look = 0; this.n = 0; this.playing = false; this.shake = 0;
    // the drivers who get turned out of their cabs
    this.dr = []; this.di = 0; for (let i = 0; i < 4; i++) { const o = { ...look(Math.random, false), top: '#b9a77a', bottom: '#3d3a33', full: true, kurta: true }, r = people?.kit ? makePerson(people.kit, o, people.lite) : makeFigure(o); r.g.visible = false; player.root.parent.add(r.g); this.dr.push(r); } // khaki: a driver's uniform (kurta: never the suit)
    addEventListener('keydown', e => { if (e.repeat || !this.playing || this.paused) return; if (e.code === 'KeyE' || e.code === 'KeyF') this.toggle(); if (e.code === 'KeyV') this.view(); if (e.code === 'KeyH' && this.v) this.snd.horn(this.v.x, this.v.z, BIG(this.v) ? 1 : 0, 1.6); });
    const btn = (id, fn) => $(id)?.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(); });
    btn('bCar', () => this.toggle()); btn('bView', () => this.view());
  }
  view() { if (this.v) { this.fp = !this.fp; this.cam.near = this.fp ? .05 : .3; this.cam.updateProjectionMatrix(); if (!this.fp) for (const c of Object.values(this.cock)) c.g.visible = false; this.hud.toast(this.fp ? '<small>VIEW</small>First person' : '<small>VIEW</small>Third person'); } }
  find() { // nearest vehicle within reach (a tram: to ride in, not to drive)
    const p = this.pl.pos; let best = null, bd = 2.4;
    for (const v of this.tr.v) {
      if (v.k === 3 || v.k === 6) continue; const dx = p.x - v.x, dz = p.z - v.z; if (dx * dx + dz * dz > 100) continue;
      const c = Math.cos(v.a), s = Math.sin(v.a), lx = dx * c - dz * s, lz = dx * s + dz * c, d = Math.hypot(Math.max(0, Math.abs(lx) - v.hl), Math.max(0, Math.abs(lz) - v.hw));
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  toggle(force) {
    const pl = this.pl; if (pl.ride || pl.held || (force && !this.v)) return;
    if (this.tram) return this.offTram();
    if (!this.v) {
      const v = this.find(); if (!v) return;
      if (v.k === 2) return this.onTram(v);
      const fx = Math.cos(v.a), fz = -Math.sin(v.a), rx = Math.sin(v.a), rz = Math.cos(v.a), had = !v.own;
      if (had) { // the driver is turned out and stands by his door, shaking his fist
        const r = this.dr[this.di++ % this.dr.length], off = v.hw + 1.1, fo = BIG(v) ? 3.6 : .3; r.g.visible = true; r.g.position.set(v.x + rx * off + fx * fo, 0, v.z + rz * off + fz * fo); r.t = 0; r.car = v; this.snd.yelp(v.x, v.z); this.police?.offence(v.x, v.z, 'steal', 20);
      } // an empty, parked vehicle is free to take: no case, wherever it stands
      if (had || (v.park && !v.taken)) v.k === 0 ? Score.add(PTS.taxi, 'Stole a taxi') : isCar(v) ? Score.add(PTS.taxi, 'Stole a car') : v.k === 5 ? Score.add(PTS.taxi, 'Stole a bike') : Score.add(PTS.bus, 'Stole a bus');
      v.taken = true;
      if (pl.rig.anim && this.hip == null) { pl.root.updateMatrixWorld(true); this.hip = pl.rig.bone('Hips').getWorldPosition(V3).y - pl.root.position.y; this.footRef(); } // how high his hips are when he stands, and how his feet hang
      v.hero = !!pl.rig.anim; // the hero model sits at the wheel (seat()); else the vehicle's own drawn bust of him shows
      this.v = v; v.own = true; v.me = true; v.sp = Math.max(-2, Math.min(3, v.sp)); v.kt = 0; pl.car = v; pl.root.visible = false; this.d0 = pl.dist; pl.dist = Math.max(pl.dist, BIG(v) ? 15 : v.k === 5 ? 6.5 : 8.5); pl.pitch = Math.max(pl.pitch, v.k === 4 ? .3 : .2); this.st = 0; pl.lookT = 0; pl.yaw = this.behind = Math.atan2(-Math.cos(v.a), Math.sin(v.a));
      document.body.classList.add('driving'); if ($('bJump')) $('bJump').innerHTML = ICON.brake;
      this.hud.toast(`<small>DRIVING · ${NAME[v.k].toUpperCase()}</small>${had ? 'Hey! My car!' : NAME[v.k]}${document.body.classList.contains('touch') ? '' : '<i>E exit · V view · Space brake · H horn</i>'}`);
    } else {
      const v = this.v; if (!force && Math.abs(v.sp) > 3) { this.hud.toast('<small>TOO FAST</small>Brake first, then get out', 1); return; }
      const fx = Math.cos(v.a), fz = -Math.sin(v.a); let ex = null;
      for (const s of [1, -1]) { const x = v.x - fz * s * (v.hw + .9), z = v.z + fx * s * (v.hw + .9); if (!solid(x, 1, z)) { ex = [x, z]; break; } }
      if (!ex) ex = [v.x - fx * (v.hl + .9), v.z - fz * (v.hl + .9)];
      this.seat(null); v.hero = false; v.inside = false;
      v.sp = 0; v.me = false; v.roll = 0; v.pitch = 0; this.v = null; for (const c of Object.values(this.cock)) c.g.visible = false; this.cam.near = .3; this.cam.updateProjectionMatrix(); pl.car = null; pl.pos.set(ex[0], 0, ex[1]); pl.vel.set(0, 0, 0); pl.root.visible = true; pl.dist = this.d0; pl.heading = Math.atan2(fx, fz); this.fp = false;
      document.body.classList.remove('driving'); if ($('bJump')) $('bJump').innerHTML = ICON.jump; this.snd.engine(false); $('speed').textContent = '';
    }
  }
  // a tram is ridden, never driven: he climbs aboard and stands in the aisle where he got on (never in the joint between the
  // cars), facing the way it goes, while it runs its line, stops and turns back at the end. E again: off on the kerb side.
  // The tram waits a moment for him each time. Police rules are as on foot (he is not in a vehicle of his own)
  onTram(t) {
    const pl = this.pl, c = Math.cos(t.a), s = Math.sin(t.a), lx = (pl.pos.x - t.x) * c - (pl.pos.z - t.z) * s;
    this.tram = t; t.rider = true; pl.tram = t; t.hold = Math.max(t.hold || 0, 2.5);
    this.tlx = Math.sign(lx || 1) * Math.min(7.4, Math.max(1.6, Math.abs(lx))); this.d0 = pl.dist; pl.dist = 2.6; pl.pitch = .12; pl.vel.set(0, 0, 0); pl.keys = {};
    document.body.classList.remove('nearcar'); document.body.classList.add('ontram'); this.near = null; $('hint').textContent = 'E — get off the tram'; // ontram: phones keep the car button, to get off
    this.snd.bell?.(t.x, t.z);
    this.hud.toast(`<small>TRAM · ${t.line.no}</small>Esplanade ⇄ ${t.line.to.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())}${document.body.classList.contains('touch') ? '' : '<i>E get off</i>'}`);
  }
  offTram() {
    const pl = this.pl, t = this.tram; if (!t) return;
    const fx = Math.cos(t.a), fz = -Math.sin(t.a), d = t.hw + .9, bx = t.x + fx * this.tlx, bz = t.z + fz * this.tlx;
    let ex = null; for (const s of [1, -1]) { const x = bx + (t.ox || 0) * s * d, z = bz + (t.oz || 0) * s * d; if (!solid(x, 1, z)) { ex = [x, z]; break; } }
    if (!ex) ex = [bx + (t.ox || 0) * d, bz + (t.oz || 0) * d];
    document.body.classList.remove('ontram'); t.rider = false; t.hold = Math.max(t.hold || 0, 2.5); this.tram = null; pl.tram = null; pl.pos.set(ex[0], 0, ex[1]); pl.vel.set(0, 0, 0); pl.dist = this.d0; $('hint').textContent = '';
  }
  update(dt) {
    const pl = this.pl, v = this.v;
    for (const r of this.dr) if (r.g.visible) { // turned-out drivers: angry at first, then resigned
      r.t += dt; const mad = r.t < 7 ? 1 : 0, c = this.v || r.car; r.g.rotation.y = Math.atan2(c.x - r.g.position.x, c.z - r.g.position.z);
      r.armR.rotation.x = mad * (-2.5 + Math.sin(r.t * 11) * .35); r.armL.rotation.x = mad * (-.9 + Math.sin(r.t * 7) * .2);
      if (r.anim) { r.foreR.rotation.x = mad * -1.1; r.anim(0, dt); r.t -= dt; } // a model driver stands and breathes under the shaking fist (anim counts r.t too)
    }
    if (this.tram) { const t = this.tram; if (pl.held) this.offTram(); else { // riding: carried along in the aisle
      const fx = Math.cos(t.a), fz = -Math.sin(t.a); pl.pos.set(t.x + fx * this.tlx, TRAM_FLOOR, t.z + fz * this.tlx); pl.heading = Math.atan2(fx * t.dir, fz * t.dir); return; } }
    if (!v) { if (this.n++ % 8 === 0) { const nr = this.playing && !pl.ride ? this.find() : null; if (nr !== this.near) { this.near = nr; document.body.classList.toggle('nearcar', !!nr); $('hint').textContent = nr ? (nr.k === 2 ? 'E — get on the tram' : `E — drive the ${NAME[nr.k].toLowerCase()}`) : ''; } } return; }
    if (this.near) { this.near = null; document.body.classList.remove('nearcar'); $('hint').textContent = ''; }
    const k = pl.keys, thr = Math.max(-1, Math.min(1, (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - pl.joy.y)), sr = Math.max(-1, Math.min(1, (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + pl.joy.x)), brake = !!k.Space, cs = CARS[v.k];
    // top speed: every car (taxi and private) 80 km/h (others as before), the motorbike 100 km/h (the meter shows sp × 3.2). The pull fades as the
    // speed nears `max` while the drag (.12 sp) grows, so `max` is set to settle a little above the top and the top is a hard cap
    const top = v.k === 5 ? 100 / 3.2 : cs || v.k === 0 ? 80 / 3.2 : 0, pull = cs ? cs.acc : 9;
    const max = top ? pull * top * 1.06 / (pull - .12 * top * 1.06) : v.k === 4 ? 13 : 15;
    // a bus is heavy: slow to pick up speed, longer to stop, slow at the wheel
    const big = BIG(v), was = v.sp;
    if (brake) { if (Math.abs(v.sp) > 9 && !this.sk) { this.sk = 1; this.snd.skid(); } v.sp -= Math.sign(v.sp) * Math.min(Math.abs(v.sp), (big ? 15 : 28) * dt); }
    else if (thr > .05) v.sp += (v.sp < 0 ? (big ? 14 : 24) : (big ? 4.2 : cs ? cs.acc : 9) * (1 - v.sp / max)) * thr * dt;
    else if (thr < -.05) v.sp += (v.sp > 0 ? (big ? 14 : 24) : (big ? 3.5 : 6) * (1 + v.sp / 7)) * thr * dt;
    if (top && v.sp > top) v.sp = top;
    if (!brake || Math.abs(v.sp) < 2) this.sk = 0;
    v.sp -= v.sp * (Math.abs(thr) > .05 ? .12 : big ? .3 : .5) * dt; if (Math.abs(thr) < .05 && Math.abs(v.sp) < .25) v.sp = 0;
    this.st += (sr - this.st) * Math.min(1, dt * (big ? 3 : 7));
    let fx, fz;
    if (big) { // the bus turns about its rear axle (a bicycle model): the front swings out wide, the back cuts the corner,
      // and the faster it goes the less the wheel can turn it. It leans out of the turn and dips its nose when braking, a moment late
      const REAR = -2.9, WB = 6.05, d = this.st * .62 / (1 + v.sp * v.sp * .012), yr = v.sp * Math.tan(d) / WB;
      const rx = v.x + Math.cos(v.a) * REAR + Math.cos(v.a) * v.sp * dt, rz = v.z - Math.sin(v.a) * REAR - Math.sin(v.a) * v.sp * dt;
      v.a -= yr * dt; fx = Math.cos(v.a); fz = -Math.sin(v.a); v.x = rx - fx * REAR; v.z = rz - fz * REAR;
      v.roll = (v.roll || 0) + (Math.max(-.07, Math.min(.07, v.sp * yr * .011)) - (v.roll || 0)) * Math.min(1, dt * 2.5);
    } else {
      v.a -= this.st * (v.k === 5 ? 2.2 : 1.9) / (1 + Math.abs(v.sp) * .055) * Math.max(-1, Math.min(1, v.sp / 4)) * dt;
      v.roll = this.st * Math.min(1, Math.abs(v.sp) / 14) * (v.k === 5 ? -.42 : .06); // a bike leans into the turn
      fx = Math.cos(v.a); fz = -Math.sin(v.a); v.x += fx * v.sp * dt; v.z += fz * v.sp * dt;
    }
    if (v.k !== 5 && dt > 0) { const acc = (v.sp - was) / dt; v.pitch = (v.pitch || 0) + (Math.max(-.035, Math.min(.035, acc * (big ? .005 : .003))) - (v.pitch || 0)) * Math.min(1, dt * 4); } // nose up pulling away, down braking
    const sp0 = v.sp, dir = Math.sign(sp0) || 1;
    // --- collisions: walls and trees, other vehicles, the river and city edge
    let px = 0, pz = 0;
    for (const d of [v.hl * .8, 0, -v.hl * .8]) { const q = { x: v.x + px + fx * d, z: v.z + pz + fz * d }, ox = q.x, oz = q.z; resolve(q, v.hw + .15); px += q.x - ox; pz += q.z - oz; }
    const b = this.tr.bump(v), veh = !!(b[0] || b[1]); px += b[0]; pz += b[1];
    const c = { x: v.x + px, z: v.z + pz }; if (confine(c)) { px = c.x - v.x; pz = c.z - v.z; }
    v.x += px; v.z += pz; const pen = Math.hypot(px, pz);
    if (pen > 1e-3) {
      const back = -(px * fx + pz * fz) * dir / pen, imp = Math.abs(sp0) * Math.max(0, back); // back = 1 for a head-on hit
      if (veh && Math.abs(sp0) > 2.5) this.police?.offence(v.x, v.z, 'vehicle');
      if (back > .35) { if (imp > 3) { if (veh && !(this.hitT > performance.now())) { this.hitT = performance.now() + 900; Score.add(PTS.car, 'Rammed a vehicle'); } this.snd.crash(Math.min(1, imp / 16), veh); this.shake = Math.min(.6, imp * .035); } v.sp = imp > 3 ? -sp0 * .18 : sp0 * .4; }
      else { v.sp *= 1 - Math.min(1, 2.5 * dt); if (Math.abs(sp0) > 5) this.snd.scrape(); }
    }
    // --- lamp posts: knocked flat at speed, solid otherwise
    const ca = Math.cos(v.a), sa = Math.sin(v.a), L = POLES.list;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; if (p.down) continue; const dx = p.x - v.x, dz = p.z - v.z; if (dx * dx + dz * dz > 40) continue;
      if (Math.abs(dx * ca - dz * sa) > v.hl + .15 || Math.abs(dx * sa + dz * ca) > v.hw + .15) continue;
      if (Math.abs(v.sp) > 4) { p.down = true; Score.add(PTS.pole, 'Knocked down a pole'); O3.position.set(p.x, .12, p.z); O3.quaternion.setFromUnitVectors(UP, V3.set(fx * dir + (Math.random() - .5) * .5, .06, fz * dir + (Math.random() - .5) * .5).normalize()); O3.updateMatrix(); POLES.im.setMatrixAt(i, O3.matrix); POLES.im.instanceMatrix.needsUpdate = true; if (POLES.head) { POLES.head.setMatrixAt(i, O3.matrix.clone().scale(V3.set(0, 0, 0))); POLES.head.instanceMatrix.needsUpdate = true; POLES.glow.setMatrixAt(i, O3.matrix.clone().scale(V3.set(0, 0, 0))); POLES.glow.instanceMatrix.needsUpdate = true; } this.snd.clang(); this.snd.crash(.4, true); this.shake = .3; v.sp *= .7; }
      else { v.x -= fx * dir * .12; v.z -= fz * dir * .12; v.sp = 0; }
    }
    // --- people
    if (this.police?.carHit(v)) { v.sp *= .93; this.shake = Math.max(this.shake, .15); }
    { const n = this.pp.carHit(v, this.snd); if (n) Score.add(PTS.person * n, 'Hit a passer-by'); if (n) { this.police?.offence(v.x, v.z, 'person'); v.sp *= .93; this.shake = Math.max(this.shake, .15); } }
    pl.pos.set(v.x, 0, v.z); pl.heading = Math.atan2(fx, fz);
    // the chase camera swings round behind the car unless you are looking about
    { const behind = Math.atan2(-fx, -fz); let off = wrap(pl.yaw - (this.behind ?? behind)); if ((pl.lookT = (pl.lookT || 0) - dt) <= 0) off *= Math.exp(-dt * 4); pl.yaw = behind + off; this.behind = behind; } // turns with the car; only a look-around offset eases back
    this.snd.engine(true, Math.abs(v.sp), Math.abs(thr));
    if (this.n++ % 6 === 0) $('speed').textContent = Math.round(Math.abs(v.sp) * 3.2) + ' km/h' + (v.sp < -.3 ? ' · R' : '');
  }
  // the hero model in the driver's seat, holding the wheel or the handlebars and turning them with the steering; null: stand up again
  seat(v) {
    const pl = this.pl, r = pl.rig; if (!r.anim) return;
    const pose = v && HOLD[v.k === 5 ? 'bike' : BIG(v) ? 'bus' : 'car'];
    for (const k of Object.keys(HOLD.bike).concat('foreL', 'foreR')) r[k]?.rotation.set(...(pose?.[k] || [0, 0, 0]));
    // his own wheel shows in third person; in first person the cockpit's wheel (the same size and place) is the one he holds
    for (const [k, w] of Object.entries(this.wh)) { w.tilt.visible = !!v && +k === v.k && !this.fp; if (v) w.spin.rotation.x = (this.st || 0) * SPIN; }
    this.noHead(!!v && this.fp); this.curl(!!v);
    if (!v) { this.unIk(); this.feet(false); r.g.position.set(0, 0, 0); r.g.rotation.set(0, 0, 0); r.g.scale.setScalar(1); pl.root.rotation.order = 'XYZ'; pl.root.rotation.set(0, pl.heading, 0); return; }
    const [sx, sy, sz] = SEAT[v.k] || SEAT[0], st = this.st || 0, S = SCALE[v.k] || 1;
    // vehicle space, turned and leaned exactly as traffic.js draws the vehicle: yaw first, then the lean about the vehicle's own
    // forward axis (order YXZ). With the default XYZ the lean went about a fixed world axis, so on a bike he tipped out of the
    // saddle whenever the bike was not pointing along x. The figure faces +z, so it is turned to the vehicle's +x below
    pl.root.visible = v.me; pl.root.position.set(v.x, 0, v.z); pl.root.rotation.order = 'YXZ'; pl.root.rotation.set(v.roll || 0, v.a, v.pitch || 0);
    r.g.scale.setScalar(S); r.g.position.set(sx, sy - this.hip * S, sz); r.g.rotation.set(0, Math.PI / 2, 0);
    if (v.k === 5) r.head.rotation.y = -st * .25; else { r.body.rotation.z = -st * .06; r.head.rotation.y = -st * .2; } // lean and look a little into the turn
    this.ik(v); // both hands on the rim or the grips
    pl.root.updateMatrixWorld(true); this.feet(true); // and the feet where his shins put them
  }
  // two-bone IK for each arm, solved in world space: onto the rim of the wheel he holds (this.wh: the same place as the cockpit's),
  // or on a bike onto the handlebar grips (GRIPS). The arm bones start every frame from the pose kept when he sat down and are
  // set outright, so nothing drifts between frames
  ik(v) {
    const r = this.pl.rig, bike = v.k === 5, w = this.wh[v.k], R = this.cock[v.k]?.o?.r; if (!bike && (!w || !R)) return;
    this.ab ??= ['L', 'R'].map(h => ({ up: r.bone('arm' + h), lo: r.bone('fore' + h), wr: r.bone('hand' + h), s: r.bone('hand' + h).name.slice(-1) }));
    if (!this.ab.every(h => h.up && h.lo && h.wr)) return;
    for (const k of ARMS) r[k].rotation.set(0, 0, 0); // the handles stay out of it
    for (const h of this.ab) { h.ref ??= [h.up.quaternion.clone(), h.lo.quaternion.clone(), h.wr.quaternion.clone()]; h.up.quaternion.copy(h.ref[0]); h.lo.quaternion.copy(h.ref[1]); h.wr.quaternion.copy(h.ref[2]); }
    this.pl.root.updateMatrixWorld(true);
    const fx = Math.cos(v.a), fz = -Math.sin(v.a), sp = w?.spin, F = new THREE.Vector3(fx, 0, fz), RT = new THREE.Vector3(-fz, 0, fx), C = sp?.localToWorld(new THREE.Vector3());
    this.ab.forEach((h, i) => {
      const sg = i ? -1 : 1; let G, out; // armL is his right hand: the +z side
      // on the bike the hand wraps the grip: its centre gc, the side the knuckles sit on (top: u), the side the fingers close over
      // first (front: f), and the grip's line (t = f × u, the fingers' bending axis). (At a steering wheel his arms are too short
      // to wrap the rim from the seat, about 7 cm, so there the wrist goes to the rim and the fingers close on it.)
      let D = null, t = null; const m2 = r.bone('Middle2' + h.s);
      if (bike && m2) {
        const gc = this.pl.root.localToWorld(new THREE.Vector3(GRIPS[0], GRIPS[1], sg * GRIPS[2])), u = UP, f = F;
        t = new THREE.Vector3().crossVectors(f, u).normalize(); D = f.clone().addScaledVector(u, -BIKE_HAND[1]).normalize(); // the back of the hand sloping over the grip
        G = gc.addScaledVector(_a.copy(u).addScaledVector(f, BIKE_HAND[0]).normalize(), BIKE_HAND[2]); // the middle knuckle on the top, a little to the front
      } else if (bike) {
        G = this.pl.root.localToWorld(new THREE.Vector3(GRIPS[0] + .01, GRIPS[1] + .03, sg * GRIPS[2])); out = new THREE.Vector3(0, 1, 0).addScaledVector(F, .6).normalize();
      } else {
        const th = sg * GRIP_A, rim = sp.localToWorld(new THREE.Vector3(0, R * Math.cos(th), R * Math.sin(th))); out = rim.clone().sub(C).normalize(); G = rim.clone().addScaledVector(out, .025); // the knuckles, just outside the rim
      }
      const S = h.up.getWorldPosition(new THREE.Vector3()), E0 = h.lo.getWorldPosition(new THREE.Vector3()), W0 = h.wr.getWorldPosition(new THREE.Vector3());
      const A = E0.distanceTo(S), B = W0.distanceTo(E0), K = r.bone('Middle1' + h.s)?.getWorldPosition(_e).distanceTo(W0) || .08;
      const T = D ? G.clone().addScaledVector(D, -m2.getWorldPosition(_e).distanceTo(W0)) // the wrist behind the knuckles, along the hand
        : G.clone().sub(_a.copy(G).sub(S).normalize().multiplyScalar(K)); // the wrist: one hand's length short of the knuckles
      const L = T.distanceTo(S), d = Math.max(Math.abs(A - B) + 1e-3, Math.min(A + B - 1e-3, L)), n = T.clone().sub(S).divideScalar(L || 1);
      const x = (A * A - B * B + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, A * A - x * x));
      const pole = _b.set(0, -1, 0).addScaledVector(RT, sg * .7).addScaledVector(F, -.2); pole.addScaledVector(n, -pole.dot(n)).normalize(); // elbows down and out
      const E = S.clone().addScaledVector(n, x).addScaledVector(pole, hh), Tr = S.clone().addScaledVector(n, d);
      turn(h.up, _q.setFromUnitVectors(_c.copy(E0).sub(S).normalize(), _d.copy(E).sub(S).normalize()));
      const E1 = h.lo.getWorldPosition(new THREE.Vector3()), W1 = h.wr.getWorldPosition(new THREE.Vector3());
      turn(h.lo, _q.setFromUnitVectors(_c.copy(W1).sub(E1).normalize(), _d.copy(Tr).sub(E1).normalize()));
      // twist the forearm about its own axis so the closed fingers wrap the rim: fingertips towards the wheel's centre and forward
      const ax = _c.copy(Tr).sub(E1).normalize(), m1 = r.bone('Middle1' + h.s), m4 = r.bone('Middle4' + h.s);
      if (D) { // the fingers' bending axis along the bar, so closing them wraps them over its front and round under it
        const align = (b, f, want, ax) => { f.addScaledVector(ax, -f.dot(ax)); want.addScaledVector(ax, -want.dot(ax)); if (f.lengthSq() > 1e-8 && want.lengthSq() > 1e-8) turn(b, _q.setFromAxisAngle(ax, Math.atan2(_e.crossVectors(f, want).dot(ax), f.dot(want)))); };
        const bend = () => FAX.clone().applyQuaternion(m2.getWorldQuaternion(_fq)), WANT = t; // the curl's axis; a negative turn about t takes front to under
        align(h.lo, bend(), WANT.clone(), ax.clone()); // the forearm turned as far as it goes, then the wrist does the rest
        const W = h.wr.getWorldPosition(new THREE.Vector3()); turn(h.wr, _q.setFromUnitVectors(m2.getWorldPosition(_a).sub(W).normalize(), D));
        align(h.wr, bend(), WANT.clone(), D.clone());
      } else if (m1 && m4) {
        const f = m4.getWorldPosition(new THREE.Vector3()).sub(m1.getWorldPosition(_a)), want = _d.copy(out).negate().addScaledVector(F, .5);
        f.addScaledVector(ax, -f.dot(ax)); want.addScaledVector(ax, -want.dot(ax));
        if (f.lengthSq() > 1e-8 && want.lengthSq() > 1e-8) { const ang = Math.atan2(_e.crossVectors(f, want).dot(ax), f.dot(want)); turn(h.lo, _q.setFromAxisAngle(ax, ang)); }
      }
    });
  }
  // the feet. On these rigs the foot bones hang off the root (the clips' IK targets, placed on the ground), not off the shins,
  // so bending his knees in the seat left his feet on the ground under him: through the taxi's floor and out below the car.
  // Seated, each foot is carried by its shin, as it hung from it when he stood (kept on getting in); getting out puts them back
  feet(on) {
    const r = this.pl.rig; if (!r.bone) return;
    if (!this.fk) { this.fk = []; for (const s of 'LR') { const f = r.bone('Foot' + s), sh = r.bone('LowerLeg' + s); if (f && sh && f.parent !== sh) this.fk.push({ f, sh }); } }
    for (const e of this.fk) {
      if (!on) { if (e.keep) { e.f.position.copy(e.keep[0]); e.f.quaternion.copy(e.keep[1]); e.keep = null; } continue; }
      if (!e.off) continue; e.keep ??= [e.f.position.clone(), e.f.quaternion.clone()];
      const w = e.sh.localToWorld(_a.copy(e.off)); e.f.position.copy(e.f.parent.worldToLocal(w));
      e.f.quaternion.copy(e.f.parent.getWorldQuaternion(_fq).invert().multiply(e.sh.getWorldQuaternion(_fs)).multiply(e.rq));
    }
  }
  footRef() { // standing: where each foot hangs from its shin
    const r = this.pl.rig; if (!r.bone) return; this.feet(false); this.pl.root.updateMatrixWorld(true);
    for (const e of this.fk) { e.off = e.sh.worldToLocal(e.f.getWorldPosition(new THREE.Vector3())); e.rq = e.sh.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(e.f.getWorldQuaternion(new THREE.Quaternion())); }
  }
  // put the arms back as the clip had them (getting out)
  unIk() { for (const h of this.ab || []) if (h.ref) { h.up.quaternion.copy(h.ref[0]); h.lo.quaternion.copy(h.ref[1]); h.wr.quaternion.copy(h.ref[2]); h.ref = null; } }
  // close or open the hands (all four fingers, three joints each)
  curl(on) {
    const r = this.pl.rig; if (!r.bone) return;
    if (!this.fb) { this.fb = []; for (const s of 'LR') for (const f of FINGERS) for (let j = 2; j <= 4; j++) { const b = r.bone(f + j + s); if (b) this.fb.push([b, null, CURL[j - 2] * (f === 'Pinky' ? .75 : f === 'Ring' ? .9 : 1)]); } } // the short fingers close less
    for (const e of this.fb) {
      if (on) { e[1] ??= e[0].quaternion.clone(); e[0].quaternion.copy(e[1]).multiply(Q.setFromAxisAngle(FAX, e[2])); }
      else if (e[1]) { e[0].quaternion.copy(e[1]); e[1] = null; }
    }
  }
  // first person through the hero's eyes: his head (and the sunglasses fixed to it) shrinks to nothing so the camera can sit
  // inside it, while his body, arms and hands on the wheel stay in view. The head bone's own scale is put back afterwards
  noHead(on) {
    const h = this.pl.rig.bone?.('head'); if (!h) return;
    if (on) { this.hs ??= h.scale.clone(); h.scale.setScalar(1e-3); } else if (this.hs) { h.scale.copy(this.hs); this.hs = null; }
  }
  camera() {
    const v = this.v, c = this.cam; if (!v) return;
    v.me = !this.fp || v.k === 5 || v.hero; // the drawn bust's head would block the view (the hero model's head is hidden instead; on a bike he stays: you look over his shoulders)
    v.inside = this.fp && !!this.cock[v.k]?.o?.cabin; // the cab's own body gives way to the fitted-out one
    if (v.hero) this.seat(v);
    this.tr.redraw(v); // drawn where it is now, under the hero just seated
    for (const [k, ck] of Object.entries(this.cock)) ck.g.visible = this.fp && +k === v.k;
    if (this.fp && v.col) this.cock[v.k]?.paint?.color.copy(v.col); // the cabin's body in this car's colour
    if (this.fp) { // first person from the driver's seat (right-hand drive), wheel turning with the steering
      const pl = this.pl, ck = this.cock[v.k], ca = Math.cos(v.a), sa = Math.sin(v.a); let [ex, ey, ez] = ck.eye;
      ck.g.position.set(v.x, 0, v.z); ck.g.rotation.set(v.roll || 0, v.a, v.pitch || 0, 'YXZ'); ck.spin.rotation.x = this.st * SPIN;
      if (v.hero) { // his eyes: a little above and in front of the head bone (vehicle space), so the view moves as he leans and steers
        pl.root.updateMatrixWorld(true); const h = pl.rig.bone('head').getWorldPosition(V3), dx = h.x - v.x, dz = h.z - v.z;
        ex = dx * ca - dz * sa + EYE[0]; ez = dx * sa + dz * ca; ey = Math.min(h.y + EYE[1], ey + .06); // never up into the roof
      }
      c.position.set(v.x + ex * ca + ez * sa, ey, v.z - ex * sa + ez * ca); const pt = pl.pitch - .2 + ck.down, cp = Math.cos(pt);
      c.lookAt(c.position.x - Math.sin(pl.yaw) * cp * 10, ey - Math.sin(pt) * 10, c.position.z - Math.cos(pl.yaw) * cp * 10);
    }
    if (this.shake > .01) { c.position.x += (Math.random() - .5) * this.shake; c.position.y += (Math.random() - .5) * this.shake * .6; c.position.z += (Math.random() - .5) * this.shake; this.shake *= .86; }
  }
}
