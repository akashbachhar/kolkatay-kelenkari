// People, second generation: Quaternius' Universal Base Characters (CC0, realistic proportions, a textured face and skin)
// on the Unreal mannequin skeleton, moved by motion-captured clips from his Universal Animation Libraries 1 and 2 (CC0).
// The free bodies come in underwear only, so the clothes are made here from the body itself:
//  - every vertex gets a slot by where it is on the body (1 skin, 2 top, 3 bottom, 4 hair, 5 shirt or blouse, 6 tie, border
//    or dupatta, 7 the thighs: a kurta's colour or the trousers', 8 the forearms: a long sleeve or bare skin, 0 its own colour)
//  - the clothed parts are smoothed (Taubin, so they do not shrink) and puffed out a little, which takes the muscles away
//  - the saree gets a real skirt to the ankles (rings skinned to the hips and legs) and the legs under it are removed
// Each person is one skinned primitive with one texture atlas per sex (skin, hair, eyes), divided by the mean skin and hair
// colour so the game tints it per person. The clips are retargeted to these bodies here and stored once per sex (man.glb,
// dress.glb); the other models share them (same bones). Bones are renamed to the names the game already uses.
import fs from 'node:fs';
import path from 'node:path';
import { unzipSync } from 'fflate';
import sharp from 'sharp';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, prune, resample, meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';

const UAL1 = 'https://opengameart.org/sites/default/files/universal_animation_librarystandard.zip';
const UAL2 = 'https://opengameart.org/sites/default/files/universal_animation_library_2standard.zip';
const UBC = 'https://quaternius.itch.io/universal-base-characters';

// the game's bone names (the old models' names, so chars.js and drive.js keep working)
function RN(n) {
  const T = { root: 'Root', pelvis: 'Hips', spine_01: 'Abdomen', spine_02: 'Chest', spine_03: 'Torso', neck_01: 'Neck', Head: 'Head' };
  if (T[n]) return T[n];
  let m = n.match(/^(clavicle|upperarm|lowerarm|hand|thigh|calf|foot|ball|ball_leaf)_([lr])$/);
  if (m) return { clavicle: 'Shoulder', upperarm: 'UpperArm', lowerarm: 'LowerArm', hand: 'Wrist', thigh: 'UpperLeg', calf: 'LowerLeg', foot: 'Foot', ball: 'Toe', ball_leaf: 'ToeTip' }[m[1]] + m[2].toUpperCase();
  m = n.match(/^(index|middle|ring|pinky|thumb)_0(\d)(_leaf)?_([lr])$/); // phalanges 01..03 become 2..4 (the old rigs' 1 was the knuckle)
  if (m) return m[1][0].toUpperCase() + m[1].slice(1) + (+m[2] + 1) + m[4].toUpperCase();
  return n;
}
// UAL1's Rigify names (three.js drops the dots) → the mannequin's
function MAP1(n) {
  if (n === 'root') return 'root'; let m = n.replace(/^DEF-/, '').replace(/\./g, ''); const side = /L$/.test(m) ? '_l' : /R$/.test(m) ? '_r' : ''; if (side) m = m.slice(0, -1);
  const T = { hips: 'pelvis', spine001: 'spine_01', spine002: 'spine_02', spine003: 'spine_03', neck: 'neck_01', head: 'Head', shoulder: 'clavicle', upper_arm: 'upperarm', forearm: 'lowerarm', hand: 'hand', thigh: 'thigh', shin: 'calf', foot: 'foot', toe: 'ball' };
  if (T[m]) return T[m] + side; const f = m.match(/^(f_)?(index|middle|pinky|ring|thumb)0(\d)$/); return f ? `${f[2]}_0${f[3]}${side}` : null;
}
const MAP2 = n => n; // UAL2 is on the mannequin itself

// [game clip, library, source clip]
const CLIPS_M = [['idle', 1, 'Idle_Loop'], ['walk', 1, 'Walk_Loop'], ['run', 1, 'Jog_Fwd_Loop'], ['sitting', 1, 'Sitting_Idle_Loop'], ['punch', 1, 'Punch_Jab'],
  ['punch_left', 1, 'Punch_Jab'], ['punch_right', 1, 'Punch_Cross'], ['hitrecieve', 1, 'Hit_Chest'], ['death', 1, 'Death01'], ['interact', 1, 'Interact'],
  ['swordslash', 2, 'Sword_Regular_A']];
const CLIPS_F = [['idle', 1, 'Idle_Loop'], ['walk', 1, 'Walk_Loop'], ['run', 1, 'Jog_Fwd_Loop'], ['sitting', 1, 'Sitting_Idle_Loop'], ['punch', 1, 'Punch_Jab'], ['swordslash', 2, 'Sword_Regular_A']];

// [game name, sex, clothes, hair parts, triangles to aim for (0: all), clips]
const PEOPLE = [
  ['man', 'm', 'man', ['Hair_SimpleParted'], 6000, CLIPS_M],
  ['man2', 'm', 'man', ['Hair_Buzzed', 'Hair_Beard'], 6000, null],
  ['kurta', 'm', 'kurta', ['Hair_SimpleParted'], 6500, null],
  ['suit', 'm', 'suit', ['Hair_SimpleParted'], 6000, null],
  ['dress', 'f', 'saree', ['Hair_Buns'], 6500, CLIPS_F],
  ['woman', 'f', 'kameez', ['Hair_Long'], 6500, null],
  ['hero', 'm', 'suit', ['Hair_SimpleParted'], 0, null],
];
const LO = 1900; // the standing crowd's copies

// atlas regions [u0, v0, size] (fractions of the atlas; v from the top, as glTF has it)
const REG = { body: [0, 0, .75], hair1: [.75, 0, .25], hair2: [.75, .25, .25], eye: [.75, .5, .125], white: [.875, .5, .125] };
const AT = 2048;

const unzip = (p, re) => { const z = unzipSync(fs.readFileSync(p), { filter: f => re.test(f.name) }), o = {}; for (const [n, d] of Object.entries(z)) if (d.length) o[n.replace(/.*\//, '')] = d; return o; };
async function readG(io, F, name) { // a .gltf from the unzipped files (a few image names in the files end in _png.png; the images are .png)
  const json = JSON.parse(Buffer.from(F[name + '.gltf']).toString()), res = {};
  for (const u of [...(json.buffers || []), ...(json.images || [])].map(b => b.uri).filter(Boolean)) { const d = F[decodeURI(u)] || F[decodeURI(u).replace(/_png\.png$/, '.png')]; if (!d) throw new Error('missing ' + u); res[u] = d; }
  return io.readJSON({ json, resources: res });
}
const floats = a => { const n = a.getCount(), k = a.getElementSize(), o = new Float32Array(n * k), e = []; for (let i = 0; i < n; i++) { a.getElement(i, e); o.set(e, i * k); } return o; };
function partsOf(doc) {
  const out = [];
  for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(), sk = n.getSkin(); if (!m || !sk) continue;
    const jn = sk.listJoints().map(j => j.getName());
    for (const p of m.listPrimitives()) out.push({ node: n.getName(), mat: p.getMaterial()?.getName() || '', jn, P: floats(p.getAttribute('POSITION')), N: floats(p.getAttribute('NORMAL')), U: floats(p.getAttribute('TEXCOORD_0')),
      J: floats(p.getAttribute('JOINTS_0')), W: floats(p.getAttribute('WEIGHTS_0')), I: Uint32Array.from(p.getIndices().getArray()) });
  }
  return out;
}
// the skeleton of a body: joints (names, inverse bind matrices), every node from the scene root down, bind positions
function skeletonOf(doc) {
  const root = doc.getRoot(), body = root.listNodes().find(n => n.getMesh() && n.getSkin() && /superhero/i.test(n.getName())), skin = body.getSkin(), joints = skin.listJoints();
  const names = joints.map(j => j.getName()), ibm = floats(skin.getInverseBindMatrices()), nodes = [], seen = new Set();
  const parentOf = new Map(); for (const n of root.listNodes()) for (const c of n.listChildren()) parentOf.set(c, n);
  const add = n => { if (seen.has(n)) return; const p = parentOf.get(n); if (p) add(p); seen.add(n); nodes.push({ name: n.getName(), t: n.getTranslation(), r: n.getRotation(), s: n.getScale(), parent: p?.getName() || null, joint: names.includes(n.getName()) }); };
  for (const j of joints) add(j);
  const at = {}; names.forEach((n, i) => { const m = new THREE.Matrix4().fromArray(ibm, i * 16).invert(); at[n] = new THREE.Vector3().setFromMatrixPosition(m); });
  return { names, ibm, nodes, at };
}

// ── clothes
const isArm = b => /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)/.test(b), isHand = b => /^(hand|index|middle|ring|pinky|thumb)/.test(b);
const isLeg = b => /^(thigh|calf)/.test(b), isFoot = b => /^(foot|ball)/.test(b), isHead = b => /^(Head|neck)/.test(b);
function slotOf(style, sk, p, b, partSlot) {
  if (partSlot != null) return partSlot;
  if (style === 'kurta') style = 'man';
  const A = sk.at, [x, y, z] = p, ax = Math.abs(x), pel = A.pelvis.y, waist = pel + .08, knee = A.calf_l.y, ankle = A.foot_l.y, sh = A.upperarm_l.y;
  if (isHead(b)) return 1;
  if (isFoot(b) || y < ankle + .02) return style === 'saree' || style === 'kameez' ? 1 : 0;
  if (isArm(b) && ax > A.upperarm_l.x - .03) {
    const xs = A.upperarm_l.x, xw = A.hand_l.x, t = (ax - xs) / (xw - xs), te = (A.lowerarm_l.x - xs) / (xw - xs);
    if (isHand(b) && t > .99) return 1;
    if (style === 'man') return t < .78 * te ? 2 : t < .985 ? 8 : 1;
    if (style === 'suit') return t < .95 ? 2 : t < .985 ? 5 : 1;
    if (style === 'saree') return t < .2 ? 5 : 1;
    return t < 1.08 * te ? 2 : 1; // kameez: three-quarter sleeves
  }
  if (isLeg(b) || (y < pel - .06 && !isArm(b))) {
    if (style === 'man') return y > knee + .1 ? 7 : 3;
    if (style === 'kameez') return y > knee + .04 ? 2 : 3;
    if (style === 'suit') return y > pel - .05 ? 2 : 3;
    return 2; // the saree (these go under the skirt)
  }
  // the torso
  if (style === 'saree') {
    const yW = pel + .07, ub = pel + .27, front = z > -.02;
    // the pallu: a band across the front from the right hip to the left shoulder, then down the back from that shoulder
    const ux = x - (-.13 + (y - yW) / (sh - yW) * .3), pallu = front ? Math.abs(ux) < .075 && y > yW - .02 : x > .03 && y > yW + .08;
    if (pallu) return Math.abs(ux) > .06 && front ? 6 : 2;
    if (y > ub) return 5; if (y > yW + .015) return 1; return 2;
  }
  if (style === 'kameez') { const d = y - (sh - .25 + 4 * ax * ax); if ((z > 0 && Math.abs(d) < .04 && ax < .2) || (y > sh - .03 && ax > .06)) return 6; return 2; }
  if (style === 'suit') {
    if (y < waist - .02 && z > -.2) return y > pel - .05 ? 2 : 3;
    const yV = A.spine_03.y - .1; // the shirt's V and the tie
    if (z > .02 && y > yV && ax < (y - yV) * .3 + .01) return ax < .02 && y < A.neck_01.y - .02 ? 6 : 5;
    return 2;
  }
  return y >= waist ? 2 : 3;
}
// group vertices that share a position (UV seams), and the neighbours of each group
function groups(P, I) {
  const n = P.length / 3, key = new Map(), g = new Int32Array(n), gp = []; let G = 0;
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; let id = key.get(k); if (id === undefined) { id = G++; key.set(k, id); gp.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } g[i] = id; }
  const nb = Array.from({ length: G }, () => new Set()); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = g[I[t + e]], b = g[I[t + (e + 1) % 3]]; if (a !== b) { nb[a].add(b); nb[b].add(a); } }
  return { g, G, X: Float64Array.from(gp), NB: nb.map(s => [...s]) };
}
// smooth the clothed parts (Taubin λ|μ, so they keep their size) and puff them out by d[slot] along the normal
function cloth(P, N, I, S, part, iters, puff) {
  const { g, G, X, NB } = groups(P, I), mv = new Uint8Array(G).fill(1), d = new Float32Array(G);
  for (let i = 0; i < S.length; i++) { if (part[i] !== 0 || puff[S[i]] == null) mv[g[i]] = 0; else d[g[i]] = Math.max(d[g[i]], puff[S[i]]); }
  const free = new Uint8Array(G); for (let a = 0; a < G; a++) if (mv[a]) { free[a] = 1; for (const b of NB[a]) if (!mv[b]) { free[a] = 0; break; } }
  let Y = new Float64Array(X.length), cur = X;
  for (let it = 0; it < iters * 2; it++) {
    const f = it % 2 ? -.53 : .5; Y.set(cur);
    for (let a = 0; a < G; a++) { const L = NB[a]; if (!free[a] || !L.length) continue; let sx = 0, sy = 0, sz = 0; for (const b of L) { sx += cur[b * 3]; sy += cur[b * 3 + 1]; sz += cur[b * 3 + 2]; } const k = L.length;
      Y[a * 3] += f * (sx / k - cur[a * 3]); Y[a * 3 + 1] += f * (sy / k - cur[a * 3 + 1]); Y[a * 3 + 2] += f * (sz / k - cur[a * 3 + 2]); }
    const t = cur; cur = Y; Y = t;
  }
  const nrm = (Xs) => { const Nn = new Float64Array(G * 3); for (let t = 0; t < I.length; t += 3) { const a = g[I[t]], b = g[I[t + 1]], c = g[I[t + 2]]; if (a === b || b === c || a === c) continue;
    const ux = Xs[b * 3] - Xs[a * 3], uy = Xs[b * 3 + 1] - Xs[a * 3 + 1], uz = Xs[b * 3 + 2] - Xs[a * 3 + 2], vx = Xs[c * 3] - Xs[a * 3], vy = Xs[c * 3 + 1] - Xs[a * 3 + 1], vz = Xs[c * 3 + 2] - Xs[a * 3 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [a, b, c]) { Nn[q * 3] += nx; Nn[q * 3 + 1] += ny; Nn[q * 3 + 2] += nz; } }
    for (let a = 0; a < G; a++) { const l = Math.hypot(Nn[a * 3], Nn[a * 3 + 1], Nn[a * 3 + 2]) || 1; Nn[a * 3] /= l; Nn[a * 3 + 1] /= l; Nn[a * 3 + 2] /= l; } return Nn; };
  let Nn = nrm(cur); for (let a = 0; a < G; a++) if (free[a]) for (let c = 0; c < 3; c++) cur[a * 3 + c] += Nn[a * 3 + c] * d[a];
  Nn = nrm(cur);
  for (let i = 0; i < S.length; i++) { const a = g[i]; if (!mv[a] && !free[a]) { /* untouched: keep the model's own */ }
    for (let c = 0; c < 3; c++) P[i * 3 + c] = cur[a * 3 + c];
    if (mv[a]) for (let c = 0; c < 3; c++) N[i * 3 + c] = Nn[a * 3 + c]; }
}

// a tube of cloth round the hips and legs, from y top down to y bot: the saree's skirt (to the floor) or a kurta's or kameez's
// skirt (to the knee). Rings follow the body's outline at each height (never narrower going down: the cloth falls from the hips),
// skinned to the hips and, more towards the hem and the sides, the leg on its side. The legs inside it go, from cut down
// (the feet stay under the saree: they peep out as she walks)
function tube(M, sk, { top, bot, flare, slot, cut, legW = .6, pleats = 0 }) {
  const A = sk.at, R = Math.max(5, Math.round((top - bot) / .06)), K = 30, J = n => sk.names.indexOf(n), rings = [];
  let prev = null;
  for (let r = 0; r <= R; r++) {
    const y = top - (top - bot) * r / R, pts = [];
    for (let i = 0; i < M.P.length / 3; i++) { if (M.part[i] !== 0) continue; const px = M.P[i * 3], py = M.P[i * 3 + 1]; if (Math.abs(px) < .32 && Math.abs(py - Math.max(y, A.foot_l.y + .1)) < .03) pts.push([px, M.P[i * 3 + 2]]); }
    let z0 = 0; if (pts.length) { let lo = 1e9, hi = -1e9; for (const p of pts) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); } z0 = (lo + hi) / 2; }
    const rad = [];
    for (let k = 0; k < K; k++) { const a = k / K * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a); let m = .1; for (const p of pts) m = Math.max(m, p[0] * dx + (p[1] - z0) * dz); rad.push(m + .02 + (top - y) * flare); }
    let sm = rad; for (let it = 0; it < 3; it++) sm = sm.map((v, k) => (sm[(k + K - 1) % K] + 2 * v + sm[(k + 1) % K]) / 4);
    if (prev) for (let k = 0; k < K; k++) sm[k] = Math.max(sm[k], prev[k] - .003);
    prev = sm; rings.push({ y, z0, rad: sm });
  }
  const V = [], Nr = [], Jn = [], Wt = [], S = [], I = [], base = M.P.length / 3;
  for (let side = 0; side < 2; side++) { // outside, then the inside (seen from below)
    const off = V.length / 3;
    rings.forEach(({ y, z0, rad }, r) => { const t = r / R;
      for (let k = 0; k <= K; k++) { const a = k / K * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), front = Math.max(0, dz), pl = pleats && t > .35 ? pleats * Math.sin(a * 14) * front * (t - .35) / .65 : 0, rr = rad[k % K] + pl - side * .004;
        const x = dx * rr, z = z0 + dz * rr; V.push(x, y, z); Nr.push(dx * (side ? -1 : 1), 0, dz * (side ? -1 : 1));
        const f = Math.min(1, Math.abs(x) / .09), s = x > 0 ? 'l' : 'r', wl = f * legW * Math.min(1, t * 1.4) * (bot > .3 ? 1 : 1), wc = bot > .3 ? 0 : wl * t * .7, wt = wl - wc;
        Jn.push(J('pelvis'), J('thigh_' + s), J('calf_' + s), 0); Wt.push(1 - wl, wt, wc, 0); S.push(slot(t)); } });
    for (let r = 0; r < R; r++) for (let k = 0; k < K; k++) { const a = off + r * (K + 1) + k, b = a + 1, c = a + K + 1, d = c + 1; if (side) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c); }
  }
  const keep = []; for (let t = 0; t < M.I.length; t += 3) { let gone = true; for (let e = 0; e < 3; e++) { const v = M.I[t + e]; if (M.part[v] !== 0 || !M.leg[v] || M.P[v * 3 + 1] > top - .05 || M.P[v * 3 + 1] < cut) gone = false; } if (!gone) keep.push(M.I[t], M.I[t + 1], M.I[t + 2]); }
  const n = V.length / 3; for (let i = 0; i < n; i++) { M.U.push(...uvIn('white', .5, .5)); M.C.push(1, 1, 1); M.part.push(3); M.leg.push(0); }
  M.P.push(...V); M.N.push(...Nr); M.J.push(...Jn); M.W.push(...Wt); M.S.push(...S); M.I = [...keep, ...I.map(i => i + base)];
}
// less of a superhero: thinner arms and thighs, a narrower chest and back, a softer waist (men); narrower hips, a smaller bust (women)
function slim(M, sk, sex) {
  const A = sk.at, shX = A.upperarm_l.x, shY = A.upperarm_l.y, armZ = A.upperarm_l.z, wrX = A.hand_l.x, pel = A.pelvis.y, m = sex === 'm';
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), bump = (y, c, w) => Math.max(0, 1 - ((y - c) / w) ** 2);
  for (let i = 0; i < M.part.length; i++) { if (M.part[i] !== 0) continue;
    let x = M.P[i * 3], y = M.P[i * 3 + 1], z = M.P[i * 3 + 2]; const ax = Math.abs(x);
    // arms (along x in the T-pose): squeezed round their axis, fading in past the shoulder and out at the wrist
    const fa = cl((ax - shX + .02) / .07) * cl((wrX - ax) / .07) * (y > shY - .25 ? 1 : 0), ka = 1 - (m ? .2 : .08) * fa;
    if (fa > 0) { y = shY + (y - shY) * ka; z = armZ + (z - armZ) * ka; }
    // the torso
    const ft = cl((shX + .02 - ax) / .08) * cl((y - (pel - .1)) / .08);
    if (ft > 0) {
      if (m) { x *= 1 - ft * (.13 * bump(y, shY - .16, .22) - .05 * bump(y, pel + .13, .12)); if (z > .02) z = .02 + (z - .02) * (1 - ft * .3 * bump(y, shY - .12, .1)); if (z > 0) z += ft * .014 * bump(y, pel + .12, .1); }
      else { x *= 1 - ft * .06 * bump(y, pel - .02, .14); if (z > .02) z = .02 + (z - .02) * (1 - ft * .22 * bump(y, shY - .17, .1)); }
    }
    // the thighs, round each leg's axis
    const fl = cl((pel - .06 - y) / .12) * cl((y - A.calf_l.y) / .1), cx = Math.sign(x) * A.thigh_l.x, cz = A.thigh_l.z, kl = 1 - (m ? .07 : .08) * fl;
    if (fl > 0) { x = cx + (x - cx) * kl; z = cz + (z - cz) * kl; }
    M.P[i * 3] = x; M.P[i * 3 + 1] = y; M.P[i * 3 + 2] = z; }
}
const uvIn = (r, u, v) => { const [u0, v0, s] = REG[r]; return [u0 + Math.min(1, Math.max(0, u)) * s, v0 + Math.min(1, Math.max(0, v)) * s]; };

// one person: the body, brows, eyes and hair joined, slotted, clothed
function person(sex, style, hairs, src, sk) {
  const M = { P: [], N: [], U: [], J: [], W: [], C: [], S: [], I: [], part: [], leg: [] };
  const list = [...partsOf(src.body), ...hairs.flatMap(h => partsOf(src.hair[h]))];
  for (const p of list) {
    const reg = /Superhero/.test(p.mat) ? 'body' : /Eyes/.test(p.mat) ? 'eye' : /Hair_2/.test(p.mat) ? 'hair2' : 'hair1', kind = reg === 'body' ? 0 : reg === 'eye' ? 2 : 1;
    const map = p.jn.map(n => { const k = sk.names.indexOf(n); if (k < 0) throw new Error('bone ' + n); return k; }), base = M.P.length / 3, n = p.P.length / 3;
    for (let i = 0; i < n; i++) {
      const pos = [p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]], js = [0, 1, 2, 3].map(c => map[p.J[i * 4 + c]]), ws = [0, 1, 2, 3].map(c => p.W[i * 4 + c]);
      let b = 0; for (let c = 1; c < 4; c++) if (ws[c] > ws[b]) b = c; const bone = sk.names[js[b]];
      const sl = slotOf(style, sk, pos, bone, kind === 1 ? 4 : kind === 2 ? 0 : null);
      M.P.push(...pos); M.N.push(p.N[i * 3], p.N[i * 3 + 1], p.N[i * 3 + 2]); M.J.push(...js); M.W.push(...ws); M.S.push(sl); M.part.push(kind); M.leg.push(isLeg(bone) ? 1 : 0);
      if (sl === 0 && kind === 0) { M.U.push(...uvIn('white', .5, .5)); M.C.push(.045, .038, .034); } // shoes
      else { M.U.push(...uvIn(reg, p.U[i * 2], p.U[i * 2 + 1])); M.C.push(1, 1, 1); }
    }
    for (const i of p.I) M.I.push(base + i);
  }
  // the body less muscular, then the clothes smoothed and puffed out (metres) by slot
  slim(M, sk, sex);
  const P = Float32Array.from(M.P), N = Float32Array.from(M.N);
  cloth(P, N, M.I, M.S, M.part, 40, { 0: .006, 2: .013, 3: .022, 5: .009, 6: .012, 7: .022, 8: .005 });
  M.P = [...P]; M.N = [...N];
  const A = sk.at;
  if (style === 'saree') tube(M, sk, { top: A.pelvis.y + .07, bot: .025, flare: .05, slot: t => t > .92 ? 6 : 2, cut: A.foot_l.y + .07, pleats: .006 });
  if (style === 'kameez') tube(M, sk, { top: A.pelvis.y - .03, bot: A.calf_l.y + .02, flare: .12, slot: () => 2, cut: A.calf_l.y + .1, legW: .75 });
  if (style === 'kurta') tube(M, sk, { top: A.pelvis.y - .03, bot: A.calf_l.y + .06, flare: .1, slot: () => 2, cut: A.calf_l.y + .14, legW: .75 });
  return M;
}

// ── the atlas: body skin divided by its mean colour, hair by its mean brightness (both to mid grey), eyes as they are, a white patch
async function atlas(F, sex, M) {
  const raw = async (b, s) => { const { data, info } = await sharp(Buffer.from(b)).resize(s, s, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width }; };
  const bodyName = sex === 'm' ? 'T_Superhero_Male_Dark.png' : 'T_Superhero_Female_Dark_BaseColor.png', bs = AT * REG.body[2];
  const body = await raw(F[bodyName], bs), mean = [0, 0, 0]; let n = 0;
  for (let i = 0; i < M.S.length; i++) { if (M.S[i] !== 1 || M.part[i] !== 0) continue; const [u, v] = [M.U[i * 2] / REG.body[2], M.U[i * 2 + 1] / REG.body[2]], o = (Math.min(bs - 1, v * bs | 0) * bs + Math.min(bs - 1, u * bs | 0)) * 4; for (let c = 0; c < 3; c++) mean[c] += body.d[o + c]; n++; }
  for (let c = 0; c < 3; c++) mean[c] /= n;
  for (let o = 0; o < body.d.length; o += 4) for (let c = 0; c < 3; c++) body.d[o + c] = Math.min(255, body.d[o + c] / mean[c] * 128);
  const hair = async f => { const h = await raw(F[f], AT * .25); let s = 0, k = 0; for (let o = 0; o < h.d.length; o += 4) { const l = (h.d[o] + h.d[o + 1] + h.d[o + 2]) / 3; if (l > 8) { s += l; k++; } } const m = s / k; for (let o = 0; o < h.d.length; o += 4) { const l = Math.min(255, (h.d[o] + h.d[o + 1] + h.d[o + 2]) / 3 / m * 128); h.d[o] = h.d[o + 1] = h.d[o + 2] = l; } return h; };
  const h1 = await hair('T_Hair_1_BaseColor.png'), h2 = await hair('T_Hair_2_BaseColor.png'), eye = await raw(F['T_Eye_Brown.png'], AT * .125);
  const img = (x, w) => ({ input: Buffer.from(x.d.buffer, x.d.byteOffset, x.d.length), raw: { width: x.w, height: x.w, channels: 4 } });
  const png = await sharp({ create: { width: AT, height: AT, channels: 4, background: '#808080' } })
    .composite([{ ...img(body), left: 0, top: 0 }, { ...img(h1), left: AT * .75, top: 0 }, { ...img(h2), left: AT * .75, top: AT * .25 }, { ...img(eye), left: AT * .75, top: AT * .5 },
      { input: { create: { width: AT * .125, height: AT * .125, channels: 4, background: '#ffffff' } }, left: AT * .875, top: AT * .5 }])
    .removeAlpha().png().toBuffer();
  return { png, mean };
}

// ── clips: retargeted with three.js (world rotations relative to each library's own T-pose), parent first
const bonesBy = s => { const o = {}; s.traverse(b => { if (b.isBone || b.type === 'Object3D') o[b.name] = b; }); return o; };
const depth = b => { let d = 0; while (b.parent) { d++; b = b.parent; } return d; };
const poseAt = (s, clip, t) => { const mx = new THREE.AnimationMixer(s); mx.clipAction(clip).play(); mx.setTime(t); s.updateMatrixWorld(true); return mx; };
function skelScene(sk) { // the body's bones as three.js objects in their bind pose
  const g = new THREE.Group(), by = {};
  for (const n of sk.nodes) { const o = n.joint ? new THREE.Bone() : new THREE.Object3D(); o.name = n.name; o.position.fromArray(n.t); o.quaternion.fromArray(n.r); o.scale.fromArray(n.s); by[n.name] = o; (n.parent ? by[n.parent] : g).add(o); }
  g.userData.by = by; g.userData.reset = () => { for (const n of sk.nodes) { const o = by[n.name]; o.position.fromArray(n.t); o.quaternion.fromArray(n.r); o.scale.fromArray(n.s); } g.updateMatrixWorld(true); };
  return g;
}
function retarget(src, sclip, sT, map, tgt, tT, fps = 30) {
  const SB = bonesBy(src), TB = tgt.userData.by, pairs = Object.keys(SB).map(n => [SB[n], TB[map(n)]]).filter(p => p[1] && p[1].isBone && p[0].isBone);
  const sRest = new Map(), tRest = new Map(), q = new THREE.Quaternion(), qa = new THREE.Quaternion();
  const hipS = Object.keys(SB).find(n => map(n) === 'pelvis');
  let m = poseAt(src, sT, 0); for (const [s] of pairs) sRest.set(s, s.getWorldQuaternion(new THREE.Quaternion())); const sHip0 = SB[hipS].getWorldPosition(new THREE.Vector3()); m.stopAllAction();
  tgt.userData.reset(); m = poseAt(tgt, tT, 0); for (const [, t] of pairs) tRest.set(t, t.getWorldQuaternion(new THREE.Quaternion())); m.stopAllAction(); m.uncacheRoot(tgt);
  tgt.userData.reset(); const tHipW = TB.pelvis.getWorldPosition(new THREE.Vector3()), k = tHipW.y / sHip0.y;
  const n = Math.max(2, Math.round(sclip.duration * fps) + 1), times = new Float32Array(n), Q = new Map(pairs.map(([, t]) => [t, new Float32Array(n * 4)])), HP = new Float32Array(n * 3);
  const mx = new THREE.AnimationMixer(src); mx.clipAction(sclip).play();
  const order = pairs.map(p => p[1]).sort((a, b) => depth(a) - depth(b)), sOf = new Map(pairs.map(([s, t]) => [t, s])), W = new Map();
  for (let i = 0; i < n; i++) {
    const t = sclip.duration * i / (n - 1); times[i] = t; mx.setTime(t); src.updateMatrixWorld(true);
    for (const tb of order) { const sb = sOf.get(tb); sb.getWorldQuaternion(q); const w = q.clone().multiply(sRest.get(sb).clone().invert()).multiply(tRest.get(tb)); W.set(tb, w);
      const pw = W.has(tb.parent) ? W.get(tb.parent) : tb.parent.getWorldQuaternion(new THREE.Quaternion()); qa.copy(pw).invert().multiply(w); qa.toArray(Q.get(tb), i * 4); }
    const hp = SB[hipS].getWorldPosition(new THREE.Vector3()).sub(sHip0).multiplyScalar(k).add(tHipW); TB.pelvis.parent.worldToLocal(hp); hp.toArray(HP, i * 3);
  }
  mx.stopAllAction(); mx.uncacheRoot(src);
  // keep the quaternions on one side (no flips between frames)
  for (const a of Q.values()) for (let i = 1; i < n; i++) { let d = 0; for (let c = 0; c < 4; c++) d += a[i * 4 + c] * a[(i - 1) * 4 + c]; if (d < 0) for (let c = 0; c < 4; c++) a[i * 4 + c] *= -1; }
  return { duration: sclip.duration, times, tracks: [...[...Q].map(([b, a]) => ({ bone: b.name, path: 'rotation', values: a })), { bone: 'pelvis', path: 'translation', values: HP }] };
}
// the kick (neither library has one): from the idle's first frame, the right thigh swings forward and up, the knee chambers then
// snaps straight, the body leans back; all turns about the figure's own side-to-side axis
function kick(idle, tgt) {
  const TB = tgt.userData.by, ss = x => x * x * (3 - 2 * x), K = [[0, 0, 0, 0], [.2, -1.05, 1.75, -.08], [.34, -1.5, .12, -.26], [.47, -1.5, .12, -.26], [.64, -1.0, 1.4, -.12], [.9, 0, 0, 0]];
  const at = t => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], f = ss(Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])))); return [1, 2, 3].map(c => a[c] + (b[c] - a[c]) * f); };
  const n = 28, dur = .9, times = new Float32Array(n), out = new Map(), X = new THREE.Vector3(1, 0, 0), pw = new THREE.Quaternion(), r = new THREE.Quaternion();
  const base = new Map(idle.tracks.filter(t => t.path === 'rotation').map(t => [t.bone, t.values.slice(0, 4)])), hp = idle.tracks.find(t => t.path === 'translation').values.slice(0, 3);
  for (const b of base.keys()) out.set(b, new Float32Array(n * 4)); const HP = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = dur * i / (n - 1), [th, ca, sp] = at(t); times[i] = t; tgt.userData.reset();
    for (const [b, v] of base) TB[b].quaternion.fromArray(v); TB.pelvis.position.fromArray(hp); tgt.updateMatrixWorld(true);
    for (const [b, ang] of [['spine_01', sp], ['thigh_r', th], ['calf_r', ca]]) { const o = TB[b]; o.parent.getWorldQuaternion(pw); r.setFromAxisAngle(X, ang); o.quaternion.premultiply(pw.clone().invert().multiply(r).multiply(pw)); o.updateMatrixWorld(true); }
    for (const b of base.keys()) TB[b].quaternion.toArray(out.get(b), i * 4); HP.set(hp, i * 3);
  }
  return { duration: dur, times, tracks: [...[...out].map(([bone, values]) => ({ bone, path: 'rotation', values })), { bone: 'pelvis', path: 'translation', values: HP }] };
}

// ── writing a model
function writeDoc(M, sk, name, clips, { lo = false, extras = {} } = {}) {
  const doc = new Document(), buf = doc.createBuffer(), sc = doc.createScene(), acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), nodes = new Map();
  for (const nd of sk.nodes) { const n = doc.createNode(RN(nd.name)).setTranslation(nd.t).setRotation(nd.r).setScale(nd.s); nodes.set(nd.name, n); if (nd.parent) nodes.get(nd.parent).addChild(n); else sc.addChild(n); }
  const skin = doc.createSkin(name).setInverseBindMatrices(acc('MAT4', sk.ibm)).setSkeleton(nodes.get('root')); for (const j of sk.names) skin.addJoint(nodes.get(j));
  const pr = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', Float32Array.from(M.P))).setAttribute('JOINTS_0', acc('VEC4', Uint16Array.from(M.J)))
    .setAttribute('WEIGHTS_0', acc('VEC4', Float32Array.from(M.W))).setAttribute('COLOR_0', acc('VEC3', Float32Array.from(M.C))).setAttribute('_SLOT', acc('SCALAR', Float32Array.from(M.S))).setAttribute('_KIND', acc('SCALAR', Float32Array.from(M.part)))
    .setIndices(acc('SCALAR', Uint32Array.from(M.I)));
  if (!lo) pr.setAttribute('NORMAL', acc('VEC3', Float32Array.from(M.N))).setAttribute('TEXCOORD_0', acc('VEC2', Float32Array.from(M.U)));
  pr.setMaterial(doc.createMaterial(name).setRoughnessFactor(.8).setExtras(extras));
  const arm = sk.nodes.find(n => !n.parent); nodes.get(arm.name).addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(pr)).setSkin(skin));
  for (const [cn, c] of clips || []) {
    const an = doc.createAnimation(cn);
    for (const t of c.tracks) { const node = nodes.get(t.bone); if (!node) continue; const s = doc.createAnimationSampler().setInput(acc('SCALAR', c.times)).setOutput(acc(t.path === 'rotation' ? 'VEC4' : 'VEC3', t.values)).setInterpolation('LINEAR');
      an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(t.path).setSampler(s)); }
  }
  return doc;
}

export async function people2({ get, put, credit, ktx2, CACHE }) {
  await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const ubcZip = path.join(CACHE, 'people2', 'ubc_standard.zip');
  if (!fs.existsSync(ubcZip)) throw new Error(`Universal Base Characters is on itch.io only: open ${UBC}, choose "No thanks, just take me to the downloads", download "Universal Base Characters[Standard].zip" and save it as ${ubcZip}`);
  const ual1 = unzip(await get(UAL1, 'people2/ual1_standard.zip'), /Godot\/.*\.glb$/), ual2 = unzip(await get(UAL2, 'people2/ual2_standard.zip'), /Unreal-Godot\/UAL2_Standard\.glb$/);
  const F = unzip(ubcZip, /Godot - UE\/|Rigged to Head Bone\/glTF/);
  // the libraries into three.js (textures dropped first: node has no image decoder)
  const three = async b => { const d = await io.readBinary(b); for (const t of d.getRoot().listTextures()) t.dispose(); const g = Buffer.from(await io.writeBinary(d)); return new Promise((ok, no) => new GLTFLoader().parse(g.buffer.slice(g.byteOffset, g.byteOffset + g.length), '', ok, no)); };
  const L1 = await three(ual1['AnimationLibrary_Godot_Standard.glb']), L2 = await three(ual2['UAL2_Standard.glb']);
  const clip = (L, n) => { const c = L.animations.find(a => a.name === n); if (!c) throw new Error('no clip ' + n); return c; };
  const src = {}, sks = {};
  for (const sex of ['m', 'f']) {
    const body = await readG(io, F, sex === 'm' ? 'Superhero_Male_FullBody' : 'Superhero_Female_FullBody'), hair = {};
    for (const h of ['Hair_SimpleParted', 'Hair_Buzzed', 'Hair_Beard', 'Hair_Buns', 'Hair_Long']) hair[h] = await readG(io, F, h);
    // the body's own brows (on the body file) stay; its eyes too
    src[sex] = { body, hair }; sks[sex] = skeletonOf(body);
  }
  const texs = {};
  for (const [name, sex, style, hairs, aim, clipList] of PEOPLE) {
    const sk = sks[sex], M = person(sex, style, hairs, src[sex], sk);
    if (!texs[sex]) { const { png, mean } = await atlas(F, sex, M); texs[sex] = png; console.log(`  ${sex} atlas: mean skin ${mean.map(v => v.toFixed(0))}`);
      for (const r of [1024, 512]) { const f = `people/skin_${sex}_${r}.ktx2`; await put(f, await ktx2(png, 'col', r)); credit(f, UBC, `skin, hair and eye textures of Quaternius' Universal Base Characters (${sex === 'm' ? 'male' : 'female'}), packed into one atlas and divided by the mean skin colour; ${r}px`); } }
    let clips = null;
    if (clipList) {
      const tgt = skelScene(sk); clips = [];
      for (const [cn, lib, sn] of clipList) { const L = lib === 1 ? L1 : L2; clips.push([cn, retarget(L.scene, clip(L, sn), clip(L, 'A_TPose'), lib === 1 ? MAP1 : MAP2, tgt, clip(L2, 'A_TPose'))]); }
      if (sex === 'm') clips.push(['kick_right', kick(clips.find(c => c[0] === 'idle')[1], tgt)]);
    }
    // where the body's landmarks are in the bind pose (the game draws hems, collars and borders from them, per pixel)
    const A = sk.at, lm = { pel: A.pelvis.y, waist: A.pelvis.y + .08, knee: A.calf_l.y, ankle: A.foot_l.y, shX: A.upperarm_l.x, shY: A.upperarm_l.y, elX: A.lowerarm_l.x, wrX: A.hand_l.x, neck: A.neck_01.y, sp3: A.spine_03.y };
    const t0 = M.I.length / 3, doc = writeDoc(M, sk, name, clips, { extras: { lm, style: { man: 0, kurta: 0, suit: 1, saree: 2, kameez: 3 }[style] } });
    if (aim && aim < t0) await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: aim / t0, error: .004, lockBorder: false }));
    const ib0 = new THREE.Matrix4().fromArray(doc.getRoot().listSkins()[0].getInverseBindMatrices().getElement(0, []));
    await doc.transform(resample({ tolerance: 1e-4 }), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    // meshopt stores positions quantised and folds the way back to metres into the inverse bind matrices: keep it for the game
    const ib1 = new THREE.Matrix4().fromArray(doc.getRoot().listSkins()[0].getInverseBindMatrices().getElement(0, [])), mt = doc.getRoot().listMaterials()[0];
    mt.setExtras({ ...mt.getExtras(), q: ib0.invert().multiply(ib1).toArray().map(v => +v.toFixed(7)) });
    const t1 = doc.getRoot().listMeshes()[0].listPrimitives()[0].getIndices().getCount() / 3;
    await put(`people/${name}.glb`, Buffer.from(await io.writeBinary(doc)));
    credit(`people/${name}.glb`, UBC, `Quaternius' Universal Base Characters (${sex === 'm' ? 'Superhero Male' : 'Superhero Female'}, hair ${hairs.join(' + ')}), clothes made from the body (${style}), ${t1} triangles${clips ? `; clips from the Universal Animation Libraries 1 and 2 (CC0, ${UAL1}, ${UAL2}) retargeted: ${clips.map(c => c[0]).join(', ')}` : ''}`);
    console.log(`  ${name}: ${t0} → ${t1} triangles${clips ? ', clips ' + clips.map(c => c[0]).join(' ') : ''}`);
    if (name === 'hero') continue;
    // the standing crowd's copy: no normals or uvs, the atlas sampled into the vertex colours instead (as ratios, like the atlas)
    const at = await sharp(texs[sex]).raw().toBuffer({ resolveWithObject: true }), lin = v => Math.pow(v / 128, 2.2), C2 = [];
    for (let i = 0; i < M.S.length; i++) { const s = M.S[i], u = M.U[i * 2], v = M.U[i * 2 + 1], o = (Math.min(AT - 1, v * AT | 0) * AT + Math.min(AT - 1, u * AT | 0)) * 3;
      if (s === 1 || s === 4 || s === 8) C2.push(lin(at.data[o]), lin(at.data[o + 1]), lin(at.data[o + 2]));
      else if (s === 0) C2.push(...[0, 1, 2].map(c => Math.pow(at.data[o + c] / 255, 2.2) * M.C[i * 3 + c])); else C2.push(1, 1, 1); }
    const lo = writeDoc({ ...M, C: C2 }, sk, name + '_lo', null, { lo: true });
    await lo.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: LO / t0, error: .02, lockBorder: false }), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const t2 = lo.getRoot().listMeshes()[0].listPrimitives()[0].getIndices().getCount() / 3;
    await put(`people/${name}_lo.glb`, Buffer.from(await io.writeBinary(lo)));
    credit(`people/${name}_lo.glb`, UBC, `${name}.glb simplified to ${t2} triangles for the standing crowd, the textures sampled into vertex colours`);
    console.log(`  ${name}_lo: ${t2} triangles`);
  }
}
