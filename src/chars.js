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

const HEIGHT = { man: 1.66, man2: 1.67, kurta: 1.66, suit: 1.68, dress: 1.54, woman: 1.55, hero: 1.72 }; // metres, before each person's own size (o.s)
const SEX = { man: 'm', man2: 'm', kurta: 'm', suit: 'm', hero: 'm', dress: 'f', woman: 'f' }, DONOR = { m: 'man', f: 'dress' }; // the models without clips use these ones' (same bones)
const SUIT = ['#2b2f3a', '#3b3b3e', '#4a4038', '#6a6458', '#c9bc9e'], SHIRT = ['#f2efe8', '#dfe6ee', '#e8e0cc', '#cfdbe8'], TIE = ['#7a1f2a', '#1f3d5a', '#3a3a3e', '#5a4a2a', '#2f5a3a'];
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, PI = Math.PI;
const LOWER = /^(Root|Body|Hips|Bone|UpperLeg|LowerLeg|Foot|Toe|PT|PoleTarget)/; // bones that belong to the legs (three.js drops the dots: Foot.L → FootL)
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
  const kit = { lo: {} }, order = Object.keys(raw).filter(n => n !== 'tex').sort((a, b) => (Object.values(DONOR).includes(b) ? 1 : 0) - (Object.values(DONOR).includes(a) ? 1 : 0)); // the clips' owners first
  for (const n of order) {
    const gl = raw[n], scene = gl.scene, mesh = skinned(scene); slotFloat(mesh.geometry);
    if (n.endsWith('_lo')) { kit.lo[n.slice(0, -3)] = { scene, mesh }; continue; }
    const sex = SEX[n] || 'm', own = gl.animations.length > 0, donor = kit[DONOR[sex]];
    if (!own && donor) gl.animations = donor.anims;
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
    const split = !own && donor ? donor.split : Object.fromEntries(Object.entries(clips).map(([k, c]) => [k, [new THREE.AnimationClip(k + '_U', c.duration, c.tracks.filter(t => !LOWER.test(t.name))), new THREE.AnimationClip(k + '_L', c.duration, c.tracks.filter(t => LOWER.test(t.name)))]]));
    kit[n] = { scene, clips, split, anims: gl.animations, h, minY: box.min.y, vWalk: speed(clips.walk) / h, vRun: speed(clips.run) / h, bones, head: hb, tex: raw.tex?.[sex] || null, lm: mesh.material.userData?.lm, style: mesh.material.userData?.style, kurta: n === 'kurta', q: new THREE.Matrix4().fromArray(mesh.material.userData?.q || new THREE.Matrix4().elements) }; // q: back from meshopt's quantised positions to metres
  }
  return kit;
}

// the atlas holds the skin and hair divided by their mean colour (mid grey = 1 after × 2^2.2 in linear), so a person's own skin and
// hair colours tint it; the eyes are as they are; clothes are plain colours. Slots: 1 skin, 2 top, 3 bottom, 4 hair, 5 shirt or
// blouse, 6 tie, border or dupatta, 7 the thighs (a kurta's colour or the trousers'), 8 the forearms (a long sleeve, or skin when kArm)
// The clothes are drawn per pixel from where the pixel is on the body in its bind pose (the T-pose, metres; the model's landmarks
// lm and style come from tools/people2.mjs): sleeve ends, collars, plackets and buttons, lapels, the tie, belts, hems, the saree's
// pallu and border, the dupatta, prints, a weave and soft folds. The vertices' own slots (coarser) are kept for hair, eyes, the
// standing crowd's copies and models without landmarks. Extra colours: 9 shoes, 10 a belt
const KSHADE = `
uniform vec4 kL0, kL1, kL2; uniform float kStyle;
float kh(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float kn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(kh(i), kh(i + vec3(1, 0, 0)), f.x), mix(kh(i + vec3(0, 1, 0)), kh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(kh(i + vec3(0, 0, 1)), kh(i + vec3(1, 0, 1)), f.x), mix(kh(i + vec3(0, 1, 1)), kh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
int kSlot(vec3 p, inout float sh, inout float pat) {
  float pel = kL0.x, waist = kL0.y, knee = kL0.z, ank = kL0.w, shX = kL1.x, shY = kL1.y, elX = kL1.z, wrX = kL1.w, neck = kL2.x, sp3 = kL2.y;
  int st = int(kStyle + .5); bool kurta = kL2.w > .5; float ax = abs(p.x), y = p.y, z = p.z;
  if (y < ank + .035 && ax < .3) return st >= 2 ? 1 : 9; // shoes (the women's feet bare in sandals)
  if (y > neck - .01 && ax < .14) { // the head and neck; a collar round the neck's foot
    if (st < 2 && y < neck + .04) { sh *= .9; return st == 1 && z > .0 ? 5 : 2; }
    return 1; }
  if (ax > shX - .015 && y > shY - .22) { // the arms (along x in the T-pose): t from the shoulder (0) to the wrist (1)
    float t = (ax - shX) / (wrX - shX), te = (elX - shX) / (wrX - shX), e;
    if (t > .995) return 1;
    if (st == 0) { e = kurta ? .985 : .78 * te; if (t < e) { if (e - t < .012) sh *= .8; return kurta ? 2 : 2; } if (t < .985) { if (.985 - t < .012) sh *= .85; return 8; } return 1; }
    if (st == 1) { if (t < .95) { if (.95 - t < .008) sh *= .8; return 2; } if (t < .985) return 5; return 1; }
    if (st == 2) { if (t < .2) { if (.2 - t < .02) pat = 1.; return 5; } return 1; }
    e = 1.08 * te; if (t < e) { if (e - t < .025) pat = 1.; return 2; } return 1; }
  if (y < pel - .06) { // the legs
    if (st == 0) { if (y > knee + .1) return 7; if (y < ank + .06) sh *= .88; return 3; }
    if (st == 1) { if (y > pel - .11) { if (y < pel - .095) sh *= .6; return 2; } if (z > .0 && abs(ax - .1) < .004) sh *= .82; return 3; }
    if (st == 3) { if (y > knee + .04) return 2; if (y < ank + .08) pat = 1.; return 3; }
    return 2; }
  if (st == 2) { // the saree: blouse, bare midriff, the pallu across the front and down the back from the left shoulder
    float yW = pel + .07, ub = pel + .27, ux = p.x - (-.13 + (y - yW) / (shY - yW) * .3); bool front = z > -.02;
    bool pallu = front ? abs(ux) < .075 && y > yW - .02 : p.x > .03 && y > yW + .08;
    if (pallu) { if (front && abs(ux) > .057) return 6; pat = .5; return 2; }
    if (y > ub) return 5; if (y > yW + .015) return 1; pat = .5; return 2; }
  if (st == 3) { float d = y - (shY - .25 + 4. * ax * ax); if ((z > .0 && abs(d) < .04 && ax < .2) || (y > shY - .03 && ax > .06)) { if (abs(d) > .033 && z > .0) sh *= .8; return 6; } pat = .5; return 2; } // the kameez and its dupatta
  if (st == 1) { // the jacket: the shirt's V, the tie, lapels, two buttons
    if (y < waist - .02) return 2;
    float yV = sp3 - .1, vx = (y - yV) * .3 + .01;
    if (z > .02 && y > yV && ax < vx) { if (ax < .02 && y < neck - .02) { if (ax > .016) sh *= .8; return 6; } return 5; }
    if (z > .02 && y > yV - .02 && ax < vx + .035) sh *= .8;
    if (z > .02 && ax < .007 && y < yV && y > waist - .1 && fract((yV - y) / .08) < .18) sh *= .45;
    return 2; }
  if (y < waist) { if (kurta) return 2; if (y > waist - .035) { sh *= .9 + .2 * step(ax, .02) * step(.0, z); return 10; } return 3; } // a belt over the trousers
  if (z > .03 && ax < .009 && y < neck - .03) { sh *= .9; if (fract((y - waist) / .085) < .1 && ax < .005) sh = 1.3; } // the placket and its buttons
  return 2; }
int kTube(vec3 p, int ks, inout float sh, inout float pat) { // the skirts: the saree's border at the hem, a kurta's or kameez's hem
  int st = int(kStyle + .5);
  if (st == 2) { if (p.y < .11) { if (p.y > .095) return 2; return 6; } pat = .5; return 2; }
  if (p.y < kL0.z + .07) { if (st == 3) pat = 1.; else sh *= .85; }
  return ks; }
`;
function material(pal, tex, arm, k = {}) {
  const lm = k.lm, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, map: tex || null });
  m.onBeforeCompile = sh => {
    sh.uniforms.kPal = { value: pal }; sh.uniforms.kArm = { value: arm ? 1 : 0 };
    if (lm) Object.assign(sh.uniforms, { kL0: { value: new THREE.Vector4(lm.pel, lm.waist, lm.knee, lm.ankle) }, kL1: { value: new THREE.Vector4(lm.shX, lm.shY, lm.elX, lm.wrX) }, kL2: { value: new THREE.Vector4(lm.neck, lm.sp3, 0, k.kurta ? 1 : 0) }, kStyle: { value: k.style || 0 }, kQ: { value: k.q } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float _slot; attribute float _kind; varying float vSlot; flat varying float vKind; varying vec3 vB;' + (lm ? ' uniform mat4 kQ;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlot = _slot; vKind = _kind;' + (lm ? ' vB = (kQ * vec4(position, 1.)).xyz;' : ' vB = position;'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 kPal[9]; uniform float kArm; varying float vSlot; flat varying float vKind; varying vec3 vB;' + (lm ? '\n#define K_BIND\n' + KSHADE : ''))
      .replace('#include <map_fragment>', `int ks = int(vSlot + .5), kk = int(vKind + .5); float sh = 1., pat = 0.;
        #ifdef K_BIND
          if (kk == 0) ks = kSlot(vB, sh, pat); else if (kk == 3) ks = kTube(vB, ks, sh, pat);
        #endif
        if (ks == 8 && kArm > .5) ks = 1;
        vec3 tx = vec3(.2178), kc; // mid grey, linear
        #ifdef USE_MAP
          tx = texture2D(map, vMapUv).rgb;
        #endif
        if (ks == 1 || ks == 4) kc = kPal[ks] * tx * 4.59; else if (ks == 0) kc = tx; else if (ks == 9) kc = vec3(.03, .026, .024); else if (ks == 10) kc = vec3(.05, .032, .02);
        else { kc = kPal[ks];
          #ifdef K_BIND
            int st = int(kStyle + .5); vec3 mc = st == 2 ? kPal[6] : mix(kc, vec3(1.), .5);
            float dots = step(length(fract(vec2((vB.x + vB.z) * 16., vB.y * 13.) + vec2(.5 * floor(vB.y * 13.), 0.)) - .5), .1);
            kc = mix(kc, mc, pat > .75 ? 1. : pat * 2. * dots * (st == 2 ? .7 : st == 3 ? .45 : 0.));
            sh *= (.95 + .05 * kn(vB * 300.)) * (.88 + .12 * kn(vec3(vB.x * 9., vB.y * 3.5, vB.z * 9.)));
          #endif
        }
        diffuseColor.rgb *= kc * sh;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ks == 1 ? .58 : ks == 4 ? .7 : ks == 0 ? .3 : ks == 9 ? .4 : .9;');
  };
  m.customProgramCacheKey = () => 'kkperson3' + (tex ? 't' : '') + (lm ? 'b' : '');
  return m;
}
const palette = (...c) => { const p = [new THREE.Color()]; for (let i = 1; i < 9; i++) p.push(new THREE.Color(c[i - 1] || c[1] || '#888888')); return p; };

// which model and colours dress a person from look(): [skin, top, bottom, hair, shirt/blouse, tie/border/dupatta, thighs, forearms], arm: bare forearms
function dress(o, rnd = Math.random) {
  const pick = a => a[(rnd() * a.length) | 0];
  if (o.woman) {
    if (o.salwar) return { n: 'woman', pal: [o.skin, o.top, o.bottom || '#efe9dc', o.hair, o.top, o.dupatta || o.border || o.top, o.top, o.top], arm: true };
    return { n: 'dress', pal: [o.skin, o.top, o.top, o.hair, o.blouse || '#7a1f2a', o.border || o.top, o.top, o.top], arm: true };
  }
  const n = o.kurta ? 'kurta' : !o.cap && rnd() < .18 ? 'suit' : !o.cap && rnd() < .35 ? 'man2' : 'man';
  if (n === 'suit') { const top = pick(SUIT); return { n, pal: [o.skin, top, rnd() < .6 ? '#2a2a2e' : top, o.hair, pick(SHIRT), pick(TIE), top, top], arm: false }; }
  const bottom = o.bottom || '#2b2b30', long = o.kurta || o.full || !!o.cap;
  return { n, pal: [o.skin, o.top, bottom, o.hair, o.top, o.top, o.kurta ? o.top : bottom, o.top], arm: !long };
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
// sunglasses: two dark lenses and a bridge across the eyes
function shadesGeo(hb, H) {
  const w = (hb.max.x - hb.min.x) * H, cx = (hb.min.x + hb.max.x) / 2 * H, y = (hb.min.y + (hb.max.y - hb.min.y) * .3) * H, z = hb.max.z * H - .012, lw = w * .3;
  return merge([shape(new THREE.BoxGeometry(lw, lw * .52, .012), '#0b0d10', cx - w * .2, y, z), shape(new THREE.BoxGeometry(lw, lw * .52, .012), '#0b0d10', cx + w * .2, y, z),
    shape(new THREE.BoxGeometry(w * .16, .01, .01), '#2a2420', cx, y + lw * .12, z), shape(new THREE.BoxGeometry(.008, .008, w * .7), '#2a2420', cx - w * .47, y + lw * .12, z - w * .33), shape(new THREE.BoxGeometry(.008, .008, w * .7), '#2a2420', cx + w * .47, y + lw * .12, z - w * .33)]);
}
const lathi = () => shape(new THREE.CylinderGeometry(.016, .02, .95, 6), '#6b4a2b', 0, 0, 0);
const cupGeo = H => shape(new THREE.CylinderGeometry(.05 * H / 1.72, .036 * H / 1.72, .09 * H / 1.72, 8), '#7e2a16'); // a fired-clay bhaar, darker than any skin
// a cinema popcorn tub: red and white stripes, heaped yellow on top
export const tubGeo = H => { const k = H / 1.72, ring = [];
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, g = shape(new THREE.BoxGeometry(.046 * k, .13 * k, .012 * k), i % 2 ? '#f4efe6' : '#c8202a'); g.rotateY(a); g.translate(Math.sin(a) * .05 * k, 0, Math.cos(a) * .05 * k); ring.push(g); }
  return merge([...ring, shape(new THREE.CylinderGeometry(.05 * k, .05 * k, .01, 8), '#c8202a', 0, -.065 * k, 0), shape(new THREE.SphereGeometry(.058 * k, 8, 4, 0, PI * 2, 0, PI / 2), '#f3d06a', 0, .055 * k, 0)]);
};
const ACC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 });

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
export function rig(kit, n, pal, H, { lite = false, split = false, arm = false } = {}) {
  const k = kit[n], root = clone(k.scene), mat = material(palette(...pal), k.tex, arm, k), sc = H / k.h, R = Math.random;
  root.traverse(m => { if (m.isSkinnedMesh) { m.material = mat; m.castShadow = !lite; m.receiveShadow = true; } });
  root.scale.multiplyScalar(sc); root.position.y = -k.minY * sc;
  const g = new THREE.Group(); g.add(root); const restQ = new Map(); root.traverse(b => { if (b.isBone) restQ.set(b.name, b.quaternion.clone()); }); // the bind pose's turns (drive.js straightens the wrists with them)
  const mixer = new THREE.AnimationMixer(root), act = c => mixer.clipAction(c);
  // walk and run share one stride phase; idle plays on its own
  const L = c => k.clips[c] ? (split ? k.split[c].map(act) : [act(k.clips[c])]) : null, A = { idle: L('idle'), walk: L('walk'), run: L('run') };
  for (const [c, as] of Object.entries(A)) if (as) for (const a of as) { a.play(); a.setEffectiveWeight(c === 'idle' ? 1 : 0); if (c === 'idle') a.time = R() * a.getClip().duration; else a.timeScale = 0; }
  const idle = A.idle, sitA = split && k.clips.sitting ? L('sitting') : null; if (sitA) for (const a of sitA) { a.play(); a.setEffectiveWeight(0); }
  const vW = k.vWalk * H, vR = k.vRun * H, dW = k.clips.walk?.duration || 1, dR = k.clips.run?.duration || 1;
  const handles = Object.fromEntries(HANDLES.map(h => [h, new THREE.Object3D()])), HB = HANDLES.map(h => [handles[h], root.getObjectByName(k.bones[h])]).filter(([, b]) => b);
  let one = null, phi = R();
  const W = (as, w) => { if (as) for (const a of as) a.setEffectiveWeight(w); }, W2 = (as, wu, wl) => { if (!as) return; as[0].setEffectiveWeight(wu); if (as[1]) as[1].setEffectiveWeight(wl); };
  const r = { g, mixer, model: n, ph: 0, t: 0, mat, ...handles, bone: nm => root.getObjectByName(k.bones[nm] || nm), restQ: nm => restQ.get(nm), H,
    // a one-off clip over the walk: ts its speed; returns how long it lasts
    play(c, ts = 1, fi = .07, fo = .16) {
      if (!k.clips[c]) return 0; if (one) W(one.as, 0);
      const as = split ? k.split[c].map(act) : [act(k.clips[c])]; for (const a of as) { a.reset(); a.timeScale = 0; a.play(); }
      one = { as, t: 0, d: k.clips[c].duration / ts, ts, fi, fo }; return one.d;
    },
    playing: () => !!one, dur: c => k.clips[c]?.duration || 1,
    // seated (at a wheel, on a saddle): the sitting clip stands in for the idle, at once (drive.js measures the hips right after)
    sit(on) { if (!sitA || r.seated === !!on) return; r.seated = !!on; for (const a of idle || []) a.setEffectiveWeight(0); for (const a of sitA) a.setEffectiveWeight(0); A.idle = on ? sitA : idle; W(A.idle, 1); },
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
  const { n, pal, arm } = dress(o), r = rig(kit, n, pal, HEIGHT[n] * (o.s || 1), { lite, arm }); return r;
}
// Kolkata Police: white uniform, navy cap, a lathi in the right hand; one-off clips for the swing
export function makeCop(kit, o, lite) {
  const k = kit.man, H = HEIGHT.man * (o.s || 1), r = rig(kit, 'man', [o.skin, o.top, o.bottom, o.hair, o.top, o.top, o.bottom, o.top], H, { lite, split: true });
  attach(r.g, r.bone('head'), new THREE.Mesh(capGeo(k.head, H, o.cap), ACC));
  const hand = r.bone('handL'); hand.getWorldPosition(v3); r.g.worldToLocal(v3);
  // gripped near the top, hanging down and a little forward along the arm (the clips swing it like a sword)
  const a = 2.69, st = attach(r.g, hand, new THREE.Mesh(lathi(), ACC), v3.x, v3.y + Math.cos(a) * .3, v3.z + Math.sin(a) * .3, a); st.castShadow = !lite; r.stick = st;
  return r;
}
// the protagonist: a charcoal suit over an aqua shirt, dark glasses (Quaternius' Business Man, recoloured)
export function makeHero(kit, lite) {
  const k = kit.hero; if (!k) return null; const H = HEIGHT.hero;
  const r = rig(kit, 'hero', ['#a06d49', '#26282e', '#1c1d21', '#120d0a', '#2aa7a2', '#2aa7a2', '#26282e', '#26282e'], H, { lite, split: true });
  attach(r.g, r.bone('head'), new THREE.Mesh(shadesGeo(k.head, H), ACC)); r.hero = true; return r;
}

// ── the standing crowd: a frame of a clip on the low-poly copy, coloured per person
// pose: [clip, time as a fraction of it, handles laid over (as on the drawn figures), seat height for hips / H]
const POSES = {
  stand: [['idle', 0], ['idle', .35], ['idle', .7]],
  tea: [['idle', .2, { armL: [-.5, 0, .45], foreL: [-2.4, 0, 0] }]], // elbow down by the chest, the cup up under the chin
  popcorn: [['idle', .2, { armL: [-.35, 0, .3], foreL: [-1.3, 0, 0] }]], // the tub held at the waist, forearm level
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
  const geo = mesh.geometry, ix = geo.index, cnt = ix ? ix.count : geo.attributes.position.count, P = new Float32Array(cnt * 3), Nn = new Float32Array(cnt * 3), S = new Float32Array(cnt), C = new Float32Array(cnt * 3), col = geo.attributes.color, sl = geo.attributes._slot, v = new THREE.Vector3();
  // the posed vertices, and smooth normals from them (the models are smooth-shaded; their copies carry no normals)
  const nv = geo.attributes.position.count, PV = new Float32Array(nv * 3), NV = new Float32Array(nv * 3); let lo0 = 1e9;
  for (let i = 0; i < nv; i++) { mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld); v.toArray(PV, i * 3); lo0 = Math.min(lo0, v.y); }
  const fa = new THREE.Vector3(), fb = new THREE.Vector3(), fc = new THREE.Vector3();
  for (let j = 0; j + 2 < cnt; j += 3) { const a = ix ? ix.getX(j) : j, b = ix ? ix.getX(j + 1) : j + 1, c = ix ? ix.getX(j + 2) : j + 2; fa.fromArray(PV, a * 3); fb.fromArray(PV, b * 3).sub(fa); fc.fromArray(PV, c * 3).sub(fa); fb.cross(fc); for (const q of [a, b, c]) { NV[q * 3] += fb.x; NV[q * 3 + 1] += fb.y; NV[q * 3 + 2] += fb.z; } }
  for (let j = 0; j < cnt; j++) { const vi = ix ? ix.getX(j) : j; P[j * 3] = PV[vi * 3]; P[j * 3 + 1] = PV[vi * 3 + 1]; P[j * 3 + 2] = PV[vi * 3 + 2]; v.fromArray(NV, vi * 3).normalize().toArray(Nn, j * 3); S[j] = sl.getX(vi); if (col) { C[j * 3] = col.getX(vi); C[j * 3 + 1] = col.getY(vi); C[j * 3 + 2] = col.getZ(vi); } }
  // per metre of height, feet on the ground, or hips at the seat
  const hips = s.getObjectByName('Hips')?.getWorldPosition(new THREE.Vector3()).y, y0 = seat && hips != null ? hips - seat * k.h : lo0;
  for (let j = 0; j < cnt; j++) { P[j * 3] /= k.h; P[j * 3 + 1] = (P[j * 3 + 1] - y0) / k.h; P[j * 3 + 2] /= k.h; }
  const hand = s.getObjectByName(bonesOf(s).handL)?.getWorldPosition(new THREE.Vector3()); if (hand) { hand.y -= y0; hand.multiplyScalar(1 / k.h); }
  const head = s.getObjectByName('Head').getWorldPosition(new THREE.Vector3()), rest = k.scene.getObjectByName('Head').getWorldPosition(new THREE.Vector3());
  // dHead: how far the head moved from the rest pose (for the cap), per metre of height, after the feet/seat shift
  const out = { P, N: Nn, S, C, hand, dHead: new THREE.Vector3((head.x - rest.x) / k.h, ((head.y - y0) - (rest.y - k.minY)) / k.h, (head.z - rest.z) / k.h) };
  cache.set(key, out); return out;
}
// one merged, coloured geometry of a standing or sitting person dressed as o (from look()); feet at y = 0, facing +z
export function bakeModel(kit, o, pose = 'stand') {
  if (!POSES[pose]) pose = 'stand';
  const { n, pal, arm } = dress(o), H = HEIGHT[n] * (o.s || 1), p = posed(kit, n, pose, (Math.random() * POSES[pose].length) | 0), cols = palette(...pal), cnt = p.S.length;
  const pos = new Float32Array(cnt * 3), col = new Float32Array(cnt * 3);
  // the copies' vertex colours hold the textures as ratios to the mean skin / hair colour (eyes and shoes as they are)
  for (let j = 0; j < cnt; j++) { pos[j * 3] = p.P[j * 3] * H; pos[j * 3 + 1] = p.P[j * 3 + 1] * H; pos[j * 3 + 2] = p.P[j * 3 + 2] * H; let s = p.S[j]; if (s === 8 && arm) s = 1;
    if (s === 0) { col[j * 3] = p.C[j * 3]; col[j * 3 + 1] = p.C[j * 3 + 1]; col[j * 3 + 2] = p.C[j * 3 + 2]; } else { const c = cols[s], t = s === 1 || s === 4; col[j * 3] = c.r * (t ? p.C[j * 3] : 1); col[j * 3 + 1] = c.g * (t ? p.C[j * 3 + 1] : 1); col[j * 3 + 2] = c.b * (t ? p.C[j * 3 + 2] : 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(p.N), 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const extra = [g];
  if ((pose === 'tea' || pose === 'teasit') && p.hand) extra.push(cupGeo(H).translate(p.hand.x * H, p.hand.y * H + .07, p.hand.z * H + .03)); // the bhaar held up in the fist
  if (pose === 'popcorn' && p.hand) extra.push(tubGeo(H).translate(p.hand.x * H, p.hand.y * H + .05, p.hand.z * H + .05));
  if (o.cap) extra.push(capGeo(kit[n].head, H, o.cap).translate(p.dHead.x * H, p.dHead.y * H, p.dHead.z * H));
  return extra.length > 1 ? merge(extra) : g;
}
