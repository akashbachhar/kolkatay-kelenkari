import * as THREE from 'three';
import { Kit, M, PI } from './kit.js';

// Private cars on the road besides the yellow taxis: a small hatchback, a compact saloon, an upright SUV and the white
// Ambassador (traffic.js taxiKit, without the taxi's livery). Generic shapes, no makers' names or badges. Vehicle space as for
// every vehicle: x forward, z to the right, y up; right-hand drive, so the driver sits at +z.
// The bodies are painted white (PAINT) and tinted per car through InstancedMesh.instanceColor, so each kind comes in several
// colours. Each kind also has a fitted-out cabin for first person (carKit(k, true) + carCabin(k)), like the taxi's.
//   body/glass/roof: Kit.loft sections [x, half-width, y0, y1]; pil: the window pillars; cut: the part of the body's top cut away
//   for the cabin [x0, x1, y, half-width]; seat: the driver's hips [x, y, z]; S: the hero's scale at the wheel (as the taxi's
//   CAB_S, so his head clears the headliner at roofIn); wheel/r/tilt: the steering wheel; eye/down: first-person view
export const CARS = {
  7: { name: 'Hatchback', n: 10, hl: 1.8, hw: .8, vmax: [8.5, 11], max: 22, acc: 9.5, plate: 'WB 06 K 2231', cols: ['#e9e7e1', '#a3201b', '#a7abaf', '#2b4c8c', '#d8d2c0'],
    sq: 3.6, wx: [-1.17, 1.17], wr: .29, wz: .69,
    body: [[-1.8, .66, .36, .88], [-1.76, .75, .3, .95], [-1.5, .78, .28, .97], [.3, .78, .28, .97], [1.05, .78, .29, .95], [1.45, .76, .31, .86], [1.72, .7, .33, .76], [1.8, .62, .36, .68]],
    glass: [[-1.74, .66, .86, 1.3], [-1.62, .7, .86, 1.42], [-1.3, .72, .86, 1.47], [.25, .72, .86, 1.47], [.55, .71, .86, 1.4], [1.05, .68, .86, .97]],
    roof: [[-1.66, .67, 1.38, 1.44], [-1.55, .71, 1.42, 1.5], [.25, .71, 1.43, 1.5], [.5, .7, 1.41, 1.47]],
    pil: { a: [1.03, .96, .55, 1.44], b: -.28, c: [-1.74, .95, -1.6, 1.43], ct: .16 }, belt: .96, nose: 1.8, tail: -1.8, lampY: .8, front: .62,
    cut: [-1.5, 1.0, .9, .73], floor: .23, roofIn: 1.43, seat: [-.06, .56, .37], S: .92, rear: -.9,
    wheel: [.4, .98, .37], r: .17, tilt: .5, eye: [-.18, 1.22, .37], down: .24, trim: '#2e3034' },
  8: { name: 'Saloon', n: 10, hl: 2.0, hw: .86, vmax: [9, 12], max: 26, acc: 10, plate: 'WB 02 AK 4417', cols: ['#a7abaf', '#e9e7e1', '#5a1a20', '#3e4146', '#14161a', '#2a3a5c'],
    sq: 3.6, wx: [-1.28, 1.32], wr: .31, wz: .75,
    body: [[-2.0, .68, .42, .86], [-1.95, .8, .34, .97], [-1.7, .84, .31, .99], [.3, .85, .3, .99], [1.1, .85, .31, .96], [1.6, .83, .33, .88], [1.92, .76, .35, .78], [2.0, .66, .38, .7]],
    glass: [[-1.4, .72, .9, .98], [-1.05, .77, .9, 1.4], [-.7, .79, .9, 1.48], [.3, .79, .9, 1.48], [.62, .77, .9, 1.4], [1.12, .73, .9, .99]],
    roof: [[-.86, .74, 1.42, 1.47], [-.66, .77, 1.45, 1.53], [.3, .77, 1.45, 1.53], [.52, .75, 1.42, 1.49]],
    pil: { a: [1.1, .97, .58, 1.45], b: -.16, c: [-1.38, .97, -.84, 1.45], ct: .12 }, belt: .98, nose: 2.0, tail: -2.0, lampY: .84, front: .62,
    cut: [-1.55, 1.05, .93, .8], floor: .25, roofIn: 1.46, seat: [-.08, .58, .4], S: .92, rear: -1.0,
    wheel: [.38, 1.0, .4], r: .17, tilt: .5, eye: [-.2, 1.25, .4], down: .24, trim: '#8a7f6c' },
  9: { name: 'SUV', n: 7, hl: 2.2, hw: .92, vmax: [8.5, 11.5], max: 24, acc: 8.5, plate: 'WB 24 S 7070', cols: ['#e9e7e1', '#121315', '#7b8086', '#5b1416'],
    sq: 5, wx: [-1.4, 1.42], wr: .37, wz: .8,
    body: [[-2.2, .84, .5, 1.12], [-2.16, .9, .44, 1.17], [.9, .91, .43, 1.17], [1.55, .91, .45, 1.14], [2.12, .87, .5, 1.06], [2.2, .8, .54, .98]],
    glass: [[-2.12, .8, 1.1, 1.76], [-2.02, .84, 1.1, 1.82], [.5, .84, 1.1, 1.82], [.7, .82, 1.1, 1.72], [1.2, .79, 1.1, 1.16]],
    roof: [[-2.1, .8, 1.76, 1.84], [-2.0, .84, 1.79, 1.9], [.53, .84, 1.79, 1.9], [.68, .82, 1.76, 1.85]],
    pil: { a: [1.18, 1.15, .64, 1.79], b: -.32, c: [-2.08, 1.15, -2.02, 1.78], ct: .14 }, belt: 1.16, nose: 2.2, tail: -2.2, lampY: .98, front: .66,
    cut: [-2.05, 1.12, 1.1, .85], floor: .56, roofIn: 1.84, seat: [.02, .92, .42], S: 1, rear: -.95,
    wheel: [.5, 1.32, .42], r: .19, tilt: .6, eye: [-.14, 1.62, .42], down: .26, trim: '#2e3034' },
  10: { name: 'Ambassador', n: 6, hl: 2.3, hw: .95, vmax: [8, 10.5], max: 23, acc: 8.5, cols: ['#eceae2', '#e4dcc6', '#1a1b1e'],
    seat: [.08, .62, .4], S: .92, wheel: [.56, 1.06, .4], r: .16, tilt: .45, eye: [-.04, 1.3, .4], down: .26 },
};
export const isCar = v => v.k === 0 || v.k >= 7;
let PAINT = null; // white car paint under lacquer: instanceColor gives each car its colour
export const carPaint = () => (PAINT ??= new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .38, metalness: .25, clearcoat: .9, clearcoatRoughness: .15 }));
const cz = (r, w, s = 14) => new THREE.CylinderGeometry(r, r, w, s).rotateX(PI / 2);
// the glass loft's half-width at (x, y): its sections interpolated along x, then the rounded cross-section (Kit.loft's
// superellipse of exponent GN) narrowing towards the top and the bottom
const GN = 3.4;
function glassZ(c, x, y, foot = false) { // foot: a pillar's foot on the waistline, as wide as the glass gets there
  const G = c.glass; let i = 0; while (i < G.length - 2 && x > G[i + 1][0]) i++;
  const a = G[i], b = G[i + 1], t = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))), l = j => a[j] + (b[j] - a[j]) * t;
  if (foot) return l(1) * .96;
  const u = Math.min(.9, Math.abs( /* never the very top, where the glass narrows to nothing: a pillar's top would cross the windscreen */(y - (l(2) + l(3)) / 2) / ((l(3) - l(2)) / 2)));
  return l(1) * Math.pow(1 - Math.pow(u, GN), 1 / GN);
}
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o });

// the top of a closed body loft cut away over the cabin (the taxi does the same), so a first-person cabin shows inside it
export function cutTop(k, m, test) {
  const list = k.parts.get(m), g = list[list.length - 1], p = g.attributes.position.array, keep = [];
  for (let i = 0; i < p.length; i += 9) { const x = (p[i] + p[i + 3] + p[i + 6]) / 3, y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3; if (!test(x, y, z)) keep.push(i / 9); }
  const out = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) { const s = a.itemSize, arr = new a.array.constructor(keep.length * 3 * s); keep.forEach((t, j) => arr.set(a.array.subarray(t * 3 * s, t * 3 * s + 3 * s), j * 3 * s)); out.setAttribute(n, new THREE.BufferAttribute(arr, s)); }
  list[list.length - 1] = out;
}

// a car's body. inside: the player's own car for first person: the body's top cut open over the cabin and none of the stand-in
// seats the passing cars have (carCabin fits it out); P: the paint (the cabin's own, coloured like the car it stands in for)
export function carKit(k, inside = false, P = carPaint()) {
  const c = CARS[k], K = new Kit(), CH = M.chrome, D = M.dark, hw = c.hw, x0 = c.tail, x1 = c.nose, suv = k === 9;
  K.loft(P, c.body, c.sq, 24);
  if (inside) { const [a, b, y, w] = c.cut; cutTop(K, P, (x, yy, z) => yy > y && Math.abs(z) < w && x > a && x < b); }
  K.loft(M.cglass, c.glass, GN, 20); K.loft(P, c.roof, 3.6, 20);
  const pl = c.pil, belt = c.belt;
  for (const s of [-1, 1]) {
    // the window pillars lie on the glass, following its curve in towards the roof
    const on = (x, y, f) => [x, y, s * (glassZ(c, x, y, f) + .012)];
    K.beam(P, on(pl.a[0], pl.a[1] + .02, 1), on(pl.a[2], pl.a[3] - .03), .065); // A-pillars along the windscreen's edges
    K.beam(P, on(pl.b, belt + .02, 1), on(pl.b, pl.a[3] - .02), .085); // B-pillars
    K.beam(P, on(pl.c[0], pl.c[1] + .02, 1), on(pl.c[2], pl.c[3] - .03), pl.ct); // C-pillars
    // wheels: tyre, alloy or steel rim with a hub, the arch above lined in black
    for (const x of c.wx) {
      K.add(M.tyre, new THREE.TorusGeometry(c.wr * .72, c.wr * .3, 8, 20), x, c.wr, s * c.wz); K.add(M.tyre, cz(c.wr * .95, .2), x, c.wr, s * c.wz);
      K.add(M.steel, cz(c.wr * .55, .21, 16), x, c.wr, s * (c.wz + .005)); K.add(CH, cz(c.wr * .18, .23, 10), x, c.wr, s * (c.wz + .01));
      for (let i = 0; i < 5; i++) K.add(D, cz(c.wr * .09, .215, 6), x + Math.cos(i * 1.257) * c.wr * .33, c.wr + Math.sin(i * 1.257) * c.wr * .33, s * (c.wz + .008));
      K.add(D, new THREE.CylinderGeometry(c.wr + .08, c.wr + .08, .14, 16, 1, true, PI * .5, PI).rotateX(PI / 2), x, c.wr + .02, s * (hw - .02));
    }
    // door shut lines, handles, the mirror on its arm, a side indicator; a black rubbing strip along the doors
    const dx = [Math.min(pl.a[0] - .05, c.wx[1] - c.wr - .14), pl.b, suv ? pl.c[0] + .55 : pl.c[0] + .32]; // the front door starts behind the front wheel
    for (const x of dx) K.box(D, .014, belt - .36, .02, x, .36, s * (hw - .005));
    for (const x of [pl.b + .2, dx[2] + .2]) K.box(CH, .12, .025, .025, x, belt - .1, s * (hw + .005));
    K.box(D, (dx[0] - dx[2]) * .98, .05, .02, (dx[0] + dx[2]) / 2, belt - .42, s * (hw + .008));
    K.beam(D, [pl.a[0] - .12, belt + .02, s * (hw - .04)], [pl.a[0] - .16, belt + .06, s * (hw + .1)], .03); K.add(P, new THREE.BoxGeometry(.08, .1, .17), pl.a[0] - .17, belt + .1, s * (hw + .14));
    K.box(M.orange, .07, .03, .015, c.wx[1] + .48, belt - .2, s * (hw - .02));
    // head lamps, indicators; tail lamps
    const nw = c.body.at(-1)[1], tw = c.body[0][1]; // the nose's and the tail's half-widths: the lamps sit inside them
    K.add(M.lamp, new THREE.BoxGeometry(.06, .13, .28), x1 - .04, c.lampY, s * (nw - .2), 0, 0, suv ? 0 : -.35); K.box(CH, .04, .15, .3, x1 - .07, c.lampY - .075, s * (nw - .2));
    K.box(M.orange, .05, .05, .09, x1 - .04, c.lampY - .13, s * (nw - .08));
    K.box(M.red, .05, .2, .2, x0 + .03, c.lampY + (suv ? .05 : 0), s * (tw - .14)); K.box(M.orange, .05, .06, .12, x0 + .03, c.lampY - .12, s * (tw - .16));
  }
  // nose: black grille with a chrome bar, the bumper, the number plate; tail the same, a rear wiper, the boot or tailgate line
  K.box(D, .05, .14, hw * .9, x1 - .03, c.lampY - .06, 0); K.box(CH, .05, .025, hw * .9, x1 - .015, c.lampY + .02, 0);
  K.box(D, .2, .17, hw * 2 - .08, x1 - .05, .3, 0); K.box(D, .18, .17, hw * 2 - .1, x0 + .06, .32, 0);
  K.sign(c.plate, .44, .11, x1 + .055, .4, 0, PI / 2, '#f4f1e8', '#141414'); K.sign(c.plate, .44, .11, x0 - .045, .44 + (suv ? .2 : 0), 0, -PI / 2, '#f4f1e8', '#141414');
  K.box(D, .02, .015, hw * 1.4, x0 + .02, c.lampY + .1, 0);
  if (suv) { // a spare wheel in its cover on the tailgate, roof rails, side steps, a black lower cladding
    K.add(M.tyre, new THREE.CylinderGeometry(.34, .34, .2, 18).rotateZ(PI / 2), x0 - .1, .98, 0); K.add(D, new THREE.CylinderGeometry(.3, .3, .21, 18).rotateZ(PI / 2), x0 - .1, .98, 0);
    for (const s of [-1, 1]) { K.beam(D, [-1.9, 1.95, s * .66], [.5, 1.95, s * .66], .03); for (const x of [-1.8, -.6, .4]) K.beam(D, [x, 1.88, s * .66], [x, 1.95, s * .66], .03); K.box(D, 1.9, .06, .16, -.05, .4, s * (hw + .05)); }
  }
  K.beam(D, [x0 + .05, c.glass[0][3] - .15, -.18], [x0 + .07, c.glass[0][3] - .05, .2], .015); // rear wiper
  for (const s of [-1, 1]) K.beam(D, [c.glass.at(-1)[0] - .05, c.glass.at(-1)[3] + .03, s * .05], [c.glass.at(-1)[0] - .2, c.glass.at(-1)[3] + .12, s * .45], .015); // front wipers
  if (!inside) { // the passing cars: a dark cabin floor just over the body's top, and the seat backs showing through the glass
    const [a, b] = c.cut, fy = Math.max(...c.body.map(q => q[3])) + .012; K.box(D, b - a, .03, hw * 1.6, (a + b) / 2, fy, 0);
    const trim = mat(c.trim), gTop = x => { const G = c.glass; let i = 0; while (i < G.length - 2 && x > G[i + 1][0]) i++; const t = Math.max(0, Math.min(1, (x - G[i][0]) / (G[i + 1][0] - G[i][0]))); return G[i][3] + (G[i + 1][3] - G[i][3]) * t; };
    for (const s of [-1, 1]) K.box(trim, .12, .5, .5, c.seat[0] - .28, fy, s * .37);
    const rx = Math.max(c.rear - .3, c.pil.c[0] + .3); K.box(trim, .12, Math.min(.44, gTop(rx) - fy - .12), hw * 1.6, rx, fy, 0); // the rear seat back, under the rear glass K.box(D, .3, .12, hw * 1.7, c.wheel[0] + .22, fy, 0);
  }
  return K;
}

// the cabin of the player's own car for first person (the taxi has taxiCabin in drive.js): carpet, two front bucket seats with
// headrests and a rear bench in the car's trim, the dash with an instrument binnacle in front of the driver, a centre stack with
// air vents and a radio, the glovebox, the floor console and gear lever, three pedals, door panels with armrests and pulls, the
// headliner, sun visors, the mirror, and something hanging from it
export function carCabin(k, P) {
  const c = CARS[k], g = carKit(k, true, P).build(), K = new Kit();
  const trim = mat(c.trim, { roughness: .95 }), plast = mat('#26272a', { roughness: .7 }), carpet = mat('#1d1c1b', { roughness: 1 }), lin = mat('#cfc8ba', { roughness: .95 });
  const dial = new THREE.MeshStandardMaterial({ color: '#0d0f12', roughness: .4, emissive: '#3a6ea8', emissiveIntensity: .35 }), cyl = (r, h, s = 16) => new THREE.CylinderGeometry(r, r, h, s);
  const [sx, sy, sz] = c.seat, fl = c.floor, hw = c.hw - .08, [wx, wy] = c.wheel, dashX = wx + .2, top = c.roofIn;
  K.box(carpet, c.cut[1] - c.cut[0], .04, hw * 2, (c.cut[0] + c.cut[1]) / 2, fl, 0); K.box(carpet, .06, wy - fl - .15, hw * 2, dashX + .32, fl, 0); // floor, firewall
  for (const s of [-1, 1]) { // front seats: cushion, backrest leaning back, headrest on two posts
    const z = s * sz; K.box(plast, .46, sy - fl - .14, .44, sx + .02, fl, z); K.box(trim, .5, .13, .48, sx + .02, sy - .14, z);
    K.add(trim, new THREE.BoxGeometry(.13, .62, .48), sx - .24, sy + .22, z, 0, 0, .2); K.add(trim, new THREE.BoxGeometry(.1, .2, .3), sx - .32, sy + .63, z, 0, 0, .2);
    for (const dz of [-.08, .08]) K.beam(M.chrome, [sx - .3, sy + .5, z + dz], [sx - .32, sy + .56, z + dz], .012);
  }
  K.box(trim, .5, .13, hw * 1.75, c.rear, sy - .16, 0); K.add(trim, new THREE.BoxGeometry(.13, .58, hw * 1.75), c.rear - .26, sy + .18, 0, 0, 0, .22); // rear bench
  K.box(plast, .55, .2, .2, sx + .05, fl, 0); K.beam(M.chrome, [sx + .25, fl + .2, 0], [sx + .2, fl + .38, 0], .012); K.add(M.dark, new THREE.SphereGeometry(.03, 8, 6), sx + .2, fl + .4, 0); // console, gear lever
  // dash: the long top under the windscreen, its face, the binnacle with two dials in front of the driver, the centre stack
  K.box(plast, .45, .12, hw * 2, dashX + .1, wy - .06, 0); K.add(plast, cyl(.06, hw * 2, 10).rotateX(PI / 2), dashX - .1, wy, 0);
  K.box(plast, .05, wy - fl - .25, hw * 2, dashX - .12, fl + .25, 0);
  K.add(plast, new THREE.BoxGeometry(.14, .12, .34), dashX - .08, wy + .03, sz); for (const dz of [-.08, .08]) K.add(dial, new THREE.CircleGeometry(.055, 20), dashX - .151, wy + .03, sz + dz, -PI / 2);
  K.box(plast, .06, .26, .24, dashX - .13, wy - .32, 0); K.add(dial, new THREE.PlaneGeometry(.18, .07), dashX - .161, wy - .14, 0, -PI / 2); // radio
  for (const z of [-.08, .08]) K.box(M.dark, .02, .05, .09, dashX - .16, wy - .05, z); for (const z of [-hw + .1, hw - .1]) K.box(M.dark, .02, .06, .08, dashX - .16, wy - .06, z); // air vents
  K.box(plast, .02, .12, .3, dashX - .14, wy - .2, -sz); K.box(M.chrome, .02, .015, .05, dashX - .15, wy - .12, -sz); // glovebox
  for (const [z, w] of [[sz + .14, .06], [sz, .07], [sz - .14, .05]]) { K.box(M.dark, .02, .12, .012, dashX + .2, fl + .1, z); K.add(M.tyre, new THREE.BoxGeometry(.02, .07, w), dashX + .16, fl + .12, z, 0, 0, -.5); }
  for (const s of [-1, 1]) { // door panels with a pull and an armrest
    K.box(trim, c.cut[1] - c.cut[0] - .2, c.belt - fl - .05, .04, (c.cut[0] + c.cut[1]) / 2 - .1, fl, s * (hw + .02));
    for (const x of [sx + .1, c.rear + .1]) { K.box(plast, .34, .05, .07, x, c.belt - .25, s * (hw - .01)); K.box(M.chrome, .08, .02, .03, x + .22, c.belt - .1, s * hw); }
  }
  K.box(lin, c.cut[1] - c.cut[0] - .2, .015, hw * 2, (c.cut[0] + c.cut[1]) / 2 - .15, top, 0); // headliner
  for (const s of [-1, 1]) K.add(lin, new THREE.BoxGeometry(.18, .015, .36), wx + .02, top - .03, s * .38, 0, 0, -.25); // sun visors
  const mx = c.pil.a[2] + .05; K.beam(M.dark, [mx, top, 0], [mx + .04, top - .06, 0], .016); K.box(M.dark, .03, .06, .22, mx + .05, top - .13, 0); K.add(M.glass, new THREE.PlaneGeometry(.2, .045), mx + .034, top - .1, 0, -PI / 2); // mirror
  if (k === 9) for (let i = 0; i <= 10; i++) { const t = i / 10; K.add(i % 3 ? M.orange : M.yellow, new THREE.SphereGeometry(.013, 7, 5), mx + .03, top - .17 - Math.sin(t * PI) * .08, (t - .5) * .12); } // a marigold string
  else { K.beam(M.dark, [mx + .03, top - .16, 0], [mx + .03, top - .3, 0], .004); K.add(k === 7 ? M.red : M.green, new THREE.BoxGeometry(.01, .07, .05), mx + .03, top - .33, 0); } // an air freshener
  g.add(K.build()); return g;
}
