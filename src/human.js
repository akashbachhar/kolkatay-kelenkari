import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Procedural people: the protagonist, pedestrians, hawkers. Figures face +z.
const PI = Math.PI;
export const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), cloths = new Map();
let LOW = false, ULTRA = false; // LOW: pedestrians. ULTRA: the still crowd and vehicle riders, hundreds of them, so only a few hundred triangles each
const cyl = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, ULTRA ? 5 : LOW ? Math.min(s, 7) : s), sph = (r, w = 12, h = 9) => new THREE.SphereGeometry(r, ULTRA ? 6 : LOW ? Math.min(w, 8) : w, ULTRA ? 4 : LOW ? Math.min(h, 6) : h), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const P = (g, c, x = 0, y = 0, z = 0, rx = 0, rz = 0) => {
  if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); if (g.index) g = g.toNonIndexed();
  const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c);
  for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
const C = g => { g.cloth = true; return g; };

export function checkTex() { // white shirt with fine blue checks
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(50,80,150,.5)'; g.fillRect(i * 16 + 6, 0, 3, 64); g.fillRect(0, i * 16 + 6, 64, 3); g.fillStyle = 'rgba(30,40,90,.35)'; g.fillRect(i * 16 + 13, 0, 1, 64); g.fillRect(0, i * 16 + 13, 64, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 7); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const lathe = (pts, seg, zs = 1) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), ULTRA ? 6 : LOW ? Math.min(seg, 8) : seg).scale(1, 1, zs);
const cap = (r, len, s = 10) => new THREE.CapsuleGeometry(r, len, ULTRA ? 1 : LOW ? 2 : 4, ULTRA ? 5 : LOW ? Math.min(s, 6) : s); // a rounded limb, centred, along y
const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

// A person, built to human proportions (about 1.72 m at s = 1): shaped torso, rounded limbs with elbows and knees, a face, hair, hands, shoes.
// Kolkata dress beyond shirt-and-trousers and the saree: kurta, salwar kameez with dupatta, a jhola bag, glasses
export function makeFigure(o = {}) {
  const { skin = '#9a6846', hair = '#17110d', top = '#e9e4d8', bottom = '#26262b', shoe = '#2a1d14', border = '#d4af37', blouse = '#7a1f2a', map = null, s = 1, salwar = false, kurta = false, bag = null, specs = false } = o;
  const fem = !!o.woman, woman = fem && !salwar, full = o.full || kurta; // woman: in a saree
  LOW = !o.hi; ULTRA = !!o.ultra; // the protagonist gets the finest mesh
  // joints: the pelvis carries the legs and the torso; the torso carries the head and arms; feet hinge at the ankles
  const g = new THREE.Group(), pelvis = new THREE.Group(), body = new THREE.Group(); pelvis.position.y = .9; g.add(pelvis); pelvis.add(body); g.scale.setScalar(s);
  const part = (list, parent, x = 0, y = 0, z = 0) => {
    const grp = new THREE.Group(); grp.position.set(x, y, z); parent.add(grp);
    if (ULTRA) list = list.filter(e => { e.computeBoundingBox(); const b = e.boundingBox; return Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) > .075; }); // no buttons, eyes or thumbs at that size
    const cl = map ? list.filter(e => e.cloth) : [], rest = map ? list.filter(e => !e.cloth) : list;
    const put = (l, m) => { if (!l.length) return; const me = new THREE.Mesh(mergeGeometries(l), m); me.castShadow = true; grp.add(me); };
    put(rest, MAT);
    if (cl.length) { if (!cloths.has(map)) cloths.set(map, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .8 })); put(cl, cloths.get(map)); }
    return grp;
  };
  const lip = shade(skin, .72), dk = '#0c0806', wh = '#f2efe8';
  // head: skull, jaw, nose, ears, eyes with whites, brows, mouth, hair
  const head = [P(cyl(.047, .052, .11, 10), skin, 0, .575, -.004), P(sph(.104, 16, 12).scale(.96, 1.16, 1.06), skin, 0, .722, 0), P(sph(.08, 12, 8).scale(.98, .9, .98), skin, 0, .664, .022),
    P(sph(.017, 8, 6).scale(.95, 1.5, 1.25), skin, 0, .703, .108), P(sph(.013, 6, 5), dk, -.039, .737, .1), P(sph(.013, 6, 5), dk, .039, .737, .1),
    P(box(.046, .008, .012), lip, 0, .664, .099),
    P(new THREE.SphereGeometry(.112, ULTRA ? 6 : LOW ? 8 : 16, ULTRA ? 3 : LOW ? 5 : 9, 0, PI * 2, 0, 1.75).scale(1, 1.12, 1.1), hair, 0, .74, -.014, -.3),
    ...(LOW ? [] : [P(sph(.019, 8, 6), wh, -.039, .737, .09), P(sph(.019, 8, 6), wh, .039, .737, .09), P(box(.04, .008, .012), hair, -.04, .763, .098, 0, .1), P(box(.04, .008, .012), hair, .04, .763, .098, 0, -.1),
      P(sph(.024, 8, 6).scale(.45, 1, .75), skin, -.101, .722, .002), P(sph(.024, 8, 6).scale(.45, 1, .75), skin, .101, .722, .002)]),
    ...(o.mous || (!woman && !o.hi && skin.charCodeAt(2) % 3 === 0) ? [P(box(.05, .012, .012), hair, 0, .682, .104)] : []),
    ...(o.cap ? [P(cyl(.118, .122, .07, 12), o.cap, 0, .83, -.005), P(box(.17, .016, .1), '#111111', 0, .8, .12), P(cyl(.118, .118, .02, 12), '#b3261e', 0, .79, -.005)] : []),
    ...(specs ? [P(box(.05, .032, .008), '#1a1410', -.04, .738, .112), P(box(.05, .032, .008), '#1a1410', .04, .738, .112), P(box(.03, .007, .007), '#1a1410', 0, .745, .113)] : []),
    ...(fem ? [P(sph(.062, 8, 6), hair, 0, .7, -.125), P(sph(.1, 10, 6).scale(1, 1.3, .5), hair, 0, .66, -.06), P(sph(.009, 5, 4), '#b3261e', 0, .765, .104)] : [])]; // bun, hair down the back, bindi
  const NECK = .56; head.forEach(e => e.translate(0, -NECK, 0)); const headJ = part(head, body, 0, NECK, 0); // the head turns at the neck
  // a cloth jhola on a strap across the chest, hanging at the hip
  const jhola = bag ? [P(box(.032, .78, .012), shade(bag, .8), -.02, .24, .128, 0, .62), P(box(.032, .5, .012), shade(bag, .8), .07, .3, -.128, 0, -.5), P(box(.27, .29, .07), bag, .215, -.06, .02, 0, .06), P(box(.27, .05, .074), shade(bag, .75), .215, .07, .02, 0, .06)] : [];
  let sh = .215, armTop = top;
  if (woman) { // saree: blouse, bare midriff, pleated skirt with a border, the pallu over the left shoulder and down the back
    sh = .185; armTop = blouse;
    part([...jhola,
      P(lathe([[.118, .2], [.14, .3], [.158, .42], [.15, .5], [.07, .545]], 14, .68), blouse), P(lathe([[.128, .02], [.12, .12], [.118, .2]], 12, .68), skin),
      P(lathe([[.3, -.87], [.305, -.84], [.27, -.6], [.215, -.3], [.165, -.05], [.14, .04]], 16, .8), top), P(lathe([[.303, -.875], [.309, -.8]], 16, .8), border),
      ...[-.1, -.05, 0, .05, .1].map(x => P(box(.012, .78, .012), shade(top, .8), x, -.45, .2 + Math.abs(x) * -.25)),
      P(box(.13, .62, .03), top, .0, .3, .1, 0, .5), P(box(.012, .62, .032), border, -.062, .3, .1, 0, .5), P(box(.2, .82, .028), top, -.1, .1, -.125), P(box(.2, .05, .03), border, -.1, -.3, -.125)], body);
  } else {
    if (fem) sh = .185;
    const tor = fem ? [[.15, 0], [.136, .1], [.142, .2], [.16, .32], [.166, .43], [.148, .5], [.07, .545]] : [[.172, -.06], [.168, .06], [.156, .16], [.175, .32], [.19, .43], [.165, .5], [.075, .545]], sx = tor[5][0];
    const tunic = salwar || kurta, hem = salwar ? -.52 : -.44; // kameez or kurta: the shirt carries on down to the knee
    part([...jhola,
      C(P(lathe(tor, 16, .64), top)), // shirt: hem, waist, chest, shoulders
      ...(tunic ? [C(P(lathe([[.226, hem], [.215, hem + .02], [.196, -.25], [.178, -.08], tor[0]], 16, .8), top)), P(lathe([[.227, hem], [.229, hem + .045]], 16, .8), shade(top, salwar ? .7 : .9))] : []),
      C(P(sph(.06, 10, 6).scale(1.1, .75, 1), top, -sx, .462, 0)), C(P(sph(.06, 10, 6).scale(1.1, .75, 1), top, sx, .462, 0)),
      ...(salwar ? [P(box(.36, .075, .02), o.dupatta, 0, .41, .1, .25), P(box(.1, .72, .02), o.dupatta, -.1, .18, -.112, -.08), P(box(.1, .62, .02), o.dupatta, .1, .2, -.112, -.08)] // dupatta over both shoulders
        : [P(cyl(.062, .068, .035, 10), shade(top, .93), 0, .55, .004), P(box(.022, kurta ? .22 : .5, .012), shade(top, .9), 0, kurta ? .41 : .25, .116)]), // collar, placket
      ...(LOW || tunic ? [] : [0, 1, 2, 3].map(i => P(sph(.008, 5, 4), '#d8d4c8', 0, .1 + i * .11, .124)).concat([P(box(.07, .075, .008), shade(top, .92), .085, .35, .112)])),
      P(lathe([[.05, -.2], [.162, -.17], [.168, -.02], [.16, .0]], 12, .64), bottom),
      ...(o.cap ? [P(cyl(.18, .18, .045, 14).scale(1, 1, .66), '#141414', 0, .02, 0), P(box(.045, .04, .012), '#c9a23a', 0, .02, .121)] : [])], body);
  }
  const arm = sx => { // upper arm from the shoulder; the forearm hangs from the elbow
    const slv = woman ? .13 : salwar ? .22 : full ? .28 : .15;
    const up = part([C(P(cap(.05, slv, 10), armTop, 0, -slv / 2 - .01, 0)), ...(slv < .27 ? [P(cap(.042, .27 - slv, 10), skin, 0, -slv - (.27 - slv) / 2, 0)] : []), ...(slv < .27 && !woman ? [C(P(cyl(.056, .056, .012, 10), shade(armTop, .9), 0, -slv - .02, 0))] : [])], body, sx * sh, .485, 0);
    const fore = part([(full ? C : (e => e))(P(cap(.037, .21, 10), full ? armTop : skin, 0, -.125, 0)), ...(full ? [C(P(cyl(.043, .043, .03, 10), shade(armTop, .9), 0, -.245, 0))] : []),
      ...(woman ? [P(cyl(.044, .044, .012, 10), '#d4af37', 0, -.22, 0), P(cyl(.044, .044, .012, 10), '#b3261e', 0, -.2, 0)] : []),
      P(sph(.04, 8, 6).scale(.62, 1.25, 1), skin, 0, -.3, 0), P(sph(.016, 6, 5).scale(1, 1.6, 1), skin, 0, -.29, .04)], up, 0, -.29, 0);
    fore.rotation.x = -.16; return [up, fore];
  };
  const [armL, foreL] = arm(-1), [armR, foreR] = arm(1); armL.rotation.z = -.07; armR.rotation.z = .07;
  const ANK = .41, foot = () => [P(sph(.05, 8, 6).scale(.95, .62, 1.9), shoe, 0, ANK - .435, .06), P(box(.09, .022, .245), shade(shoe, .6), 0, ANK - .468, .05)]; // around the ankle
  let legL, legR, shinL, shinR, footL, footR;
  if (woman) { const ft = () => [P(sph(.045, 8, 6).scale(.9, .55, 1.9), skin, 0, .0, .06), P(box(.085, .014, .23), shoe, 0, -.024, .05)]; legL = part(ft(), g, -.08, .03, .04); legR = part(ft(), g, .08, .03, .04); }
  else {
    const [r0, r1, r2] = salwar ? [.095, .085, .046] : [.084, .064, .05]; // salwar: loose, gathered at the ankle
    const leg = sx => { const t = part([P(cyl(r0, r1, .46, 10), bottom, 0, -.23, 0), P(sph(.085, 10, 6), bottom, 0, -.02, 0), P(sph(r1 - .001, 8, 6), bottom, 0, -.45, 0)], pelvis, sx * .088, 0, 0),
      k = part([P(cyl(r1 - .002, r2, .41, 10), bottom, 0, -.205, 0), P(cyl(r2 + .003, r2 + .003, .02, 10), shade(bottom, .85), 0, -.41, 0)], t, 0, -.45, 0),
      f = part(foot(), k, 0, -ANK, 0); return [t, k, f]; };
    [legL, shinL, footL] = leg(-1); [legR, shinR, footR] = leg(1);
  }
  const r = { g, pelvis, body, head: headJ, armL, armR, foreL, foreR, legL, legR, shinL, shinR, footL, footR, saree: woman, ph: Math.random() * 6, t: Math.random() * 20 };
  return ULTRA ? r : skinRig(r);
}

// Turn the jointed figure into one skinned mesh: every part rides its own bone, so a person is a single draw call
const _inv = new THREE.Matrix4(), _rel = new THREE.Matrix4();
function skinRig(r) {
  const { g } = r, bones = [], map = new Map(), byMat = new Map(), roots = [];
  g.updateMatrixWorld(true); _inv.copy(g.matrixWorld).invert();
  const walk = (node, parent) => {
    for (const ch of [...node.children]) {
      if (ch.isMesh) {
        const geo = ch.geometry.clone().applyMatrix4(_rel.multiplyMatrices(_inv, ch.matrixWorld)), n = geo.attributes.position.count, bi = bones.indexOf(parent);
        const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
        geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
        if (!byMat.has(ch.material)) byMat.set(ch.material, []); byMat.get(ch.material).push(geo); ch.geometry.dispose(); continue;
      }
      const b = new THREE.Bone(); b.position.copy(ch.position); b.quaternion.copy(ch.quaternion); b.scale.copy(ch.scale);
      bones.push(b); map.set(ch, b); if (parent) parent.add(b); else roots.push(b); walk(ch, b);
    }
  };
  walk(g, null); g.clear();
  const mats = [...byMat.keys()], parts = mats.map(m => mergeGeometries(byMat.get(m)));
  const mesh = new THREE.SkinnedMesh(parts.length > 1 ? mergeGeometries(parts, true) : parts[0], parts.length > 1 ? mats : mats[0]);
  mesh.castShadow = true; for (const b of roots) mesh.add(b); g.add(mesh);
  mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.computeBoundingSphere(); mesh.boundingSphere.radius *= 1.3;
  for (const k of ['pelvis', 'body', 'head', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR']) if (r[k]) r[k] = map.get(r[k]);
  r.mesh = mesh; return r;
}

// Gait from the hips out. ph: one stride per 2π; the left leg is forward when sin(ph) > 0 and planted while cos(ph) < 0.
// Walking: the pelvis rises over the planted leg, shifts and drops towards it and turns with the striding leg; the shoulders
// turn the other way; the head stays level and facing ahead. Feet strike heel first, roll flat, push off from the toes.
// Standing: breathing, a slow shift of weight from foot to foot, and now and then a look around.
const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
export function animate(r, speed, dt) {
  if (r.anim) return r.anim(speed, dt); // a person from a model (chars.js) plays its own clips
  const run = Math.min(1, Math.max(0, (speed - 2.2) / 6)), on = Math.min(1, speed / 1.1), still = 1 - on;
  r.ph += dt * speed * (4.4 - 1.9 * run); r.t += dt;
  const s = Math.sin(r.ph), c = Math.cos(r.ph), t = r.t, br = Math.sin(t * 1.7), wt = Math.sin(t * .37 + r.ph * .1);
  if (dt > 0 && (r.lkT = (r.lkT ?? 2) - dt) < 0) { r.lkT = 2 + Math.random() * 5; r.lk = Math.random() < .5 ? 0 : (Math.random() - .5) * 1.3; } // where an idle person glances next
  r.lkA = (r.lkA || 0) + ((r.lk || 0) * still - (r.lkA || 0)) * Math.min(1, dt * 2.5);
  const P = r.pelvis, B = r.body, H = r.head;
  P.position.y = .9 + (Math.abs(c) - .64) * (.04 + .035 * run) * on - run * .05 + br * .002 * still;
  P.position.x = c * .024 * on * (1 - .6 * run) + wt * .014 * still;
  P.rotation.y = s * (.1 + .06 * run) * on; P.rotation.z = c * .04 * on * (1 - .5 * run) + wt * .025 * still;
  B.rotation.y = -s * (.17 + .12 * run) * on; B.rotation.z = -P.rotation.z * .85; B.rotation.x = .03 + run * .17 + br * .012 * still;
  if (H) { H.rotation.y = -(P.rotation.y + B.rotation.y) * .85 + r.lkA; H.rotation.x = -B.rotation.x * .55 + .03 * still; H.rotation.z = -(P.rotation.z + B.rotation.z) * .8; }
  const Cc = (.3 + .75 * run) * on + .02 * still;
  r.armL.rotation.x = s * Cc - run * .25 + br * .015 * still; r.armR.rotation.x = -s * Cc - run * .25 - br * .015 * still;
  if (r.foreL) { const e = -.18 - on * (.1 + 1.15 * run); r.foreL.rotation.x = e - Math.max(0, -s) * (.28 + .3 * run) * on; r.foreR.rotation.x = e - Math.max(0, s) * (.28 + .3 * run) * on; } // elbows bend as the arm swings forward
  if (r.saree) { // feet under the saree: step, lifting each foot as it swings through
    r.legL.position.z = .04 + s * .15 * on; r.legR.position.z = .04 - s * .15 * on; r.legL.position.y = .03 + Math.max(0, c) * .045 * on; r.legR.position.y = .03 + Math.max(0, -c) * .045 * on;
    r.legL.rotation.x = (-.25 * Math.max(0, s) ** 2 + .35 * Math.max(0, -s) ** 2) * on; r.legR.rotation.x = (-.25 * Math.max(0, -s) ** 2 + .35 * Math.max(0, s) ** 2) * on; return;
  }
  const A = (.38 + .52 * run) * on, K = (1.05 + .65 * run) * on;
  const leg = (T, Kn, F, s, c, side) => {
    const plant = sm(.5 - c * 1.6); // 1 while the foot is on the ground
    T.rotation.x = -s * A - run * .12 * on + side * wt * .03 * still;
    Kn.rotation.x = Math.max(0, c) ** 1.4 * K + (.06 + .14 * Math.max(0, s) * Math.max(0, -c)) * on + .03 + (side * wt > 0 ? .06 * still : 0); // swing flexion; a soft knee on landing; the resting leg relaxed
    if (!F) return;
    const flat = -(T.rotation.x + Kn.rotation.x);
    F.rotation.x = plant * (flat + (-.24 * Math.max(0, s) ** 3 + .6 * Math.max(0, -s) ** 2) * on) + (1 - plant) * (flat * .35 + (.35 * Math.max(0, -s) - .12 * Math.max(0, s)) * on);
  };
  leg(r.legL, r.shinL, r.footL, s, c, 1); leg(r.legR, r.shinR, r.footR, -s, -c, -1);
}

// one merged geometry of a standing or sitting person (for hawkers and shop customers)
export function bake(o, pose, ph = 0) {
  const r = makeFigure({ ultra: true, ...o });
  r.armL.rotation.x = -.45; r.armR.rotation.x = -.3;
  if (pose === 'tea' || pose === 'teasit') { // a clay cup of cha raised in the right hand
    r.armL.rotation.x = -2.2; r.armL.rotation.z = .45; r.body.rotation.x = -.04;
    const cup = new THREE.Mesh(P(cyl(.042, .03, .08, 8), '#a8623c', 0, -.6, .07), MAT); r.armL.add(cup);
    if (pose === 'teasit' && !r.saree) { r.legL.rotation.x = r.legR.rotation.x = -1.45; r.shinL.rotation.x = r.shinR.rotation.x = 1.4; r.g.position.y = -.42; }
  }
  if (pose === 'popcorn') { r.armL.rotation.x = -1.1; r.armL.rotation.z = .3; const t = new THREE.Mesh(P(cyl(.06, .045, .13, 8), '#c8202a', 0, -.58, .06), MAT); r.armL.add(t); } // a tub of popcorn held out in front
  if (!r.saree) {
    if (pose === 'pull') { r.ph = ph; animate(r, 2.6, 0); r.armL.rotation.x = r.armR.rotation.x = .12; r.body.rotation.x = .2; }
    if (pose === 'bat') { r.armL.rotation.x = r.armR.rotation.x = -.75; r.armL.rotation.z = .3; r.armR.rotation.z = -.3; r.body.rotation.x = .25; r.legL.rotation.x = -.2; r.legR.rotation.x = .2; }
    if (pose === 'bowl') { r.armR.rotation.x = -2.9; r.armL.rotation.x = -.9; r.legL.rotation.x = -.6; r.legR.rotation.x = .5; r.shinR.rotation.x = .7; r.body.rotation.x = .15; }
  }
  if (pose === 'ride') { r.legL.rotation.x = r.legR.rotation.x = -1.2; r.shinL.rotation.x = r.shinR.rotation.x = 1.35; r.armL.rotation.x = r.armR.rotation.x = -1.2; r.armL.rotation.z = -.12; r.armR.rotation.z = .12; r.body.rotation.x = .16; r.g.position.y = -.3; } // astride a motorbike, hands on the bars
  if (pose === 'sit' && !r.saree) { r.legL.rotation.x = r.legR.rotation.x = -1.45; r.shinL.rotation.x = r.shinR.rotation.x = 1.4; r.g.position.y = -.42; }
  r.g.updateMatrixWorld(true); const list = [];
  r.g.traverse(m => { if (m.isMesh) { const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); list.push(g); } });
  return mergeGeometries(list);
}

const SK = ['#8d5a3b', '#a36f48', '#7a4a2e', '#b98358', '#6e4329', '#9a6846'], SHIRT = ['#e9e4d8', '#b9c7d6', '#b8432e', '#3f6e8c', '#d6b24a', '#5d7a4a', '#f0f0f0', '#7b4b8a', '#c9c2b0', '#2f4a6b'],
  PANT = ['#2b2b30', '#3d3a33', '#283044', '#5a5148', '#e8e4da', '#4a3b2c'], SAREE = [['#c0392b', '#d4af37'], ['#e0a526', '#8e2f2f'], ['#1f7a5c', '#d4af37'], ['#8e2f6b', '#e6c35a'], ['#2a4d9b', '#d9d9d9'], ['#efe9dc', '#b3261e'], ['#efe9dc', '#b3261e'], ['#d35400', '#3a5a2a'], ['#3b8a8a', '#e6c35a']];
export function look(rnd = Math.random, woman = rnd() < .42) {
  const p = a => a[(rnd() * a.length) | 0], skin = p(SK), hair = rnd() < .15 ? '#8a8580' : '#17110d';
  // the seeded draws above stay exactly as they were (the city's layout depends on the sequence); the extras use Math.random
  const X = Math.random, bag = X() < .22 ? ['#6b4a2b', '#c9b48a', '#7a2f2a', '#3d4a5c', '#8a6a3a'][(X() * 5) | 0] : null, specs = X() < .16;
  if (woman) {
    const [top, border] = p(SAREE), o = { woman: true, skin, hair, top, border, blouse: p(['#7a1f2a', '#1f3d5a', '#2a2a2a', '#b3261e', '#3a5a2a']), s: .9 + rnd() * .07, bag, specs: specs && X() < .6 };
    if (X() < .38) Object.assign(o, { salwar: true, top: ['#c0392b', '#2a6d8a', '#e0a526', '#7b3f8a', '#1f7a5c', '#d35d7a', '#efe9dc'][(X() * 7) | 0], bottom: ['#efe9dc', '#e8d9b8', '#2a2a2a', '#d9c6a0'][(X() * 4) | 0], dupatta: border, shoe: '#5a3a24' });
    return o;
  }
  const o = { skin, hair, top: p(SHIRT), bottom: p(PANT), full: rnd() < .35, s: .94 + rnd() * .1, bag, specs };
  if (X() < .2) Object.assign(o, { kurta: true, top: ['#efe9dc', '#e8d9b8', '#f4f1ea', '#c9b28a', '#8a4b2a', '#3f5a7a'][(X() * 6) | 0], bottom: X() < .6 ? '#f1ede4' : o.bottom }); // kurta-pyjama
  return o;
}
