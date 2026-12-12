// People from models: Quaternius' animated low-poly men and women (CC0; tools/assets.mjs, public/assets/people).
// Each model is one skinned mesh whose parts carry a slot (1 skin, 2 top, 3 bottom, 4 hair, 5 shirt, 6 tie; 0 keeps the
// model's own colour), so every person gets the clothes look() picks for the drawn people: a saree colour on the long dress,
// salwar kameez on the tunic and trousers, kurta-pyjama or shirt and trousers on the man, now and then an office suit.
//  - walkers, police, turned-out drivers and the protagonist are live rigs (rig()): walk and run are kept in step with each
//    other (one shared stride phase, so the feet do not slide while they blend) and played at the speed the person moves;
//    one-off clips (a punch, a kick, a lathi swing) take over the upper body, and the legs too when standing.
//  - the standing crowd (hawkers, shopkeepers, customers, spectators) is baked (bakeModel()): a low-poly copy of each model
//    is posed from a frame of a clip, coloured and merged by district in people.js.
// Rigs keep the drawn figures' handles armL, armR, foreL, foreR, body, head, legL, legR, shinL, shinR (human.js) as plain objects whose rotation is
// added on top of the clip, in the figure's own frame, so code that poses the drawn people (the puja, the police, the
// drivers) poses these too. If the models do not load, the drawn people are used everywhere.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const HEIGHT = { man: 1.66, suit: 1.68, dress: 1.54, woman: 1.55, hero: 1.72 }; // metres, before each person's own size (o.s)
const SUIT = ['#2b2f3a', '#3b3b3e', '#4a4038', '#6a6458', '#c9bc9e'];
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, PI = Math.PI;
const LOWER = /^(Root|Body|Hips|Bone|UpperLeg|LowerLeg|Foot|PT|PoleTarget)/; // bones that belong to the legs (three.js drops the dots: Foot.L → FootL)
const v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), m4 = new THREE.Matrix4();

function skinned(scene) { let m = null; scene.traverse(o => { if (o.isSkinnedMesh) m = o; }); return m; }
function slotFloat(g) { // keep the slot a plain number
  const a = g.attributes._slot; if (!a || (!a.normalized && a.array instanceof Float32Array)) return;
  const f = new Float32Array(a.count); for (let i = 0; i < a.count; i++) f[i] = Math.round(a.getX(i)); g.setAttribute('_slot', new THREE.BufferAttribute(f, 1));
}
// the bones the drawn figures' handles stand for. The figures face +z, so their armL is the right arm (on −x)
function bonesOf(scene) {
  scene.updateMatrixWorld(true); const by = n => scene.getObjectByName(n), x = n => by(n)?.getWorldPosition(v3).x ?? 0;
  const R = x('UpperArmL') < x('UpperArmR') ? 'L' : 'R', L = R === 'L' ? 'R' : 'L';
  return { armL: 'UpperArm' + R, armR: 'UpperArm' + L, foreL: 'LowerArm' + R, foreR: 'LowerArm' + L, body: 'Abdomen', head: 'Head',
    legL: 'UpperLeg' + R, legR: 'UpperLeg' + L, shinL: 'LowerLeg' + R, shinR: 'LowerLeg' + L,
    handL: by('Palm' + R) ? 'Palm' + R : 'Wrist' + R, handR: by('Palm' + L) ? 'Palm' + L : 'Wrist' + L };
}

// once, after loading: the clips by name, each model's height, how fast its walk and run clips move the feet, where its head is
export function prepPeople(raw) {
  if (!raw) return null;
  const kit = { lo: {} };
  for (const [n, gl] of Object.entries(raw)) {
    const scene = gl.scene, mesh = skinned(scene); slotFloat(mesh.geometry);
    if (n.endsWith('_lo')) { kit.lo[n.slice(0, -3)] = { scene, mesh }; continue; }
    // measure the skinned vertices (the files keep a 100× scale on the mesh and the reverse on the skeleton)
    scene.updateMatrixWorld(true); mesh.skeleton.update(); const box = new THREE.Box3().setFromObject(scene, true), h = box.max.y - box.min.y;
    mesh.computeBoundingSphere(); mesh.boundingSphere.radius *= 1.15; // from the posed vertices (copied to every person), so people off screen are skipped
    const clips = Object.fromEntries(gl.animations.map(c => [c.name, c]));
    // ground speed of a clip: how far a planted foot slides back in one cycle (two steps), in the model's own units
    // (measured on a copy, so the model itself stays in its rest pose)
    const speed = c => { if (!c) return 1; const s = clone(scene), m = new THREE.AnimationMixer(s); m.clipAction(c).play(); const foot = s.getObjectByName('FootL') || s.getObjectByName('LowerLegL'), v = new THREE.Vector3(); let lo = 1e9, hi = -1e9;
      for (let i = 0; i <= 40; i++) { m.setTime(c.duration * i / 40); s.updateMatrixWorld(true); foot.getWorldPosition(v); lo = Math.min(lo, v.z); hi = Math.max(hi, v.z); }
      m.stopAllAction(); return 2 * (hi - lo) / c.duration; };
    // the head: skin and hair above the neck, in metres per metre of height, from the feet (for caps and sunglasses)
    const bones = bonesOf(scene), neck = scene.getObjectByName('Neck')?.getWorldPosition(new THREE.Vector3()).y ?? box.max.y - h * .15, hb = new THREE.Box3(), sl = mesh.geometry.attributes._slot, v = new THREE.Vector3();
    for (let i = 0; i < sl.count; i++) { const s = sl.getX(i); if (s !== 1 && s !== 4) continue; mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld); if (v.y > neck + (box.max.y - neck) * .25) hb.expandByPoint(v); }
    hb.min.y -= box.min.y; hb.max.y -= box.min.y; hb.min.multiplyScalar(1 / h); hb.max.multiplyScalar(1 / h);
    // each clip split into its upper-body and leg tracks, for rigs that punch or swing while they walk
    const split = Object.fromEntries(Object.entries(clips).map(([k, c]) => [k, [new THREE.AnimationClip(k + '_U', c.duration, c.tracks.filter(t => !LOWER.test(t.name))), new THREE.AnimationClip(k + '_L', c.duration, c.tracks.filter(t => LOWER.test(t.name)))]]));
    kit[n] = { scene, clips, split, h, minY: box.min.y, vWalk: speed(clips.walk) / h, vRun: speed(clips.run) / h, bones, head: hb };
  }
  return kit;
}

function material(pal) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
  m.onBeforeCompile = sh => {
    sh.uniforms.kPal = { value: pal };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float _slot; varying float vSlot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlot = _slot;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 kPal[7]; varying float vSlot;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ int ks = int(vSlot + .5); if (ks > 0) diffuseColor.rgb = kPal[ks]; }');
  };
  m.customProgramCacheKey = () => 'kkperson';
  return m;
}
const palette = (...c) => { const p = [new THREE.Color()]; for (let i = 1; i < 7; i++) p.push(new THREE.Color(c[i - 1] || c[1] || '#888888')); return p; };

// which model and colours dress a person from look()
function dress(o, rnd = Math.random) {
  const n = o.woman ? (o.salwar ? 'woman' : 'dress') : (!o.kurta && !o.cap && rnd() < .18 ? 'suit' : 'man');
  const top = n === 'suit' ? SUIT[(rnd() * SUIT.length) | 0] : o.top, bottom = n === 'suit' ? (rnd() < .6 ? '#2a2a2e' : top) : n === 'dress' ? o.top : o.bottom;
  return { n, pal: [o.skin, top, bottom || '#2b2b30', o.hair] };
}

// small vertex-coloured shapes (caps, sunglasses, a clay cup, the lathi), in metres
function shape(g, c, x = 0, y = 0, z = 0, rx = 0) {
  if (rx) g.rotateX(rx); g.translate(x, y, z); if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv');
  const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const merge = list => { let n = 0; for (const g of list) n += g.attributes.position.count; const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, 3)); } return out; };
// a police cap (the drawn officers' navy cap with a red band and a black peak) on a head box hb, scaled to height H
function capGeo(hb, H, col) {
  // worn low, over the forehead: a crown flaring a little to the top, the band, the peak
  const r = (hb.max.x - hb.min.x) * H * .56, cx = (hb.min.x + hb.max.x) / 2 * H, cz = (hb.min.z + hb.max.z) / 2 * H, top = hb.max.y * H;
  return merge([shape(new THREE.CylinderGeometry(r * 1.12, r, r * .7, 14), col, cx, top - r * .42, cz), shape(new THREE.CylinderGeometry(r * 1.01, r * 1.01, r * .22, 14), '#b3261e', cx, top - r * .74, cz),
    shape(new THREE.BoxGeometry(r * 1.3, r * .07, r * .7), '#111111', cx, top - r * .84, cz + r * .98, -.22)]);
}
// the hero's sunglasses, made to fit his head (figure frame, metres; traced on the model in the rest pose: eyes ±4.2 cm
// from the middle at 1.556–1.564 on a face at z ≈ .198, the face turning to the temples ~7 cm out, the sides of the
// head ~9 cm out with hair to 9.2 cm, the ears round z .08–.12). Wayfarer lenses curved round the face 1.2 cm in front
// of the eyes, a rim thicker along the brow, a bridge arching over the nose, arms hinged at the outer corners running
// back just outside the hair and hooking down behind the ears. Returns [frame, lenses]
function shadesGeo() {
  const X = .0036, Y = 1.5565, A = .0222, B = .0132, V = (x, y, z) => new THREE.Vector3(X + x, y, z);
  const wrap = x => .2135 - 3.2 * Math.max(0, Math.abs(x) - .011) ** 2; // the lenses' z: curving back towards the temples
  // one lens's outline round its centre (rounded rectangle, a little narrower at the bottom), anticlockwise from the right
  const outline = (cx, grow = 0) => { const p = []; for (let i = 0; i < 28; i++) { const t = i / 28 * 2 * PI, c = Math.cos(t), s = Math.sin(t);
    const yy = B * Math.sign(s) * Math.abs(s) ** .5, xx = A * Math.sign(c) * Math.abs(c) ** .5 * (1 - .1 * Math.max(0, -yy / B)), up = Math.max(0, yy / B);
    const g = grow ? grow + .0022 * up * up : 0, l = Math.hypot(xx / A, yy / B) || 1; p.push([cx + xx + g * xx / A / l, Y + yy + g * (yy / B) / l * 1.25]); } return p; };
  const lens = cx => { const o = outline(cx), p = [], c = V(cx, Y, wrap(cx)); for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length];
    p.push(c.x, c.y, c.z, X + a[0], a[1], wrap(a[0]), X + b[0], b[1], wrap(b[0])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return shape(g, '#ffffff'); };
  // the rim: a band from the lens's edge out to the frame's edge, 4.4 mm deep
  const rim = cx => { const i = outline(cx), o = outline(cx, .0030), rings = i.map((a, k) => { const b = o[k], za = wrap(a[0]), zb = wrap(b[0]);
    return [V(a[0], a[1], za + .0026), V(b[0], b[1], zb + .0026), V(b[0], b[1], zb - .0026), V(a[0], a[1], za - .0026)]; }); rings.push(rings[0]); return loft(rings, '#141414'); };
  // a bar along a path, w wide and h high (sideways and up from the path)
  const bar = (path, w, h) => { const up = new THREE.Vector3(0, 1, 0); return loft(path.map((p, k) => { const t = path[Math.min(k + 1, path.length - 1)].clone().sub(path[Math.max(k - 1, 0)]).normalize(),
    s = new THREE.Vector3().crossVectors(t, up).normalize(), u = new THREE.Vector3().crossVectors(s, t).normalize(), ww = typeof w === 'function' ? w(k / (path.length - 1)) : w, hh = typeof h === 'function' ? h(k / (path.length - 1)) : h;
    return [p.clone().addScaledVector(s, ww / 2).addScaledVector(u, hh / 2), p.clone().addScaledVector(s, -ww / 2).addScaledVector(u, hh / 2), p.clone().addScaledVector(s, -ww / 2).addScaledVector(u, -hh / 2), p.clone().addScaledVector(s, ww / 2).addScaledVector(u, -hh / 2)]; }), '#141414'); };
  const L = .0338, bridge = bar([-.0118, -.008, -.004, 0, .004, .008, .0118].map(x => V(x, Y + .0085 + .0022 * Math.cos(x / .0118 * PI / 2), wrap(x) + .0004)), .0042, .003);
  const arm = sx => bar([[.0575, Y + .0085, wrap(.0575)], [.068, Y + .0082, .2], [.082, Y + .0072, .186], [.0925, Y + .0058, .165], [.0952, Y + .0046, .135], [.0958, Y + .0038, .108], [.0952, Y + .0022, .088], [.0935, Y - .0045, .074], [.0915, Y - .0115, .068]]
    .map(([x, y, z]) => V(sx * x, y, z)), .0026, f => .0062 - .0030 * f);
  return [merge([rim(-L), rim(L), bridge, arm(-1), arm(1)]), merge([lens(-L), lens(L)])];
}
const LENS = new THREE.MeshStandardMaterial({ color: '#020304', roughness: .05, metalness: .7, envMapIntensity: .9, side: THREE.DoubleSide });
const lathi = () => shape(new THREE.CylinderGeometry(.016, .02, .95, 6), '#6b4a2b', 0, 0, 0);
const cupGeo = H => shape(new THREE.CylinderGeometry(.05 * H / 1.72, .036 * H / 1.72, .09 * H / 1.72, 8), '#7e2a16'); // a fired-clay bhaar, darker than any skin
// a cinema popcorn tub: red and white stripes, heaped yellow on top
export const tubGeo = H => { const k = H / 1.72, ring = [];
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, g = shape(new THREE.BoxGeometry(.046 * k, .13 * k, .012 * k), i % 2 ? '#f4efe6' : '#c8202a'); g.rotateY(a); g.translate(Math.sin(a) * .05 * k, 0, Math.cos(a) * .05 * k); ring.push(g); }
  return merge([...ring, shape(new THREE.CylinderGeometry(.05 * k, .05 * k, .01, 8), '#c8202a', 0, -.065 * k, 0), shape(new THREE.SphereGeometry(.058 * k, 8, 4, 0, PI * 2, 0, PI / 2), '#f3d06a', 0, .055 * k, 0)]);
};
const ACC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
// the hero's nose and lips. The model only has a thin wedge for a nose and no mouth; these sit on its face, measured in
// the rest pose by tracing the surface down the middle (figure frame, metres, H 1.72): eyes and brow at 1.56–1.58, the
// wedge from 1.51 to 1.56 standing ~1.7 cm proud, the face plane at z ≈ .19–.195 below it, chin at 1.47. Faceted
// shapes (flat shaded, like the model), each lofted through cross-sections: the nose from between the eyes to the tip,
// widening into the wings, closed underneath with two dark nostrils; the lips along the mouth, tapering to the corners,
// the upper one thinner with a cupid's bow, the lower one fuller, a dark line between
const FACE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, flatShading: true, side: THREE.DoubleSide });
// rings: lists of points (same count), joined in order; each end closed on its middle
function loft(rings, c) {
  const p = [], tri = (a, b, d) => p.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z), mid = r => r.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / r.length);
  for (let i = 0; i + 1 < rings.length; i++) { const A = rings[i], B = rings[i + 1]; for (let j = 0; j < A.length; j++) { const j2 = (j + 1) % A.length; tri(A[j], B[j], B[j2]); tri(A[j], B[j2], A[j2]); } }
  const a = rings[0], b = rings[rings.length - 1], ma = mid(a), mb = mid(b);
  for (let j = 0; j < a.length; j++) { const j2 = (j + 1) % a.length; tri(ma, a[j2], a[j]); tri(mb, b[j], b[j2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return shape(g, c);
}
function faceGeo() {
  const X = .0036, V = (x, y, z) => new THREE.Vector3(X + x, y, z), SKIN = '#a06d49', UP = '#7b4a3b', LO = '#8c5646';
  // nose: [y, half width, z at the front, z at the back (inside the face)], top to bottom; each ring a half-ellipse round the front
  const N = [[1.563, .0055, .2075, .2015], [1.550, .0068, .2105, .2005], [1.536, .0080, .2148, .1995], [1.524, .0094, .2195, .1985],
    [1.5155, .0128, .2232, .1975], [1.5095, .0176, .2215, .1970], [1.5050, .0172, .2165, .1970], [1.5022, .0110, .2095, .1975]];
  // (the lower rings dip a little at the front, so the tip hangs over the nostrils); the back edge sits inside the face
  const nose = loft(N.map(([y, w, zf, zb], i) => { const r = []; for (let k = 0; k <= 10; k++) { const t = -PI / 2 + PI * k / 10, f = Math.cos(t);
    r.push(V(w * Math.sin(t), y - (i >= 5 ? .0012 * f : 0), zb + (zf - zb) * Math.pow(f, .7))); }
    r.push(V(w * .6, y, zb - .002), V(-w * .6, y, zb - .002)); return r; }), SKIN);
  const nostril = sx => { const g = new THREE.SphereGeometry(1, 8, 4); g.scale(.0034, .0011, .0036); g.translate(X + sx * .0058, 1.5016, .2085); return shape(g, '#2a140d'); };
  // lips along x, corners at ±W; face surface at the mouth z ≈ .1925 − 9x² (traced); each cross-section a closed loop in y–z
  const W = .0228, face = x => .1925 - 9 * x * x, lip = (top, bot, out, n) => { const rings = [];
    for (let i = 0; i <= n; i++) { const x = -W + 2 * W * i / n, u = x / W, f = Math.pow(Math.max(0, 1 - u * u), .55), z = face(x), yt = top(u), yb = bot(u), d = out * f + .0004;
      rings.push([V(x, yt, z - .0015), V(x, yt - (yt - yb) * .08, z + d * .55), V(x, yt - (yt - yb) * .35, z + d), V(x, yt - (yt - yb) * .7, z + d * .92), V(x, yb, z + d * .45), V(x, yb, z - .0015)]); }
    return rings; };
  const M = 1.4885; // the line where the lips meet
  const upper = loft(lip(u => M + (.0050 - .0013 * Math.exp(-u * u * 60) + .0006 * Math.exp(-((Math.abs(u) - .3) ** 2) * 40)) * Math.pow(Math.max(0, 1 - u * u), .6) + .0004, () => M, .0050, 14), UP);
  const lower = loft(lip(() => M, u => M - (.0064 * Math.pow(Math.max(0, 1 - u * u), .7) + .0004), .0062, 14), LO);
  const line = loft(lip(() => M + .0005, () => M - .0005, .0042, 10), '#2e150f');
  return merge([nose, nostril(-1), nostril(1), upper, lower, line]);
}

// the drawn figures' handles, laid over the clip: each handle's rotation turns its bone about its joint, in the figure's frame
const HANDLES = ['body', 'head', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR'];
// H: [handle, bone, the clip's own rotation of the bone (kept so it can be put back)]. The mixer only writes a bone when the
// clip's value changes, so a turned bone must get its clip rotation back before the next update, or the turns pile up
function unlay(H) { for (const e of H) if (e[3]) { e[1].quaternion.copy(e[2]); e[3] = false; } }
function overlay(g, H) {
  let on = false; for (const [h] of H) if (h.rotation.x || h.rotation.y || h.rotation.z) { on = true; break; } if (!on) return;
  g.updateMatrixWorld(true); g.getWorldQuaternion(q1).invert();
  const pre = H.map(([h, b]) => (h.rotation.x || h.rotation.y || h.rotation.z) ? b.parent.getWorldQuaternion(new THREE.Quaternion()).premultiply(q1) : null);
  H.forEach((e, i) => { const [h, b] = e, P = pre[i]; if (!P) return; (e[2] ||= new THREE.Quaternion()).copy(b.quaternion); e[3] = true; q2.setFromEuler(h.rotation); q3.copy(P).invert().multiply(q2).multiply(P); b.quaternion.premultiply(q3); });
}
// fix an object to a bone at a place given in the figure's frame (rest pose, metres)
function attach(g, bone, obj, x = 0, y = 0, z = 0, rx = 0) {
  g.updateMatrixWorld(true); m4.copy(bone.matrixWorld).invert().multiply(new THREE.Matrix4().compose(v3.set(x, y, z), q1.setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(1, 1, 1)));
  m4.decompose(obj.position, obj.quaternion, obj.scale); bone.add(obj); return obj;
}

// a live person from model n in colours pal (skin, top, bottom, hair, shirt, tie), H metres tall
export function rig(kit, n, pal, H, { lite = false, split = false } = {}) {
  const k = kit[n], root = clone(k.scene), mat = material(palette(...pal)), sc = H / k.h, R = Math.random;
  root.traverse(m => { if (m.isSkinnedMesh) { m.material = mat; m.castShadow = !lite; m.receiveShadow = true; } });
  root.scale.multiplyScalar(sc); root.position.y = -k.minY * sc;
  const g = new THREE.Group(); g.add(root);
  const mixer = new THREE.AnimationMixer(root), act = c => mixer.clipAction(c);
  // walk and run share one stride phase; idle plays on its own
  const L = c => k.clips[c] ? (split ? k.split[c].map(act) : [act(k.clips[c])]) : null, A = { idle: L('idle'), walk: L('walk'), run: L('run') };
  for (const [c, as] of Object.entries(A)) if (as) for (const a of as) { a.play(); a.setEffectiveWeight(c === 'idle' ? 1 : 0); if (c === 'idle') a.time = R() * a.getClip().duration; else a.timeScale = 0; }
  const vW = k.vWalk * H, vR = k.vRun * H, dW = k.clips.walk?.duration || 1, dR = k.clips.run?.duration || 1;
  const handles = Object.fromEntries(HANDLES.map(h => [h, new THREE.Object3D()])), HB = HANDLES.map(h => [handles[h], root.getObjectByName(k.bones[h])]).filter(([, b]) => b);
  let one = null, phi = R();
  const W = (as, w) => { if (as) for (const a of as) a.setEffectiveWeight(w); }, W2 = (as, wu, wl) => { if (!as) return; as[0].setEffectiveWeight(wu); if (as[1]) as[1].setEffectiveWeight(wl); };
  const r = { g, mixer, model: n, ph: 0, t: 0, mat, ...handles, bone: nm => root.getObjectByName(k.bones[nm] || nm), H,
    // a one-off clip over the walk: ts its speed; returns how long it lasts
    play(c, ts = 1, fi = .07, fo = .16) {
      if (!k.clips[c]) return 0; if (one) W(one.as, 0);
      const as = split ? k.split[c].map(act) : [act(k.clips[c])]; for (const a of as) { a.reset(); a.timeScale = 0; a.play(); }
      one = { as, t: 0, d: k.clips[c].duration / ts, ts, fi, fo }; return one.d;
    },
    playing: () => !!one, dur: c => k.clips[c]?.duration || 1,
    anim(sp, dt) {
      const run = A.run ? cl((sp - 2.4) / 1.4) : 0, on = cl(sp / .45), walk = on * (1 - run);
      const rate = walk * cl(sp / vW, .45, 2.2) / dW + run * cl(sp / vR, .5, 2) / dR; phi = (phi + dt * rate) % 1;
      for (const [as, d] of [[A.walk, dW], [A.run, dR]]) if (as) for (const a of as) a.time = phi * d;
      let w = 0, wl = 0;
      if (one) { one.t += dt; if (one.t >= one.d) { W(one.as, 0); for (const a of one.as) a.stop(); one = null; } else { w = Math.min(1, one.t / one.fi, (one.d - one.t) / one.fo); wl = w * (1 - on); for (const a of one.as) a.time = one.t * one.ts; } }
      if (split) { W2(A.idle, (1 - on) * (1 - w), (1 - on) * (1 - wl)); W2(A.walk, walk * (1 - w), walk * (1 - wl)); W2(A.run, run * (1 - w), run * (1 - wl)); if (one) W2(one.as, w, wl); }
      else { W(A.idle, (1 - on) * (1 - w)); W(A.walk, walk * (1 - w)); W(A.run, run * (1 - w)); if (one) W(one.as, w); }
      r.ph = phi * 2 * PI; r.t += dt; unlay(HB); mixer.update(dt); overlay(g, HB);
    } };
  return r;
}

// a walker dressed as o (from look()); the same shape as makeFigure's rig where people.js uses it: g, ph, and animate()
export function makePerson(kit, o, lite) {
  if (o.cap) return makeCop(kit, o, lite);
  const { n, pal } = dress(o), r = rig(kit, n, pal, HEIGHT[n] * (o.s || 1), { lite }); return r;
}
// Kolkata Police: white uniform, navy cap, a lathi in the right hand; one-off clips for the swing
export function makeCop(kit, o, lite) {
  const k = kit.man, H = HEIGHT.man * (o.s || 1), r = rig(kit, 'man', [o.skin, o.top, o.bottom, o.hair], H, { lite, split: true });
  attach(r.g, r.bone('head'), new THREE.Mesh(capGeo(k.head, H, o.cap), ACC));
  const hand = r.bone('handL'); hand.getWorldPosition(v3); r.g.worldToLocal(v3);
  // gripped near the top, hanging down and a little forward along the arm (the clips swing it like a sword)
  const a = 2.69, st = attach(r.g, hand, new THREE.Mesh(lathi(), ACC), v3.x, v3.y + Math.cos(a) * .3, v3.z + Math.sin(a) * .3, a); st.castShadow = !lite; r.stick = st;
  return r;
}
// the protagonist: a charcoal suit over an aqua shirt, dark glasses (Quaternius' Business Man, recoloured)
export function makeHero(kit, lite) {
  const k = kit.hero; if (!k) return null; const H = HEIGHT.hero;
  const r = rig(kit, 'hero', ['#a06d49', '#26282e', '#1c1d21', '#120d0a', '#2aa7a2', '#2aa7a2'], H, { lite, split: true });
  const head = r.bone('head'), [frame, glass] = shadesGeo(); attach(r.g, head, new THREE.Mesh(frame, FACE)); attach(r.g, head, new THREE.Mesh(glass, LENS));
  attach(r.g, head, new THREE.Mesh(faceGeo(), FACE)); r.hero = true;
  return r;
}

// ── the standing crowd: a frame of a clip on the low-poly copy, coloured per person
// pose: [clip, time as a fraction of it, handles laid over (as on the drawn figures), seat height for hips / H]
const POSES = {
  stand: [['idle', 0], ['idle', .35], ['idle', .7]],
  tea: [['idle', .2, { armL: [-.5, 0, .45], foreL: [-2.4, 0, 0] }]], // elbow down by the chest, the cup up under the chin
  popcorn: [['idle', .2, { armL: [-.35, 0, .3], foreL: [-1.3, 0, 0] }]], // the tub held at the waist, forearm level
  motorman: [['idle', .2, { armL: [-.35, 0, .3], foreL: [-1.3, 0, 0] }]], // the same, the hand on the tram's controller instead
  strap: [['idle', .3, { armR: [-2.85, 0, -.12] }]], // one hand up on the bus's overhead rail (or the door pole)
  teasit: [['sitting', .5, { armL: [-.5, 0, .45], foreL: [-2.4, 0, 0] }, .28]],
  sit: [['sitting', .5, null, .28]], ride: [['sitting', .5, { armL: [-1.1, 0, 0], armR: [-1.1, 0, 0] }, .35]],
  pull: [['walk', .1], ['walk', .6]],
  // the batsman and the bowler: the drawn figures' poses, which their bat and ball were placed for
  bat: [['idle', 0, { armL: [-.75, 0, .3], armR: [-.75, 0, -.3], body: [.25, 0, 0] }]], bowl: [['idle', 0, { armR: [-2.9, 0, 0], armL: [-.9, 0, 0], body: [.15, 0, 0] }]],
};
const cache = new Map();
function posed(kit, n, pose, i) {
  const key = `${n}:${pose}:${i}`; if (cache.has(key)) return cache.get(key);
  const k = kit[n], lo = kit.lo[n] || { scene: k.scene }, s = clone(lo.scene), mesh = skinned(s), [clip, at, ov, seat] = POSES[pose][i];
  const g = new THREE.Group(); g.add(s); const mx = new THREE.AnimationMixer(s), c = k.clips[clip];
  if (c) { mx.clipAction(c).play(); mx.setTime(c.duration * at); }
  if (ov) { const b = bonesOf(s), H = []; for (const [h, e] of Object.entries(ov)) { const o = new THREE.Object3D(); o.rotation.set(...e); H.push([o, s.getObjectByName(b[h])]); } overlay(g, H); }
  g.updateMatrixWorld(true); mesh.skeleton.update();
  const geo = mesh.geometry, ix = geo.index, cnt = ix ? ix.count : geo.attributes.position.count, P = new Float32Array(cnt * 3), S = new Float32Array(cnt), C = new Float32Array(cnt * 3), col = geo.attributes.color, sl = geo.attributes._slot, v = new THREE.Vector3();
  let lo0 = 1e9;
  for (let j = 0; j < cnt; j++) { const vi = ix ? ix.getX(j) : j; mesh.getVertexPosition(vi, v).applyMatrix4(mesh.matrixWorld); v.toArray(P, j * 3); lo0 = Math.min(lo0, v.y); S[j] = sl.getX(vi); if (col) { C[j * 3] = col.getX(vi); C[j * 3 + 1] = col.getY(vi); C[j * 3 + 2] = col.getZ(vi); } }
  // per metre of height, feet on the ground, or hips at the seat
  const hips = s.getObjectByName('Hips')?.getWorldPosition(new THREE.Vector3()).y, y0 = seat && hips != null ? hips - seat * k.h : lo0;
  for (let j = 0; j < cnt; j++) { P[j * 3] /= k.h; P[j * 3 + 1] = (P[j * 3 + 1] - y0) / k.h; P[j * 3 + 2] /= k.h; }
  const hand = s.getObjectByName(bonesOf(s).handL)?.getWorldPosition(new THREE.Vector3()); if (hand) { hand.y -= y0; hand.multiplyScalar(1 / k.h); }
  const head = s.getObjectByName('Head').getWorldPosition(new THREE.Vector3()), rest = k.scene.getObjectByName('Head').getWorldPosition(new THREE.Vector3());
  // dHead: how far the head moved from the rest pose (for the cap), per metre of height, after the feet/seat shift
  const out = { P, S, C, hand, dHead: new THREE.Vector3((head.x - rest.x) / k.h, ((head.y - y0) - (rest.y - k.minY)) / k.h, (head.z - rest.z) / k.h) };
  cache.set(key, out); return out;
}
// one merged, coloured geometry of a standing or sitting person dressed as o (from look()); feet at y = 0, facing +z
export function bakeModel(kit, o, pose = 'stand') {
  if (!POSES[pose]) pose = 'stand';
  const { n, pal } = dress(o), H = HEIGHT[n] * (o.s || 1), p = posed(kit, n, pose, (Math.random() * POSES[pose].length) | 0), cols = palette(...pal), cnt = p.S.length;
  const pos = new Float32Array(cnt * 3), col = new Float32Array(cnt * 3);
  for (let j = 0; j < cnt; j++) { pos[j * 3] = p.P[j * 3] * H; pos[j * 3 + 1] = p.P[j * 3 + 1] * H; pos[j * 3 + 2] = p.P[j * 3 + 2] * H; const s = p.S[j]; if (s > 0) cols[s].toArray(col, j * 3); else { col[j * 3] = p.C[j * 3]; col[j * 3 + 1] = p.C[j * 3 + 1]; col[j * 3 + 2] = p.C[j * 3 + 2]; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); // flat: every face has its own corners
  const extra = [g];
  if ((pose === 'tea' || pose === 'teasit') && p.hand) extra.push(cupGeo(H).translate(p.hand.x * H, p.hand.y * H + .07, p.hand.z * H + .03)); // the bhaar held up in the fist
  if (pose === 'popcorn' && p.hand) extra.push(tubGeo(H).translate(p.hand.x * H, p.hand.y * H + .05, p.hand.z * H + .05));
  if (o.cap) extra.push(capGeo(kit[n].head, H, o.cap).translate(p.dHead.x * H, p.dHead.y * H, p.dHead.z * H));
  return extra.length > 1 ? merge(extra) : g;
}
