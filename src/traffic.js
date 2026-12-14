import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, M, PI, R, rr, FONT, rng } from './kit.js';
import { CARS, carKit, carPaint, isCar } from './cars.js';
import { Signals } from './signals.js';
import { ROADS, TRAMS, BUS_ROUTES, PARKED } from './data.js';
import { bake, look } from './human.js';
import { bakeModel } from './chars.js';

const route = p => { const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, cum, len: cum.at(-1) }; };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), TURN = new THREE.Matrix4().makeRotationY(Math.PI), FLIP = new THREE.Matrix4(), WHITE = new THREE.Color(1, 1, 1);
const cz = (r, w, s = 14) => new THREE.CylinderGeometry(r, r, w, s).rotateX(PI / 2), cx = (r, w, s = 14) => new THREE.CylinderGeometry(r, r, w, s).rotateZ(PI / 2);

// Road graph: vehicles drive from junction to junction and turn onto another road there,
// instead of flipping round at the end of a road.
export function graph(minW = 12) {
  const lines = ROADS.filter(r => r.w >= minW).map(r => ({ w: r.w, p: r.p.map(q => [q[0], q[1]]) }));
  for (const a of lines) for (const e of [a.p[0], a.p.at(-1)]) for (const b of lines) { // T-junctions: split the road being joined
    if (a === b) continue;
    for (let i = 0; i < b.p.length - 1; i++) {
      const p = b.p[i], q = b.p[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], L2 = dx * dx + dz * dz, t = ((e[0] - p[0]) * dx + (e[1] - p[1]) * dz) / L2, x = p[0] + dx * t, z = p[1] + dz * t;
      if (t > 0 && t < 1 && Math.hypot(e[0] - x, e[1] - z) < 14 && Math.sqrt(L2) * Math.min(t, 1 - t) > 15) { b.p.splice(i + 1, 0, [x, z]); break; }
    }
  }
  const nodes = [], node = p => { for (const n of nodes) if (Math.hypot(n.x - p[0], n.z - p[1]) < 14.5) return n; const n = { x: p[0], z: p[1], out: [] }; nodes.push(n); return n; };
  for (const l of lines) for (let i = 0; i < l.p.length - 1; i++) {
    const a = node(l.p[i]), b = node(l.p[i + 1]); if (a === b) continue;
    const len = Math.hypot(b.x - a.x, b.z - a.z), tx = (b.x - a.x) / len, tz = (b.z - a.z) / len, e1 = { a, b, len, w: l.w, tx, tz }, e2 = { a: b, b: a, len, w: l.w, tx: -tx, tz: -tz };
    e1.rev = e2; e2.rev = e1; a.out.push(e1); b.out.push(e2);
  }
  return nodes.flatMap(n => n.out);
}

// head and shoulders of someone sitting inside a vehicle, facing +x
const tint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
function bust(o, x, y, z) {
  const L = [tint(new THREE.BoxGeometry(.24, .5, .42).translate(0, .25, 0), o.top), tint(new THREE.SphereGeometry(.105, 7, 5).translate(.01, .62, 0), o.skin), tint(new THREE.SphereGeometry(.114, 7, 4, 0, PI * 2, 0, 1.75).rotateZ(.35).translate(-.005, .635, 0), o.hair)];
  if (o.woman) L.push(tint(new THREE.SphereGeometry(.06, 5, 4).translate(-.13, .6, 0), o.hair));
  return mergeGeometries(L).translate(x, y, z);
}
const BOY = { top: '#26282e', skin: '#a06d49', hair: '#120d0a' }, DRV = () => ({ ...look(R, false), top: '#b9a77a' });
const crowd = (xs, zs, y, p = .8) => { const L = []; for (const x of xs) for (const z of zs) if (R() < p) L.push(bust(look(R), x + rr(-.1, .1), y, z)); return L; };

// inside: the player's own cab for first person, without the dark lid over the cabin and the stand-in seats (drive.js fits it out)
// priv: a private Ambassador in the paint given (cars.js), without the taxi's livery, meter and roof sign
export function taxiKit(inside = false, priv = null) { // Hindustan Ambassador, the Kolkata yellow cab
  const k = new Kit(), Y = priv || M.yellow, CH = M.chrome, sp = (a, b, c) => new THREE.SphereGeometry(1, 14, 10).scale(a, b, c);
  k.loft(Y, [[-2.2, .5, .52, .84], [-2.1, .7, .4, .97], [-1.75, .8, .32, 1.04], [-1, .85, .29, 1.05], [.7, .85, .29, 1.04], [1.3, .83, .3, 1], [1.85, .78, .34, .95], [2.08, .68, .42, .88], [2.17, .5, .5, .8]], 4, 24);
  if (inside) { // the body is one closed shape up to the sill: cut the cabin out of its top so the seats and the floor show
    const list = k.parts.get(Y), g = list[list.length - 1], p = g.attributes.position.array, keep = [];
    for (let i = 0; i < p.length; i += 9) { const x = (p[i] + p[i + 3] + p[i + 6]) / 3, y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3; if (!(y > .9 && Math.abs(z) < .8 && x > -1.5 && x < .95)) keep.push(i / 9); }
    const out = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) { const s = a.itemSize, arr = new a.array.constructor(keep.length * 3 * s); keep.forEach((t, j) => arr.set(a.array.subarray(t * 3 * s, t * 3 * s + 3 * s), j * 3 * s)); out.setAttribute(n, new THREE.BufferAttribute(arr, s)); }
    list[list.length - 1] = out;
  }
  k.add(Y, sp(.78, .12, .52), 1.4, .96, 0); // bonnet crown
  for (const s of [-1, 1]) {
    k.add(Y, sp(.6, .2, .2), 1.62, .84, s * .67); k.add(Y, sp(.6, .19, .17), -1.55, .8, s * .71); // wings
    k.add(CH, cx(.155, .1), 2.16, .84, s * .64); k.add(M.lamp, new THREE.SphereGeometry(.125, 10, 6).scale(.5, 1, 1), 2.21, .84, s * .64);
    k.box(M.orange, .05, .07, .12, 2.2, .6, s * .66); k.box(M.red, .06, .24, .1, -2.14, .62, s * .6);
    k.box(priv ? CH : M.blue, 3, priv ? .03 : .07, .03, -.15, .72, s * .838); k.box(CH, .13, .03, .03, .38, .9, s * .84); k.box(CH, .13, .03, .03, -.62, .9, s * .84);
    for (const x of [-1.34, 1.34]) { k.add(M.tyre, cz(.35, .22), x, .35, s * .75); k.add(CH, cz(.17, .24), x, .35, s * .75); }
    k.beam(Y, [1.02, 1, s * .71], [.74, 1.5, s * .7], .075); k.beam(Y, [-.12, 1, s * .77], [-.12, 1.53, s * .745], .08); k.beam(Y, [-1.43, 1.02, s * .66], [-1.1, 1.5, s * .69], .085);
    if (!priv) { k.sign('NO REFUSAL', .9, .15, .3, .88, s * .845, s > 0 ? 0 : PI, '#f2c118', '#27408f'); k.sign('TAXI', .32, .11, .1, 1.665, s * .08, s > 0 ? 0 : PI, '#f2c118', '#141414'); }
  }
  k.box(M.dark, .05, .24, .86, 2.17, .5, 0); for (let i = 0; i < 4; i++) k.box(CH, .06, .025, .9, 2.18, .52 + i * .06, 0); k.box(CH, .06, .3, .05, 2.19, .47, 0);
  k.box(CH, .13, .11, 1.72, 2.24, .36, 0); k.box(CH, .13, .11, 1.72, -2.25, .38, 0); for (const z of [-.45, .45]) { k.box(CH, .08, .22, .07, 2.3, .32, z); k.box(CH, .08, .22, .07, -2.31, .34, z); }
  k.loft(M.cglass, [[-1.5, .6, .8, 1.08], [-1.12, .715, .8, 1.5], [-.6, .74, .8, 1.57], [.3, .74, .8, 1.57], [.72, .715, .8, 1.5], [1.1, .64, .8, 1.06]], 4, 20);
  k.loft(Y, [[-1.22, .6, 1.42, 1.5], [-1.06, .715, 1.45, 1.56], [-.6, .755, 1.5, 1.6], [.3, .755, 1.5, 1.6], [.68, .72, 1.45, 1.56], [.82, .6, 1.42, 1.5]], 3, 20);
  // the fare meter on the left front wing, by the windscreen, with its flag up (for hire)
  if (!priv) { k.box(M.dark, .12, .17, .15, 1.16, .97, -.56); k.box(M.P.cream, .005, .07, .11, 1.098, 1.05, -.56); k.beam(CH, [1.16, 1.14, -.56], [1.16, 1.3, -.56], .012); k.box(M.red, .015, .08, .13, 1.16, 1.24, -.49); }
  if (!inside) { k.box(M.dark, 2.35, .03, 1.42, -.2, 1.035, 0); k.box(M.seatr, .12, .34, 1.34, -.08, 1.03, 0); k.box(M.seatr, .14, .36, 1.34, -1.02, 1.03, 0); k.box(M.dark, .22, .1, 1.3, .86, 1.03, 0); }
  const no = priv ? 'WB 01 C 5511' : 'WB 04 F 1947'; if (!priv) k.box(Y, .34, .13, .15, .1, 1.6, 0); k.sign(no, .5, .13, 2.315, .415, 0, PI / 2, '#f4f1e8', '#141414'); k.sign(no, .5, .13, -2.325, .435, 0, -PI / 2, '#f4f1e8', '#141414');
  return k;
}
const wheels = (k, xs, z, r) => { for (const x of xs) for (const s of [-1, 1]) { k.add(M.tyre, cz(r, .3), x, r, s * z); k.add(M.chrome, cz(r * .45, .32), x, r, s * z); } };
// the inside of a Kolkata bus deck (x forward, z right): plank floor, painted panels up to the window sill, cream ceiling with two
// grab rails and their straps, chrome poles, two-seat benches in maroon rexine down both sides (the aisle between), the notices.
// drv: the driver's corner too: raised platform and seat, dash with dials, the engine cover beside him, the long gear lever, a
// picture on the dash, a marigold garland and lemon-and-chillies across the windscreen. Seen through the windows, and in first person
export const SEAT_Z = [.58, .98], seatRows = (x0, x1) => { const r = []; for (let x = x0; x <= x1 + 1e-6; x += .8) r.push(x); return r; };
function busInside(k, { floor, ceil, sill, x0, x1, wall, drv = false, len = 9.2, notices = true }) {
  const P = PI, CH = M.chrome, mid = (x0 + x1) / 2;
  k.box(M.wood, len, .04, 2.42, -.05, floor - .02, 0); k.box(M.P.cream, len, .03, 2.42, -.05, ceil, 0);
  for (const s of [-1, 1]) k.box(wall, len - .3, sill - floor, .03, -.05, floor, s * 1.2);
  for (const x of seatRows(x0, x1)) for (const s of [-1, 1]) {
    k.box(M.seatr, .44, .1, .8, x, floor + .38, s * .78); k.add(M.seatr, new THREE.BoxGeometry(.08, .56, .8), x - .25, floor + .76, s * .78, 0, 0, .12); // cushion, backrest leaning back
    k.box(CH, .04, .04, .8, x - .29, floor + 1.05, s * .78); k.box(M.iron, .04, .38, .04, x + .1, floor, s * .42); // grab bar on top, leg on the aisle side
  }
  for (const z of [-.36, .36]) { k.beam(CH, [x0 - .5, ceil - .28, z], [x1 + 1.3, ceil - .28, z], .017); for (let x = x0; x <= x1 + 1.2; x += .8) { k.box(M.dark, .025, .14, .025, x + .3, ceil - .42, z); k.box(M.dark, .1, .025, .03, x + .3, ceil - .45, z); } }
  for (const x of [x0 + .4, mid, x1 + .5]) k.beam(CH, [x, floor, .36], [x, ceil, .36], .02);
  if (notices) {
    k.sign('মহিলা', .7, .2, x1 - .3, ceil - .17, -1.17, 0, '#f2c118', '#7a1f1a');
    k.sign('পকেটমার হইতে সাবধান', 1.7, .22, mid, ceil - .17, 1.17, P, '#f8f4ea', '#b3261e');
    k.sign('ধূমপান নিষেধ', 1, .2, x0 + .9, ceil - .17, -1.17, 0, '#f8f4ea', '#1d3b6b');
  }
  if (!drv) return;
  const pl = drv === true ? .4 : drv; // the platform's height: the seat on it puts his hips where drive.js seats him
  k.box(M.dark, 1.2, pl, .9, 3.55, floor, .72); k.box(M.seatr, .48, .3, .5, 3.45, floor + pl, .72); k.add(M.seatr, new THREE.BoxGeometry(.1, .62, .5), 3.17, floor + pl + .62, .72, 0, 0, .15); // platform, seat
  k.box(wall, .04, .95, .9, 3.0, floor, .78); k.beam(CH, [3.0, floor, 1.15], [3.0, ceil, 1.15], .022); // the half partition behind him
  k.box(M.dark, .26, .3, 2.36, 4.57, 1.0, 0); k.box(wall, .04, 1.0 - floor, 2.4, 4.7, floor, 0); // dash, the panel under it
  k.box(M.dark, .1, .2, .5, 4.46, 1.13, .72); for (const z of [.58, .86]) k.add(M.P.cream, new THREE.CircleGeometry(.07, 16), 4.405, 1.23, z, -P / 2); // dials
  k.box(M.khaki, .9, .55, .7, 4.1, floor, -.15); k.box(M.seatr, .7, .05, .55, 4.05, floor + .55, -.15); // engine cover, and its cushion: someone always sits on it
  k.beam(CH, [3.95, floor + .5, .22], [3.72, 1.6, .32], .018); k.add(M.dark, new THREE.SphereGeometry(.04, 8, 6), 3.72, 1.62, .32); // gear lever
  k.box(M.gold, .02, .2, .16, 4.62, 1.3, -.45); k.box(M.red, .015, .16, .12, 4.61, 1.32, -.45); // a framed picture
  for (let i = 0; i <= 24; i++) { const t = i / 24, z = (t - .5) * 2.2, y = ceil - .16 - Math.sin(t * P) * .1; k.add(i % 3 ? M.orange : M.yellow, new THREE.SphereGeometry(.028, 6, 4), 4.66, y, z); } // marigolds
  const ly = ceil - .2; k.beam(M.dark, [4.62, ly, -.2], [4.62, ly - .2, -.2], .006); k.add(M.yellow, new THREE.SphereGeometry(.035, 7, 5), 4.62, ly - .22, -.2); for (const dz of [-.03, 0, .03]) k.add(M.green, new THREE.ConeGeometry(.012, .09, 5).rotateX(P), 4.62, ly - .3, -.2 + dz); // lemon and chillies
}
function busKit() { // Kolkata route bus: sky-blue Tata body, yellow waist band, open barred windows, three-pane windscreen
  const k = new Kit(), B = M.sky, Y = M.ybus, S = M.chrome, band = (mat, y0, y1, n = 8) => k.loft(mat, [[-4.72, 1.16, y0 + .04, y1 - .02], [-4.58, 1.26, y0, y1], [4.6, 1.26, y0, y1], [4.72, 1.2, y0 + .03, y1 - .02]], n, 16);
  band(B, .5, 1.02); band(Y, 1.0, 1.43); band(B, 2.38, 2.6);
  k.loft(B, [[-4.78, 1.05, 2.45, 2.86], [-4.6, 1.28, 2.5, 3.0], [4.45, 1.28, 2.5, 3.0], [4.78, 1.16, 2.45, 2.88]], 2.4, 20); // rounded tin roof
  for (let x = -4.2; x <= 4.2; x += .7) k.box(B, .05, .04, 2.6, x, 2.98, 0, 0);
  // side windows: no glass, blue pillars, a silver sill, a frame and two guard bars
  for (const s of [-1, 1]) {
    for (let x = -4.55; x <= 2.75; x += .73) k.box(B, .13, .96, .07, x, 1.43, s * 1.23);
    k.box(S, 7.4, .06, .09, -.9, 1.43, s * 1.25); k.box(S, 7.4, .05, .08, -.9, 2.36, s * 1.25); k.box(S, 7.4, .035, .05, -.9, 1.72, s * 1.27); k.box(S, 7.4, .035, .05, -.9, 1.92, s * 1.27);
    if (s < 0) k.box(B, .9, .96, .07, 4.27, 1.43, s * 1.23); // left cab panel by the door; the driver's side stays an open window
    k.box(M.dark, .06, .22, .06, 4.4, 1.7, s * 1.3); // mirror arm
  }
  k.wins(M.cglass, 3.0, 1.231, 4.5, 1.231, 1, 1.2, .82, 1.5, .03); // driver's side window (right)
  k.box(M.dark, .95, 1.88, .05, 3.2, .52, -1.265); k.box(S, .06, 1.9, .07, 2.72, .5, -1.27); k.box(S, .06, 1.9, .07, 3.68, .5, -1.27); // the open front door (left, kerb side)
  for (let i = 0; i < 3; i++) k.box(M.P.stone, .9, .06, .5, 3.2, .5 - i * .17, -1.15 - i * .12);
  // front: three-pane windscreen in silver frames, yellow panel with a grille, blue lower front, round lamps, bumper, route board
  k.box(M.cglass, .04, .9, 2.3, 4.74, 1.47, 0); for (const z of [-1.15, -.38, .38, 1.15]) k.box(S, .07, .94, .06, 4.76, 1.45, z); k.box(S, .08, .08, 2.42, 4.76, 2.35, 0); k.box(S, .1, .1, 2.48, 4.77, 1.4, 0);
  k.box(M.dark, .04, .26, .62, 4.745, 1.07, 0); k.sign('TATA', .3, .07, 4.77, 1.33, 0, PI / 2, '#efc12e', '#141414'); for (const z of [-.92, .92]) k.box(M.dark, .04, .3, .3, 4.745, 1.05, z);
  k.box(M.dark, .04, .32, .62, 4.745, .62, 0); for (let i = 0; i < 5; i++) k.box(S, .045, .02, .62, 4.75, .65 + i * .07, 0);
  for (const s of [-1, 1]) { k.add(S, new THREE.CylinderGeometry(.17, .17, .06, 14).rotateZ(PI / 2), 4.74, .82, s * .82); k.add(M.lamp, new THREE.SphereGeometry(.14, 10, 6).scale(.35, 1, 1), 4.77, .82, s * .82); k.box(M.orange, .05, .08, .18, 4.75, 1.24, s * .7); k.box(M.red, .05, .2, .3, -4.72, .9, s * .9); }
  k.box(S, .14, .16, 2.5, 4.8, .42, 0); k.sign('WBS 2513', .42, .2, 4.88, .42, .7, PI / 2, '#f2c118', '#141414');
  k.box(M.dark, .06, .3, 1.15, 4.76, 2.5, 0); // route board: each bus gets its own (busTag)
  wheels(k, [-2.9, 3.15], 1.1, .55);
  busInside(k, { floor: .52, ceil: 2.44, sill: 1.43, x0: -4.1, x1: 2.3, wall: B, drv: true });
  return k;
}
// a bus's own route boards (front and both sides), small canvases so twenty buses stay light
function tagSign(text, w, h, bg, fg) {
  const H = 64, W = Math.round(H * w / h), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = H * .68; for (; fs > 8; fs -= 2) { g.font = `700 ${fs}px ${FONT}`; if (g.measureText(text).width < W * .92) break; }
  g.fillText(text, W / 2, H / 2 + 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .7 }));
}
function busTag(no) {
  const r = BUS_ROUTES.find(q => q[0] === no) || BUS_ROUTES[0], g = new THREE.Group(); g.rotation.order = 'YXZ';
  const f = tagSign(`${r[0]} · ${r[2]}`, 1.05, .24, '#1c1c1c', '#ff6a3c'); f.position.set(4.8, 2.65, 0); f.rotation.y = PI / 2; g.add(f);
  const sm = tagSign(`${r[0]}   ধর্মতলা ⇄ ${r[2]}`, 3.4, .3, '#efc12e', '#1d3b6b');
  for (const s of [-1, 1]) { const m = s > 0 ? sm : sm.clone(); m.position.set(-1.6, 1.21, s * 1.274); m.rotation.y = s > 0 ? 0 : PI; g.add(m); }
  return g;
}
function ddKit() { // the red Calcutta double-decker
  const k = new Kit(), Rd = M.ddred, band = (y0, y1, n, mat) => k.loft(mat, [[-4.72, 1.12, y0 + .06, y1 - .04], [-4.5, 1.25, y0, y1], [4.5, 1.25, y0, y1], [4.72, 1.12, y0 + .06, y1 - .04]], n, 16);
  band(.5, 1.62, 7, Rd); k.loft(M.cglass, [[-4.6, 1.2, 1.3, 2.45], [4.64, 1.2, 1.3, 2.45]], 9, 16);
  band(2.3, 2.95, 7, Rd); k.box(M.P.cream, 9.3, .14, 2.53, 0, 2.36, 0); k.box(M.P.cream, 9.3, .1, 2.53, 0, 1.2, 0);
  k.loft(M.cglass, [[-4.62, 1.2, 2.7, 3.85], [4.66, 1.2, 2.7, 3.85]], 9, 16); band(3.74, 4.12, 5, M.P.tin);
  for (let x = -4.6; x <= 4.61; x += 1.15) for (const s of [-1, 1]) { k.box(Rd, .12, .7, .07, x, 1.62, s * 1.215); k.box(Rd, .12, .82, .07, x, 2.94, s * 1.215); }
  k.box(M.dark, 9, .03, 2.36, 0, 1.63, 0); k.box(M.dark, 9, .03, 2.36, 0, 2.96, 0); wheels(k, [-2.9, 3.1], 1.1, .52);
  k.box(M.dark, .06, .62, 1, 4.73, .62, 0); for (let i = 0; i < 5; i++) k.box(M.chrome, .07, .03, 1.04, 4.74, .68 + i * .11, 0); k.box(M.chrome, .12, .14, 2.4, 4.76, .42, 0);
  for (const s of [-1, 1]) { k.add(M.lamp, new THREE.SphereGeometry(.15, 10, 6).scale(.5, 1, 1), 4.73, .95, s * .88); k.box(M.red, .05, .22, .3, -4.72, .95, s * .9); k.sign('কলিকাতা রাষ্ট্রীয় পরিবহন · C.S.T.C.', 5.6, .36, 0, 2.66, s * 1.262, s > 0 ? 0 : PI, '#c4261c', '#f6e7c0'); }
  k.sign('2B · ESPLANADE', 1.8, .34, 4.75, 2.64, 0, PI / 2, '#141414', '#f2c118'); k.box(M.dark, 1.1, 1.95, .04, -3.9, .5, -1.25);
  busInside(k, { floor: .52, ceil: 2.29, sill: 1.3, x0: -3.1, x1: 2.5, wall: Rd, drv: .28 }); // the lower deck, the rear door at the back left
  busInside(k, { floor: 2.43, ceil: 3.72, sill: 2.7, x0: -4.1, x1: 3.9, wall: Rd, notices: false }); // and upstairs
  return k;
}
// The two-car Calcutta tram (x forward, z right), built of thin panels so it is as real from inside as from outside: cream body
// with the blue waist band, open windows with two guard bars, a door near each outer end on both sides, the clerestory roof and a
// trolley pole up to the contact wire (5.5 m, world.js). Inside: plank floor, cream ceiling, benches facing forward on both sides
// of the aisle (the front car, first class, cushioned in maroon; the rear, second class, plain wood), poles, a rail with straps
// down each side of the aisle, notices; the motorman's controller at each end, as a tram runs either way. Car centres ±4.6
export const TRAM_FLOOR = .62, TRAM_ROWS = [1.2, 2.0, 2.8, 3.6, 4.4, 5.2, 6.0, 6.8], TRAM_SZ = [.55, .92];
function tramKit() {
  const k = new Kit(), W = M.tram, CH = M.chrome, F = TRAM_FLOOR, SILL = 1.5, TOP = 2.45, ROOF = 2.75, hz = 1.15;
  for (const c of [1, -1]) { // c: the front car (+1, outer end at x = +8.9) or the rear (−1)
    const x0 = c > 0 ? .3 : -8.9, x1 = c > 0 ? 8.9 : -.3, cx = (x0 + x1) / 2, len = x1 - x0, d0 = c > 0 ? 7.45 : -8.45, d1 = d0 + 1; // the door's opening
    const runs = [[x0, d0], [d1, x1]];
    for (const s of [-1, 1]) {
      for (const [a, b] of runs) { k.box(W, b - a, SILL - .45, .04, (a + b) / 2, .45, s * hz); k.box(M.blue, b - a, .36, .02, (a + b) / 2, .66, s * (hz + .025)); }
      k.box(W, len, ROOF - TOP, .04, cx, TOP, s * hz); // the band over the windows (and the doors)
      for (let x = x0 + .1; x <= x1 - .05; x += .8) if (x < d0 - .02 || x > d1 + .02) k.box(W, .09, TOP - SILL, .05, x, SILL, s * hz); // window pillars
      for (const [a, b] of runs) for (const y of [1.78, 2.06]) k.box(CH, b - a, .025, .03, (a + b) / 2, y, s * (hz + .01)); // guard bars
      k.box(M.dark, 1, .12, .3, (d0 + d1) / 2, .3, s * (hz + .1)); k.beam(CH, [d0 + .05, .7, s * hz], [d0 + .05, 2.2, s * hz], .018); k.beam(CH, [d1 - .05, .7, s * hz], [d1 - .05, 2.2, s * hz], .018); // the step, the door's grab handles
    }
    // the outer end: panel, windscreen, the band, the headlamp and the red tail light (the tram runs either way), the fender
    const ex = c > 0 ? x1 : x0;
    k.box(W, .04, SILL - .45, 2.3, ex, .45, 0); k.box(M.blue, .02, .36, 2.32, ex + c * .025, .66, 0); k.box(M.cglass, .03, TOP - SILL, 2.2, ex, SILL, 0); k.box(W, .04, ROOF - TOP, 2.3, ex, TOP, 0);
    for (const z of [-.75, 0, .75]) k.box(W, .05, TOP - SILL, .06, ex + c * .01, SILL, z); k.add(M.lamp, new THREE.SphereGeometry(.13, 10, 6).scale(.4, 1, 1), ex + c * .04, 1.15, 0); for (const z of [-.8, .8]) k.box(M.red, .04, .1, .16, ex + c * .03, .95, z);
    k.box(M.dark, .25, .18, 2.2, ex + c * .1, .25, 0);
    // the inner end, against the joint: a doorway through to the other car
    const ix = c > 0 ? x0 : x1; for (const s of [-1, 1]) k.box(W, .04, ROOF - .45, .75, ix, .45, s * .78); k.box(W, .04, ROOF - 2.1, .8, ix, 2.1, 0);
    // roof, clerestory, ceiling, floor, under-frame, two bogies
    k.box(M.P.tin, len + .1, .06, 2.38, cx, ROOF, 0); k.box(M.P.tin, len - .6, .2, 1.3, cx, ROOF + .06, 0); k.box(W, len - .1, .03, 2.26, cx, ROOF - .05, 0);
    k.box(M.wood, len - .06, .04, 2.26, cx, F - .04, 0); k.box(M.dark, len - .4, F - .4, 2.0, cx, .32, 0);
    for (const bx of [cx - 2.7, cx + 2.7]) { k.box(M.iron, 2.0, .22, 1.7, bx, .2, 0); for (const w of [-.65, .65]) for (const z of [-.72, .72]) k.add(M.tyre, cz(.3, .12, 12), bx + w, .3, z); }
    // benches facing forward (+x), two a side with the aisle between
    const seat = c > 0 ? M.seatr : M.wood;
    for (const r of TRAM_ROWS) { const x = r * c; for (const s of [-1, 1]) {
      k.box(seat, .44, .08, .76, x, F + .38, s * .74); k.add(seat, new THREE.BoxGeometry(.06, .5, .76), x - .25, F + .72, s * .74, 0, 0, .1); k.box(M.iron, .04, .38, .04, x + .1, F, s * .38); k.box(CH, .04, .04, .76, x - .28, F + 1.0, s * .74);
    } }
    for (const z of [-.4, .4]) { k.beam(CH, [x0 + .4, ROOF - .3, z], [x1 - .4, ROOF - .3, z], .016); for (let x = x0 + .7; x < x1 - .5; x += .7) { k.beam(M.dark, [x, ROOF - .3, z], [x, ROOF - .46, z], .008); k.add(M.dark, new THREE.TorusGeometry(.045, .009, 5, 12), x, ROOF - .5, z); } } // straps with their hand rings
    for (const x of [cx - 2.2, cx + 2.2]) k.beam(CH, [x, F, .4], [x, ROOF - .05, .4], .02);
    // the motorman's controller and brake handle, at the outer end on his left (so each end is the other turned round)
    const mx = ex - c * .35; k.box(M.dark, .32, 1.0, .36, mx, F, -.62 * c); k.box(M.gold, .05, .04, .22, mx, F + 1.02, -.62 * c); k.beam(M.gold, [mx, F + 1.04, -.55 * c], [mx - c * .16, F + 1.08, -.4 * c], .015); k.beam(M.iron, [mx, F, -.18 * c], [mx, F + 1.05, -.18 * c], .025);
    // notices
    k.sign(c > 0 ? 'প্রথম শ্রেণী · FIRST CLASS' : 'দ্বিতীয় শ্রেণী · SECOND CLASS', 1.6, .2, cx, ROOF - .17, -(hz - .03), 0, '#f8f4ea', '#1d3b6b');
    k.sign('পকেটমার হইতে সাবধান', 1.5, .2, cx, ROOF - .17, hz - .03, PI, '#f8f4ea', '#b3261e');
    k.sign('মহিলা', .6, .18, cx + c * 2.6, ROOF - .17, -(hz - .03), 0, '#f2c118', '#7a1f1a');
  }
  k.box(M.dark, .6, 2.0, 2.0, 0, .55, 0); // the bellows between the cars
  k.beam(M.iron, [-1.2, ROOF + .26, 0], [3.4, 5.5, 0], .045); k.box(M.dark, .25, .08, .1, 3.45, 5.47, 0); k.box(M.iron, .5, .2, .5, -1.2, ROOF + .2, 0); // the trolley pole on its base, its shoe on the wire
  return k;
}
// a tram's route boards: one canvas (the number and the far end over the windscreens; "Esplanade ⇄ far end" along the side) and
// one mesh per tram, so fifteen trams stay light
const TRAM_TAGS = new Map();
function tramTag(line) {
  let mat = TRAM_TAGS.get(line.no);
  if (!mat) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    const row = (text, y, bg, fg) => { g.fillStyle = bg; g.fillRect(0, y, 512, 64); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 42; for (; fs > 10; fs -= 2) { g.font = `700 ${fs}px ${FONT}`; if (g.measureText(text).width < 480) break; } g.fillText(text, 256, y + 34); };
    row(`${line.no} · ${line.bn} · ${line.to}`, 0, '#141414', '#ffb52e'); row(`${line.no}   ধর্মতলা ⇄ ${line.bn}`, 64, '#f2c118', '#1d3b6b');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; mat = new THREE.MeshStandardMaterial({ map: t, roughness: .7 }); TRAM_TAGS.set(line.no, mat);
  }
  const L = [], plane = (w, h, v0, x, y, z, ry) => { const p = new THREE.PlaneGeometry(w, h), uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + uv.getY(i) * .5); p.rotateY(ry).translate(x, y, z); L.push(p); };
  for (const c of [1, -1]) { plane(1.5, .26, .5, c * 8.935, 2.6, 0, c * PI / 2); for (const s of [-1, 1]) plane(3.2, .26, 0, c * 4.6, 2.6, s * 1.18, s > 0 ? 0 : PI); }
  const m = new THREE.Mesh(mergeGeometries(L), mat); const gr = new THREE.Group(); gr.rotation.order = 'YXZ'; gr.add(m); return gr;
}
function rickKit() { // hand-pulled rickshaw
  const k = new Kit();
  for (const z of [-.62, .62]) { k.add(M.tyre, new THREE.TorusGeometry(.62, .04, 5, 18), -.5, .66, z); for (let i = 0; i < 3; i++) k.add(M.wood, new THREE.BoxGeometry(1.2, .03, .03), -.5, .66, z, 0, 0, i * PI / 3); }
  k.box(M.dark, .06, .06, 1.3, -.5, .63, 0); k.box(M.red, .9, .25, 1, -.55, .82, 0); k.box(M.red, .15, .7, 1, -1.02, .95, 0); k.box(M.wood, .8, .06, .9, .2, .58, 0);
  k.box(M.dark, 1, .06, 1.06, -.72, 1.95, 0); k.box(M.dark, .06, .95, 1.06, -1.2, 1.05, 0); for (const z of [-.5, .5]) { k.box(M.dark, .04, 1.1, .04, -.25, .9, z); k.beam(M.wood, [-.2, .78, z], [2.2, 1, z * .84], .05); }
  k.beam(M.wood, [2.2, 1, -.42], [2.2, 1, .42], .045);
  return k;
}

// A motorbike (x forward). police = white Kolkata Police machine with windscreen, beacons and saddle boxes
export function bikeKit(police, col = M.dark) {
  const k = new Kit(), CH = M.chrome, B = police ? M.rosh : col, torus = (r, t) => new THREE.TorusGeometry(r, t, 8, 20);
  for (const x of [-.66, .7]) { k.add(M.tyre, torus(.27, .075), x, .34, 0); k.add(CH, cz(.2, .03, 16), x, .34, 0); k.add(M.dark, cz(.06, .16, 8), x, .34, 0); }
  k.add(B, new THREE.CylinderGeometry(.36, .36, .13, 14, 1, true, PI * .5, PI * .85).rotateX(PI / 2), .7, .34, 0); k.add(B, new THREE.CylinderGeometry(.37, .37, .15, 14, 1, true, PI * .95, PI * .7).rotateX(PI / 2), -.66, .34, 0); // mudguards
  for (const z of [-.085, .085]) { k.beam(CH, [.7, .34, z], [.42, 1.02, z], .028); k.beam(CH, [-.66, .34, z * 1.3], [-.32, .74, z * 1.3], .022); k.beam(M.dark, [-.66, .34, z * 1.2], [-.05, .36, z * 1.2], .025); } // forks, shocks, swing arm
  k.beam(M.dark, [.42, .98, 0], [.08, .42, 0], .035); k.beam(M.dark, [.4, .95, 0], [-.3, .74, 0], .035); k.beam(M.dark, [-.3, .74, 0], [-.05, .36, 0], .03); k.beam(M.dark, [-.3, .74, 0], [-.78, .7, 0], .03); // frame
  k.add(B, new THREE.SphereGeometry(1, 14, 10).scale(.3, .14, .17), .12, .86, 0); k.box(CH, .06, .02, .08, .16, 1.0, 0); // tank and filler cap
  k.box(M.seatr, .62, .09, .26, -.42, .8, 0); k.box(M.seatr, .2, .07, .24, -.68, .84, 0); // seat
  k.box(M.steel, .3, .3, .24, .03, .5, 0); k.add(CH, cz(.11, .3, 10), .03, .42, 0); for (let i = 0; i < 4; i++) k.box(M.steel, .2, .012, .3, .06, .58 + i * .035, 0); // engine with cooling fins
  k.beam(CH, [.1, .42, .14], [-.25, .3, .17], .028); k.beam(CH, [-.25, .3, .17], [-.95, .36, .17], .045); // exhaust
  k.beam(M.dark, [.4, 1.06, -.36], [.4, 1.06, .36], .02); for (const z of [-.36, .36]) { k.add(M.tyre, cz(.028, .12, 8), .4, 1.06, z * .86); k.beam(CH, [.42, 1.08, z * .8], [.4, 1.26, z * .95], .012); k.add(CH, new THREE.SphereGeometry(.05, 8, 6).scale(.5, 1, 1.2), .4, 1.28, z * .95); } // handlebar, grips, mirrors
  k.add(CH, cx(.1, .12, 14), .54, .92, 0); k.add(M.lamp, new THREE.SphereGeometry(.09, 10, 6).scale(.5, 1, 1), .6, .92, 0); k.box(CH, .08, .07, .12, .44, 1.08, 0); // headlamp, clocks
  k.box(M.red, .05, .07, .12, -.93, .72, 0); for (const z of [-.13, .13]) { k.box(M.orange, .04, .04, .04, -.86, .74, z); k.box(M.orange, .04, .04, .04, .5, .86, z * 1.3); }
  k.sign(police ? 'WB 01 P 0100' : 'WB 06 K 2026', .26, .1, -.99, .6, 0, -PI / 2, '#f4f1e8', '#141414');
  k.beam(M.dark, [-.02, .3, .1], [-.2, .06, .26], .018); for (const z of [-.2, .2]) k.box(M.dark, .1, .03, .08, -.05, .33, z); // side stand, footpegs
  if (police) {
    k.box(M.cglass, .03, .4, .44, .56, 1.3, 0); k.box(M.rosh, .05, .2, .46, .55, 1.04, 0); k.sign('POLICE', .36, .1, .585, 1.04, 0, PI / 2, '#f4f1e8', '#27408f');
    for (const z of [-.2, .2]) { k.box(M.rosh, .42, .26, .15, -.6, .58, z); k.sign('KOLKATA POLICE', .38, .09, -.6, .6, z + Math.sign(z) * .08, z > 0 ? 0 : PI, '#27408f', '#ffffff'); }
    k.box(M.rosh, .3, .2, .3, -.82, .94, 0); k.beam(CH, [-.9, .9, 0], [-.9, 1.32, 0], .015); k.box(M.red, .07, .08, .07, -.9, 1.34, -.045); k.box(M.blue, .07, .08, .07, -.9, 1.34, .045); // top box and beacon mast
    for (const z of [-.2, .2]) { k.beam(CH, [.3, .5, 0], [.3, .56, z], .016); k.box(z < 0 ? M.red : M.blue, .05, .07, .07, .52, .72, z * .9); } // crash bar, front flashers
    k.box(M.blue, .5, .03, .345, .12, .86, 0);
  }
  return k;
}

// the flashing bar on the police cars: 0 off, 1 red, 2 blue
export const BEACON = { red: new THREE.MeshStandardMaterial({ color: '#7a1512', emissive: '#ff2a1a', emissiveIntensity: 0 }), blue: new THREE.MeshStandardMaterial({ color: '#12205a', emissive: '#2a5cff', emissiveIntensity: 0 }),
  set(m) { this.red.userData.ownGlow = this.blue.userData.ownGlow = true; this.red.emissiveIntensity = m === 1 ? 7 : 0; this.blue.emissiveIntensity = m === 2 ? 7 : 0; } };
function policeKit() { // Kolkata Police patrol car: an upright white SUV with the blue band, light bar, bull bar and a spare wheel on the tailgate
  const k = new Kit(), W = M.tram, CH = M.chrome, D = M.dark, G = M.glass, hw = .88;
  // body: sills to waistline, the bonnet falling gently to the nose; then the cabin with a raked windscreen
  k.loft(W, [[-2.08, .8, .5, 1.04], [-2.0, .87, .42, 1.1], [-1.0, hw, .4, 1.12], [.5, hw, .4, 1.12], [.98, hw, .4, 1.1], [1.5, .87, .42, 1.06], [1.98, .85, .44, 1.01], [2.1, .78, .52, .96]], 6, 24);
  k.loft(W, [[-2.04, .78, 1.08, 1.8], [-1.94, .835, 1.08, 1.87], [-.2, .835, 1.08, 1.87], [.42, .825, 1.08, 1.85], [.68, .8, 1.08, 1.5], [.97, .77, 1.08, 1.15]], 6, 24);
  k.add(G, new THREE.BoxGeometry(.04, .78, 1.46), .715, 1.5, 0, 0, 0, .62); for (const s of [-1, 1]) k.add(W, new THREE.BoxGeometry(.07, .84, .07), .7, 1.5, s * .76, 0, 0, .62); // windscreen and A-pillars
  for (const [x, w] of [[.02, .74], [-.82, .8], [-1.6, .56]]) k.box(G, w, .47, 1.685, x, 1.27, 0); k.box(G, .05, .46, 1.36, -2.035, 1.28, 0); // side and rear glass
  for (const x of [.42, -.4, -1.26, -1.92]) k.box(D, .018, 1.3, 1.772, x, .46, 0); // door shuts
  k.box(M.blue, 4.06, .13, 1.775, -.04, .8, 0); k.box(M.red, 4.06, .035, 1.776, -.04, .765, 0); k.box(D, 3.0, .1, 1.9, -.05, .34, 0); // band, pinstripe, side steps
  for (const s of [-1, 1]) {
    k.sign('KOLKATA POLICE', 1.5, .2, -.42, 1.0, s * .892, s > 0 ? 0 : PI, '#f4f1e8', '#1f3a8a'); k.sign('কলকাতা পুলিশ', .9, .16, -1.3, .6, s * .892, s > 0 ? 0 : PI, '#f4f1e8', '#1f3a8a'); k.sign('DIAL 100', .5, .14, .7, .6, s * .892, s > 0 ? 0 : PI, '#b3261e', '#ffffff');
    for (const x of [-1.3, 1.36]) { // wheels: tyre, white steel rim with a hub cap, the arch above
      k.add(M.tyre, new THREE.TorusGeometry(.27, .115, 10, 22), x, .385, s * .79); k.add(M.tyre, cz(.3, .2), x, .385, s * .79); k.add(W, cz(.2, .215), x, .385, s * .8); k.add(CH, cz(.075, .23), x, .385, s * .8);
      for (let i = 0; i < 5; i++) k.add(D, cz(.028, .225, 6), x + Math.cos(i * 1.257) * .135, .385 + Math.sin(i * 1.257) * .135, s * .8);
      k.add(D, new THREE.CylinderGeometry(.47, .47, .16, 16, 1, true, PI * .5, PI).rotateX(PI / 2), x, .4, s * .84); k.box(D, .03, .2, .22, x - .44, .16, s * .8);
    }
    k.box(M.lamp, .05, .19, .3, 2.085, .74, s * .6); k.box(CH, .04, .23, .34, 2.075, .72, s * .6); k.box(M.orange, .05, .08, .13, 2.07, .64, s * .8); k.add(M.lamp, new THREE.SphereGeometry(.06, 8, 6).scale(.5, 1, 1), 2.26, .48, s * .56); // head, turn and fog lamps
    k.box(M.red, .05, .42, .13, -2.06, .78, s * .8); k.box(M.orange, .05, .1, .13, -2.062, .7, s * .8);
    k.box(D, .09, .13, .2, .93, 1.26, s * .97); k.beam(D, [.9, 1.2, s * .86], [.93, 1.3, s * .95], .02); k.box(D, .12, .03, .03, .22, 1.02, s * .885); k.box(D, .12, .03, .03, -.62, 1.02, s * .885); // mirrors, handles
    k.beam(D, [-1.9, 1.9, s * .66], [.3, 1.9, s * .66], .022); for (const x of [-1.7, -.7, .2]) k.beam(D, [x, 1.86, s * .66], [x, 1.9, s * .66], .02); // roof rails
  }
  k.box(D, .05, .3, 1.02, 2.09, .62, 0); for (let i = 0; i < 7; i++) k.box(CH, .04, .26, .035, 2.115, .64, -.42 + i * .14); k.box(CH, .04, .04, 1.06, 2.112, .92, 0); // grille
  k.box(M.P.conc, .22, .2, 1.84, 2.17, .34, 0); k.box(M.P.conc, .2, .2, 1.84, -2.16, .36, 0); k.box(D, .26, .03, 1.2, -2.3, .34, 0); // bumpers, rear step
  for (const z of [-.46, .46]) k.beam(D, [2.3, .36, z], [2.3, 1.0, z], .032); k.beam(D, [2.3, 1.0, -.46], [2.3, 1.0, .46], .032); k.beam(D, [2.3, .7, -.46], [2.3, .7, .46], .026); // bull bar
  k.sign('WB 01 P 0100', .5, .13, 2.285, .44, 0, PI / 2, '#f4f1e8', '#141414'); k.sign('WB 01 P 0100', .46, .12, -2.265, .52, .5, -PI / 2, '#f4f1e8', '#141414');
  k.sign('POLICE', .8, .14, .47, 1.775, 0, PI / 2, '#1f3a8a', '#ffffff');
  k.add(M.tyre, cx(.37, .2), -2.2, 1.12, 0); k.add(W, cx(.33, .22), -2.22, 1.12, 0); k.sign('POLICE', .5, .14, -2.335, 1.12, 0, -PI / 2, '#f4f1e8', '#1f3a8a'); // spare wheel in its cover
  // light bar: two long lenses and the siren speaker between them, on a base across the roof
  k.box(D, .34, .05, 1.36, -.25, 1.87, 0); k.box(BEACON.red, .28, .12, .52, -.25, 1.92, -.38); k.box(BEACON.blue, .28, .12, .52, -.25, 1.92, .38); k.box(M.steel, .24, .11, .22, -.25, 1.92, 0); k.box(CH, .3, .015, 1.32, -.25, 2.04, 0);
  k.cyl(D, .01, .014, 1.0, -1.75, 1.87, .55, 4); k.cyl(D, .03, .03, .05, -1.75, 1.87, .55, 6); // aerial
  return k;
}

export class Traffic {
  constructor(scene) {
    this.v = [];
    const E = graph(), tot = E.reduce((s, e) => s + e.len, 0), pe = () => { let t = R() * tot; for (const e of E) if ((t -= e.len) < 0) return e; return E[0]; };
    const PM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
    this.sig = new Signals(scene, E); // traffic lights at the junctions (signals.js)
    const mk = (kit, n, hl, hw, fn, occ = {}) => {
      const im = (g, m) => { const i = new THREE.InstancedMesh(g, m, n); i.castShadow = !m.transparent; i.frustumCulled = false; scene.add(i); return i; };
      const set = { ims: kit.build().children.map(m => { m.updateMatrix(); return im(m.geometry.clone().applyMatrix4(m.matrix), m.material); }) };
      if (occ.paint) { set.paint = set.ims.find(i => i.material === occ.paint); for (let i = 0; i < n; i++) set.paint.setColorAt(i, WHITE); } // each car its own colour (draw)
      for (const key of ['drv', 'pas', 'boy']) if (occ[key]) set[key] = im(occ[key], PM); if (occ.fixed) set.ims.push(im(occ.fixed, PM)); if (occ.frames) set.fr = occ.frames.map(g => im(g, PM));
      for (let i = 0; i < n; i++) this.v.push({ set, idx: i, hl, hw, a: 0, sp: 0, x: 0, z: 0, nop: i % 3 === 0, ...fn(i) });
    };
    const car = (k, lo, hi) => () => { const e = pe(); return { k, e, s: R() * e.len, vmax: rr(lo, hi) }; }, rows = [-3.7, -2.5, -1.3, -.1, 1.1, 2.3];
    const PB = PARKED.filter(q => q.k === 1), PT = PARKED.filter(q => q.k === 0); // standing at the terminus and the taxi stand: drivable, no driver aboard
    const park = (list, gen) => i => { const q = list[i]; return q ? { k: q.k, own: true, park: true, live: 1, x: q.x, z: q.z, a: q.a, roll: q.roll || 0, route: q.route, e: pe(), s: 0, vmax: 9 } : gen(i); };
    mk(taxiKit(), 46 + PT.length, 2.3, .95, park(PT, car(0, 8.5, 11.5)), { drv: bust(DRV(), .2, .78, .4), boy: bust(BOY, .2, .78, .4), pas: bust(look(R), -.72, .76, -.32) });
    // the drawn passengers (until the models load, riders()): the same seeded draws as ever, then each moved onto the nearest bench
    const onSeat = (list, x0, x1, y) => list.map(g => { g.computeBoundingBox(); const b = g.boundingBox, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; let bx = x0; for (const x of seatRows(x0, x1)) if (Math.abs(x - .12 - cx) < Math.abs(bx - .12 - cx)) bx = x; return g.translate(bx - .12 - cx, y - b.min.y, Math.sign(cz) * SEAT_Z[1] - cz); });
    mk(busKit(), 9 + PB.length, 4.8, 1.35, park(PB, i => ({ ...car(1, 7, 9)(), route: BUS_ROUTES[i % BUS_ROUTES.length][0] })), { drv: bust(DRV(), 3.95, 1.4, .7), boy: bust(BOY, 3.95, 1.4, .7), pas: mergeGeometries(onSeat(crowd(rows.slice(0, 5), [-.8, .8], 1.45), -4.1, 2.3, 1.0)) });
    mk(ddKit(), 5, 4.8, 1.35, car(4, 6, 7.5), { drv: bust(DRV(), 3.95, 1.33, .7), boy: bust(BOY, 3.95, 1.33, .7), pas: mergeGeometries([...onSeat(crowd(rows.slice(0, 5), [-.8, .8], 1.33), -3.1, 2.5, 1.0), ...onSeat(crowd([...rows, 3.5], [-.8, .8], 2.66, .7), -4.1, 3.9, 2.91)]) });
    // the puller walks: a cycle of baked strides, one shown at a time
    const po = { ...look(R, false), top: '#d9d2c0', bottom: '#6a5a48', full: false, s: .95 }, rider = bake({ ...look(R, false), s: .95 }, 'sit').rotateY(PI / 2).translate(-.55, .6, 0);
    const frames = Array.from({ length: 8 }, (_, i) => bake(po, 'pull', i / 8 * PI * 2).rotateY(PI / 2).translate(1.75, 0, 0));
    mk(rickKit(), 14, 2.2, .55, car(3, 2.1, 2.9), { fixed: rider, frames });
    // motorbikes: a rider who can be turned off; the boy rides in his place
    { const nu = g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }, rd = o => nu(bake(o, 'ride').rotateY(PI / 2).translate(-.36, .2, 0)), cols = [M.dark, M.red, M.blue, M.dark];
      const helm = () => nu(tint(new THREE.SphereGeometry(.135, 9, 7).translate(-.3, 1.52, 0), '#22252b'));
      const PK = PARKED.filter(q => q.k === 5); if (PK.length) mk(bikeKit(false, M.dark), PK.length, .98, .34, park(PK, car(5, 9.5, 13)), { boy: rd({ top: '#26282e', bottom: '#1c1d21', hair: '#120d0a', skin: '#a06d49', shoe: '#1c1410', full: true, s: .96, ultra: false }) }); // standing at the kerb, no rider
      cols.forEach((c, j) => mk(bikeKit(false, c), 5, .98, .34, car(5, 9.5, 13), { drv: mergeGeometries([rd({ ...look(R, false), s: .97 }), helm()]), boy: rd({ top: '#26282e', bottom: '#1c1d21', hair: '#120d0a', skin: '#a06d49', shoe: '#1c1410', full: true, s: .96, ultra: false }) })); }
    mk(policeKit(), 5, 2.2, .96, () => ({ k: 6, own: true, hide: true, live: 1, x: 1e6, z: 1e6, a: 0, e: E[0], s: 0, vmax: 0 }));
    // trams: on every line (data.js), about one for each 450 m of it, spread along it and half of them coming back. Placed without
    // the city's R(), so nothing else moves. The motorman stands at the front end, a few drawn passengers sit inside until the
    // people models load (riders())
    { const TL = TRAMS.map(t => route(t.p)), slots = []; TL.forEach((r, li) => { const n = Math.max(2, Math.round(r.len / 450)); for (let j = 0; j < n; j++) slots.push([li, (j + .5) / n, j % 2 ? -1 : 1]); });
      const tr = rng(2602), man = { ...look(tr, false), top: '#d9d2bf', bottom: '#3d3a33' }, few = [];
      for (const x of [2.0, 3.6, 5.2, -2.0, -4.4]) for (const s of [-1, 1]) if (tr() < .6) few.push(bust(look(tr), x - .12, TRAM_FLOOR + .42, s * TRAM_SZ[(tr() * 2) | 0]));
      mk(tramKit(), slots.length, 9, 1.25, i => { const [li, f, dir] = slots[i], r = TL[li]; return { k: 2, line: TRAMS[li], r, i: 0, s: r.len * f, dir, vmax: 6.5, stop: Math.floor(r.len * f / 250) }; },
        { drv: bust(man, 8.45, TRAM_FLOOR + 1.0, -.62), pas: mergeGeometries(few) });
    }
    // private cars (cars.js): hatchbacks, saloons, SUVs and white Ambassadors, each in one of its kind's colours, a driver at the
    // wheel and now and then someone beside him. Placed with their own seed after everything else, so the city's R() sequence
    // (and with it the whole map) is exactly as before
    { const cr = rng(5150), pe2 = () => { let t = cr() * tot; for (const e of E) if ((t -= e.len) < 0) return e; return E[0]; }, P = carPaint();
      for (const [ks, c] of Object.entries(CARS)) {
        const k = +ks, [sx, sy, sz] = c.seat, kit = k === 10 ? taxiKit(false, P) : carKit(k);
        mk(kit, c.n, c.hl, c.hw, () => { const e = pe2(); return { k, e, s: cr() * e.len, vmax: c.vmax[0] + cr() * (c.vmax[1] - c.vmax[0]), col: new THREE.Color(c.cols[(cr() * c.cols.length) | 0]) }; },
          { paint: P, drv: bust(look(cr), sx + .12, sy + .16, sz), boy: bust(BOY, sx + .12, sy + .16, sz), pas: bust(look(cr), sx + .12, sy + .16, -sz) });
      } }
    for (const v of this.v) if (v.k === 1 || v.k === 2) { v.tag = v.k === 1 ? busTag(v.route) : tramTag(v.line); scene.add(v.tag); }
    this.m = new THREE.Object3D(); this.m.rotation.order = 'YXZ'; this.update(0, { x: 1e6, z: 1e6 });
  }
  // the buses' passengers from the people models, once they have loaded (main.js): seated on the benches, two standing in the
  // aisle with a hand up on the rail, and the conductor hanging out of the door. One geometry per kind of bus, shared by all of
  // them. Math.random only: the city's sequence is not touched. Phones carry fewer
  riders(kit, lite) {
    if (lite) this.sig.near = 130; // phones draw the traffic lights within a shorter reach
    if (!kit) return;
    this.pasD = lite ? 60 : 120; // the model passengers are about 10-20k triangles a bus: drawn only where you can see them
    const sets = new Map(); for (const v of this.v) if ((v.k === 1 || v.k === 4 || v.k === 2) && v.set.pas) sets.set(v.k, v.set);
    const rnd = Math.random, m4 = new THREE.Matrix4();
    for (const [k, s] of sets) {
      const L = [], put = (o, pose, x, y, z, ry) => L.push(bakeModel(kit, o, pose).applyMatrix4(m4.makeRotationY(ry).setPosition(x, y, z)));
      if (k === 2) { // a tram: people on the benches of both cars, a few standing at the straps, the conductor with his bag
        const seats = []; for (const c of [1, -1]) for (const r of TRAM_ROWS) for (const s of [-1, 1]) for (const z of TRAM_SZ) seats.push([r * c, s * z]);
        for (let i = seats.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [seats[i], seats[j]] = [seats[j], seats[i]]; }
        for (const [x, z] of seats.slice(0, lite ? 9 : 20)) put(look(rnd), 'sit', x - .1, TRAM_FLOOR, z, PI / 2);
        for (const x of [-5.6, -2.6, 6.2]) put(look(rnd), 'strap', x + rnd() * .4, TRAM_FLOOR, (rnd() - .5) * .16, rnd() < .5 ? 0 : PI);
        put({ ...look(rnd, false), top: '#e8e2d4', bottom: '#3d3a33', kurta: false, bag: '#6b4a2b' }, 'strap', -3.4, TRAM_FLOOR, .1, PI / 2);
        s.pas.geometry.dispose(); s.pas.geometry = mergeGeometries(L);
        // the motorman in his khaki, standing at the front controller with his left hand on it (draw() turns him to the other end
        // when the tram runs the other way)
        if (s.drv) { s.drv.geometry.dispose(); s.drv.geometry = bakeModel(kit, { ...look(rnd, false), top: '#b9a77a', bottom: '#5b5242', kurta: false }, 'motorman').applyMatrix4(m4.makeRotationY(PI / 2).setPosition(8.05, TRAM_FLOOR, -.4)); }
        continue;
      }
      const decks = k === 1 ? [[.52, -4.1, 2.3]] : [[.52, -3.1, 2.5], [2.43, -4.1, 3.9]], seats = [];
      for (const [y, x0, x1] of decks) for (const x of seatRows(x0, x1)) for (const s2 of [-1, 1]) for (const z of SEAT_Z) seats.push([x, y, s2 * z]);
      for (let i = seats.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [seats[i], seats[j]] = [seats[j], seats[i]]; }
      const n = lite ? (k === 1 ? 7 : 9) : (k === 1 ? 14 : 18);
      for (const [x, y, z] of seats.slice(0, n)) put(look(rnd), 'sit', x - .1, y, z, PI / 2); // facing forward (+x)
      for (const [x, y] of k === 1 ? [[-1.5, .52], [.9, .52]] : [[-.6, .52]]) put(look(rnd), 'strap', x + rnd() * .4, y, (rnd() - .5) * .2, rnd() < .5 ? 0 : PI); // standing, facing across
      const cond = { ...look(rnd, false), top: '#e8e2d4', bottom: '#3d3a33', kurta: false, bag: '#6b4a2b' };
      put(cond, 'strap', k === 1 ? 3.2 : -3.9, k === 1 ? .34 : .52, -1.05, PI); // on the step, leaning out of the door
      s.pas.geometry.dispose(); s.pas.geometry = mergeGeometries(L);
    }
  }
  put(v) {
    // only vehicles within sight are drawn: each kind's instances are packed into the first s.n slots every frame
    const s = v.set, far = v.hide || (v.x - this.px) ** 2 + (v.z - this.pz) ** 2 > 380 * 380; if (v.tag) v.tag.visible = !far; if (far) { v.slot = -1; return; }
    v.slot = s.n++;
    // passengers have slots of their own, packed like the vehicles': none in a taxi you own, none in a parked bus, and bus riders
    // only within pasD (zero-size instances would still cost their triangles)
    const bus = v.k === 1 || v.k === 4 || v.k === 2, d2 = (v.x - this.px) ** 2 + (v.z - this.pz) ** 2;
    v.ps = s.pas && !(isCar(v) && (v.own || v.nop)) && !(bus && (v.park || d2 > (this.pasD || 1e9) ** 2)) ? s.pn++ : -1;
    this.draw(v);
  }
  // the player's vehicle again, after drive.js has moved it this frame: otherwise it is drawn where it was a frame ago and the
  // hero (seated after the move) sits ahead of it and turned further, sliding off a bike in every turn
  redraw(v) { if (!(v.slot >= 0)) return; this.draw(v); const s = v.set; for (const im of [...s.ims, ...(s.fr || []), s.drv, s.pas, s.boy]) if (im) im.instanceMatrix.needsUpdate = true; if (s.paint) s.paint.instanceColor.needsUpdate = true; }
  draw(v) {
    const m = this.m, s = v.set, idx = v.slot;
    m.position.set(v.x, 0, v.z); m.rotation.set(v.roll || 0, v.a, v.pitch || 0); m.updateMatrix();
    for (const im of s.ims) im.setMatrixAt(idx, v.inside ? ZERO : m.matrix); // v.inside: first person in a taxi, whose open cabin drive.js draws instead
    if (v.tag) { v.tag.position.set(v.x, 0, v.z); v.tag.rotation.set(v.roll || 0, v.a, v.pitch || 0); }
    if (s.drv) s.drv.setMatrixAt(idx, v.own ? ZERO : v.k === 2 && v.dir < 0 ? FLIP.multiplyMatrices(m.matrix, TURN) : m.matrix); if (s.boy) s.boy.setMatrixAt(idx, v.me && !v.hero ? m.matrix : ZERO); // v.hero: the hero model sits there instead (drive.js)
    if (s.fr) { const f = Math.floor(((v.ph || 0) / (PI * 2)) * s.fr.length) % s.fr.length; s.fr.forEach((im, i) => im.setMatrixAt(idx, i === f ? m.matrix : ZERO)); }
    if (s.pas && v.ps >= 0) s.pas.setMatrixAt(v.ps, m.matrix);
    if (s.paint) s.paint.setColorAt(idx, v.col);
  }
  update(dt, p, snd) {
    const V = this.v; this.px = p.x; this.pz = p.z; this.sig.update(dt, p);
    if (!this.sets) this.sets = [...new Set(V.map(v => v.set))].map(s => ({ s, all: [...s.ims, ...(s.fr || []), s.drv, s.pas, s.boy].filter(Boolean) }));
    for (const q of this.sets) q.s.n = q.s.pn = 0;
    for (const v of V) {
      if (v.own) { this.put(v); continue; } // taken by the player: driven or parked
      // what is ahead?
      const fd = v.k === 2 ? v.dir : 1, fx = Math.cos(v.a) * fd, fz = -Math.sin(v.a) * fd, px = p.x - v.x, pz = p.z - v.z, fw = px * fx + pz * fz;
      const man = !v.rider && fw > 0 && fw < v.hl + 7 && Math.abs(px * fz - pz * fx) < v.hw + 1.1; let jam = false, queue = false;
      // a red light ahead (signals.js): pull up with the nose at the stop line. A vehicle already over the line goes on
      const e0 = v.e, stopAt = v.k !== 2 && e0.sig ? e0.len - e0.stop - v.hl : -1, red = stopAt > 2 && v.s < stopAt + .5 && this.sig.red(e0);
      if (!man && !(v.ghost > 0)) for (const o of V) {
        if (o === v) continue; const dx = o.x - v.x, dz = o.z - v.z; if (dx * dx + dz * dz > 500) continue;
        const f = dx * fx + dz * fz; if (f > 0 && f < v.hl + o.hl + 3.2 && Math.abs(dx * fz - dz * fx) < v.hw + o.hw + .25 && (o.k === 2 || Math.cos(o.a - v.a) > -.3)) { jam = true; queue = !!o.wait; break; }
      }
      // a jam clears itself after 5 s (the one behind slips through), but not a queue at a red light: that waits for the green
      // (for at most 45 s, so two vehicles can never hold each other up for ever)
      if (queue && (v.qt = (v.qt || 0) + dt) > 45) queue = false; if (!jam) v.qt = 0;
      v.wait = red || queue;
      if (v.ghost > 0) v.ghost -= dt; if (jam && !queue) { if ((v.jam = (v.jam || 0) + dt) > 5) { v.ghost = 2.5; v.jam = 0; } } else v.jam = 0;
      const stop = man || jam || v.hold > 0; if (v.hold > 0) v.hold -= dt;
      if (snd && dt) { // honk at the player in the way or after a knock; otherwise the odd impatient horn, Kolkata style
        v.hk = (v.hk || 0) - dt;
        if (v.k === 2) { if (v.hk < 0 && px * px + pz * pz < 2500) { snd.bell(v.x, v.z); v.hk = 5 + Math.random() * 6; } }
        else if (v.k === 3) { if (v.hk < 0 && (man || Math.random() < dt * .05)) { snd.ring(v.x, v.z); v.hk = 3 + Math.random() * 5; } }
        else if (v.hk < 0 && (man || v.honk || Math.random() < dt * .03)) { snd.horn(v.x, v.z, v.k && v.k !== 5 ? 1 : 0, man || v.honk ? 1.5 : 1); v.hk = man ? 2.2 : v.honk ? 1.2 : 6 + Math.random() * 10; v.honk = 0; }
      }
      let want = stop ? 0 : v.vmax; if (red) want = Math.min(want, Math.sqrt(8 * Math.max(0, stopAt - v.s))); // braking evenly to the line
      v.sp += (want - v.sp) * Math.min(1, dt * (want < v.sp ? 6 : 1.2));
      if (v.k === 3) v.ph = ((v.ph || 0) + v.sp * dt * 4.3) % (PI * 2);
      let tx, tz, ta = null;
      if (v.k === 2) { // trams shuttle along the line, stop every 250 m, and at each terminus wait and cross over to the other track
        const r = v.r; v.s += v.dir * v.sp * dt;
        if (v.s > r.len) { v.s = r.len; v.dir = -1; v.hold = 9; v.sp = 0; } else if (v.s < 0) { v.s = 0; v.dir = 1; v.hold = 9; v.sp = 0; }
        else { const st = Math.floor(v.s / 250); if (st !== v.stop) { v.stop = st; if (v.s > 40 && v.s < r.len - 40) v.hold = 6; } }
        let i = v.i; while (i < r.cum.length - 2 && v.s > r.cum[i + 1]) i++; while (i > 0 && v.s < r.cum[i]) i--; v.i = i;
        const a = r.p[i], b = r.p[i + 1], sl = r.cum[i + 1] - r.cum[i], f = (v.s - r.cum[i]) / sl, ux = (b[0] - a[0]) / sl, uz = (b[1] - a[1]) / sl;
        v.ox = uz * v.dir; v.oz = -ux * v.dir; // its track: the one on the kerb side of its way (the traffic's side), and that way out
        tx = a[0] + (b[0] - a[0]) * f + v.ox * 3.5; tz = a[1] + (b[1] - a[1]) * f + v.oz * 3.5; ta = Math.atan2(-uz, ux);
      } else {
        v.s += v.sp * dt; if (red && v.s > stopAt) { v.s = stopAt; v.sp = 0; }
        while (v.s > v.e.len) { v.s -= v.e.len; const o = v.e.b.out.filter(q => q !== v.e.rev); v.e = o.length ? o[(Math.random() * o.length) | 0] : v.e.rev; }
        const e = v.e, off = v.k === 3 ? e.w / 2 - 1.5 : v.k === 5 ? e.w / 2 - 2.9 : e.w / 4;
        tx = e.a.x + e.tx * v.s + e.tz * off; tz = e.a.z + e.tz * v.s - e.tx * off;
        if (!v.live) ta = Math.atan2(-e.tz, e.tx);
      }
      if (!v.live) { v.live = 1; v.x = tx; v.z = tz; v.a = ta; }
      if (v.kt > 0) { // shunted by the player's car: slides and spins, then drives back into its lane
        v.kt -= dt; v.x += v.kx * dt; v.z += v.kz * dt; v.a += v.ks * dt; const d = 1 - Math.min(1, 3 * dt); v.kx *= d; v.kz *= d; v.ks *= d;
      } else {
        const ox = v.x, oz = v.z, kk = Math.min(1, dt * 3); v.x += (tx - ox) * kk; v.z += (tz - oz) * kk; // eased, so corners and U-turns are driven, not jumped
        if (ta === null && Math.hypot(v.x - ox, v.z - oz) > .004) ta = Math.atan2(-(v.z - oz), v.x - ox);
        if (ta !== null) v.a += wrap(ta - v.a) * Math.min(1, dt * 5);
      }
      this.put(v);
    }
    for (const q of this.sets) { for (const im of q.all) { im.count = im === q.s.pas ? q.s.pn : q.s.n; im.instanceMatrix.needsUpdate = true; } if (q.s.paint) q.s.paint.instanceColor.needsUpdate = true; }
  }
  // keep the player (on foot) out of vehicles
  push(p, rad, skip) {
    for (const v of this.v) {
      if (v === skip) continue;
      const dx = p.x - v.x, dz = p.z - v.z; if (dx * dx + dz * dz > 144) continue;
      const c = Math.cos(v.a), s = Math.sin(v.a); let lx = dx * c - dz * s, lz = dx * s + dz * c;
      const ex = v.hl + rad - Math.abs(lx), ez = v.hw + rad - Math.abs(lz);
      if (ex > 0 && ez > 0) { if (ex < ez) lx = Math.sign(lx || 1) * (v.hl + rad); else lz = Math.sign(lz || 1) * (v.hw + rad); p.x = v.x + lx * c + lz * s; p.z = v.z - lx * s + lz * c; }
    }
  }
  // the player's car c against every other vehicle: returns how far c is pushed out, and shunts what it hits
  bump(c) {
    let px = 0, pz = 0; const fx = Math.cos(c.a), fz = -Math.sin(c.a), rad = c.hw + .1;
    for (const o of this.v) {
      if (o === c) continue; const ddx = c.x - o.x, ddz = c.z - o.z; if (ddx * ddx + ddz * ddz > 300) continue;
      const co = Math.cos(o.a), so = Math.sin(o.a);
      for (const d of [c.hl * .8, 0, -c.hl * .8]) {
        const qx = c.x + px + fx * d - o.x, qz = c.z + pz + fz * d - o.z, lx = qx * co - qz * so, lz = qx * so + qz * co, ex = o.hl + rad - Math.abs(lx), ez = o.hw + rad - Math.abs(lz);
        if (ex <= 0 || ez <= 0) continue;
        const nx = ex < ez ? Math.sign(lx || 1) : 0, nz = ex < ez ? 0 : Math.sign(lz || 1), pen = Math.min(ex, ez), wx = nx * co + nz * so, wz = -nx * so + nz * co;
        px += wx * pen; pz += wz * pen;
        if (!o.own && o.k !== 2 && Math.abs(c.sp) > 2.5 && !(o.kt > 0)) { const m = o.k === 3 || o.k === 5 ? 1 : isCar(o) ? (o.k === 9 ? .45 : .6) : .3, s = Math.abs(c.sp); o.kt = 1.2; o.kx = -wx * s * m; o.kz = -wz * s * m; o.ks = (Math.random() - .5) * s * .3 * m; o.hold = 3.5; o.sp = 0; o.honk = 1; o.hk = .3 + Math.random() * .5; }
      }
    }
    return [px, pz];
  }
}
