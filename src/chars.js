// People from models (stage 5): Quaternius' animated low-poly men and women (CC0; tools/assets.mjs, public/assets/people).
// Each model is one skinned mesh whose parts carry a slot (1 skin, 2 top, 3 bottom, 4 hair; 0 keeps the model's own colour),
// so every person gets the clothes look() picks for the drawn people: a saree colour on the long dress, salwar kameez on the
// tunic and trousers, kurta-pyjama or shirt and trousers on the man, now and then an office suit. Walk, run and idle clips
// are blended by speed and played at the speed the person moves. If the models do not load, the drawn people (human.js) are used.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const HEIGHT = { man: 1.66, suit: 1.68, dress: 1.54, woman: 1.55 }; // metres, before each person's own size (o.s)
const SUIT = ['#2b2f3a', '#3b3b3e', '#4a4038', '#6a6458', '#c9bc9e'];
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;

// once, after loading: the clips by name, each model's height, how fast its walk and run clips move the feet
export function prepPeople(raw) {
  if (!raw) return null;
  const kit = {};
  for (const [n, gl] of Object.entries(raw)) {
    const scene = gl.scene; let mesh = null; scene.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
    const g = mesh.geometry;
    if (g.attributes._slot?.normalized || !(g.attributes._slot?.array instanceof Float32Array)) { // keep the slot a plain number
      const a = g.attributes._slot, f = new Float32Array(a.count); for (let i = 0; i < a.count; i++) f[i] = Math.round(a.getX(i)); g.setAttribute('_slot', new THREE.BufferAttribute(f, 1)); }
    // measure the skinned vertices (the files keep a 100× scale on the mesh and the reverse on the skeleton)
    scene.updateMatrixWorld(true); mesh.skeleton.update(); const box = new THREE.Box3().setFromObject(scene, true), h = box.max.y - box.min.y;
    mesh.computeBoundingSphere(); mesh.boundingSphere.radius *= 1.15; // from the posed vertices (copied to every person), so people off screen are skipped
    const clips = Object.fromEntries(gl.animations.map(c => [c.name, c]));
    // ground speed of a clip: how far a planted foot slides back in one cycle (two steps), in the model's own units
    // (measured on a copy, so the model itself stays in its rest pose)
    const speed = c => { if (!c) return 1; const s = clone(scene), m = new THREE.AnimationMixer(s); m.clipAction(c).play(); const foot = s.getObjectByName('FootL') || s.getObjectByName('LowerLegL') /* three.js drops the dots from bone names */, v = new THREE.Vector3(); let lo = 1e9, hi = -1e9;
      for (let i = 0; i <= 40; i++) { m.setTime(c.duration * i / 40); s.updateMatrixWorld(true); foot.getWorldPosition(v); lo = Math.min(lo, v.z); hi = Math.max(hi, v.z); }
      m.stopAllAction(); return 2 * (hi - lo) / c.duration; };
    kit[n] = { scene, clips, h, minY: box.min.y, vWalk: speed(clips.walk) / h, vRun: speed(clips.run) / h }; // per metre of height
  }
  return kit;
}

function material(pal) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
  m.onBeforeCompile = sh => {
    sh.uniforms.kPal = { value: pal };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float _slot; varying float vSlot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlot = _slot;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 kPal[5]; varying float vSlot;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ int ks = int(vSlot + .5); if (ks > 0) diffuseColor.rgb = kPal[ks]; }');
  };
  m.customProgramCacheKey = () => 'kkperson';
  return m;
}

// a person dressed as o (from look()); the same shape as makeFigure's rig where people.js uses it: g, ph, and animate()
export function makePerson(kit, o, lite) {
  const R = Math.random, n = o.woman ? (o.salwar ? 'woman' : 'dress') : (!o.kurta && R() < .18 ? 'suit' : 'man'), k = kit[n];
  const top = n === 'suit' ? SUIT[(R() * SUIT.length) | 0] : o.top, bottom = n === 'suit' ? (R() < .6 ? '#2a2a2e' : top) : n === 'dress' ? o.top : o.bottom;
  const pal = [new THREE.Color(), new THREE.Color(o.skin), new THREE.Color(top), new THREE.Color(bottom || '#2b2b30'), new THREE.Color(o.hair)];
  const root = clone(k.scene), mat = material(pal), H = HEIGHT[n] * (o.s || 1), sc = H / k.h;
  root.traverse(m => { if (m.isSkinnedMesh) { m.material = mat; m.castShadow = !lite; m.receiveShadow = true; } });
  root.scale.multiplyScalar(sc); root.position.y = -k.minY * sc;
  const g = new THREE.Group(); g.add(root);
  const mixer = new THREE.AnimationMixer(root), A = {};
  for (const c of ['idle', 'walk', 'run']) if (k.clips[c]) { A[c] = mixer.clipAction(k.clips[c]).play(); A[c].time = R() * k.clips[c].duration; A[c].setEffectiveWeight(c === 'idle' ? 1 : 0); }
  const vW = k.vWalk * H, vR = k.vRun * H;
  const r = { g, mixer, model: n, ph: 0, t: 0, mat,
    anim(sp, dt) {
      const run = A.run ? cl((sp - 2.4) / 1.4) : 0, on = cl(sp / .45), walk = on * (1 - run);
      if (A.walk) { A.walk.setEffectiveWeight(walk); A.walk.timeScale = cl(sp / vW, .45, 2.2); }
      if (A.run) { A.run.setEffectiveWeight(run); A.run.timeScale = cl(sp / vR, .5, 2); }
      if (A.idle) A.idle.setEffectiveWeight(1 - on);
      r.ph += dt * sp * 4.4; r.t += dt; mixer.update(dt);
    } };
  return r;
}
