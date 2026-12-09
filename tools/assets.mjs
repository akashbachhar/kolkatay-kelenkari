// Fetches CC0 assets and converts them for the game. Run from this folder:
//   npm install, then  node assets.mjs [job ...]   (no job = all jobs)
// Downloads are cached in tools/.cache (not committed); results go to public/assets, credits to public/assets/CREDITS.md.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(HERE, '.cache'), OUT = path.join(HERE, '..', 'public', 'assets');
const UA = { 'User-Agent': 'kolkatay-kelenkari-asset-tools/1.0' };
const credits = new Map(); // file -> [source url, licence, note]
const credit = (file, url, note = '', licence = 'CC0 1.0') => credits.set(file, [url, licence, note]);

async function get(url, file) { // download once into the cache
  const p = path.join(CACHE, file); try { await fs.access(p); return p; } catch { }
  await fs.mkdir(path.dirname(p), { recursive: true });
  const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${r.status} ${url}`);
  await fs.writeFile(p, Buffer.from(await r.arrayBuffer())); console.log('  downloaded', file); return p;
}
const json = async url => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); };
const put = async (rel, buf) => { const p = path.join(OUT, rel); await fs.mkdir(path.dirname(p), { recursive: true }); await fs.writeFile(p, buf); console.log(`  wrote ${rel} (${(buf.length / 1024).toFixed(0)} KB)`); };

// ── Radiance .hdr (RGBE) read / write, enough for Poly Haven files
function readHDR(buf) {
  let i = 0; const line = () => { let s = ''; while (buf[i] !== 10) s += String.fromCharCode(buf[i++]); i++; return s; };
  for (let l = line(); l !== ''; l = line()); // header
  const [, H, , W] = line().split(' ').map(Number), px = new Float32Array(W * H * 3), sl = new Uint8Array(W * 4);
  for (let y = 0; y < H; y++) {
    if (buf[i] === 2 && buf[i + 1] === 2 && !(buf[i + 2] & 128)) { i += 4; // new-style run-length encoding, one channel at a time
      for (let c = 0; c < 4; c++) for (let x = 0; x < W;) { let n = buf[i++]; if (n > 128) { n -= 128; const v = buf[i++]; while (n--) sl[(x++) * 4 + c] = v; } else while (n--) sl[(x++) * 4 + c] = buf[i++]; } }
    else { sl.set(buf.subarray(i, i + W * 4)); i += W * 4; }
    for (let x = 0; x < W; x++) { const e = sl[x * 4 + 3], f = e ? Math.pow(2, e - 136) : 0, o = (y * W + x) * 3; px[o] = sl[x * 4] * f; px[o + 1] = sl[x * 4 + 1] * f; px[o + 2] = sl[x * 4 + 2] * f; }
  }
  return { W, H, px };
}
function writeHDR({ W, H, px }) {
  const parts = [Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`)], sl = new Uint8Array(W * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) { const o = (y * W + x) * 3, m = Math.max(px[o], px[o + 1], px[o + 2]); if (m < 1e-32) { sl.fill(0, x * 4, x * 4 + 4); continue; }
      const e = Math.ceil(Math.log2(m) + 1e-9), f = 256 / Math.pow(2, e); sl[x * 4] = Math.min(255, px[o] * f); sl[x * 4 + 1] = Math.min(255, px[o + 1] * f); sl[x * 4 + 2] = Math.min(255, px[o + 2] * f); sl[x * 4 + 3] = e + 128; }
    const out = [2, 2, W >> 8, W & 255];
    for (let c = 0; c < 4; c++) for (let x = 0; x < W;) { // runs of 3+ equal bytes, otherwise literal stretches
      let r = 1; while (x + r < W && r < 127 && sl[(x + r) * 4 + c] === sl[x * 4 + c]) r++;
      if (r >= 3) { out.push(128 + r, sl[x * 4 + c]); x += r; continue; }
      let n = 0; while (x + n < W && n < 128) { if (x + n + 2 < W && sl[(x + n) * 4 + c] === sl[(x + n + 1) * 4 + c] && sl[(x + n) * 4 + c] === sl[(x + n + 2) * 4 + c]) break; n++; }
      out.push(n); for (let k = 0; k < n; k++) out.push(sl[(x + k) * 4 + c]); x += n;
    }
    parts.push(Buffer.from(out));
  }
  return Buffer.concat(parts);
}
const half = ({ W, H, px }) => { const w = W >> 1, h = H >> 1, o = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) o[(y * w + x) * 3 + c] = (px[((2 * y) * W + 2 * x) * 3 + c] + px[((2 * y) * W + 2 * x + 1) * 3 + c] + px[((2 * y + 1) * W + 2 * x) * 3 + c] + px[((2 * y + 1) * W + 2 * x + 1) * 3 + c]) / 4;
  return { W: w, H: h, px: o }; };

// ── KTX2 (Basis Universal) textures: colour as ETC1S in sRGB, roughness as ETC1S linear, normal maps as UASTC (sharper) with zstd
import sharp from 'sharp';
import { encodeToKTX2 } from 'ktx2-encoder';
const decode = async b => { const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };
const KIND = {
  col: { isUASTC: false, qualityLevel: 160, compressionLevel: 2, isPerceptual: true, isSetKTX2SRGBTransferFunc: true },
  rgh: { isUASTC: false, qualityLevel: 128, compressionLevel: 2, isPerceptual: false, isSetKTX2SRGBTransferFunc: false },
  nrm: { isUASTC: true, isNormalMap: true, needSupercompression: true, enableRDO: true, rdoQualityLevel: 1.5, isPerceptual: false, isSetKTX2SRGBTransferFunc: false },
};
async function ktx2(src, kind, size) {
  const png = await sharp(src).resize(size, size, { fit: 'fill' }).png().toBuffer();
  return Buffer.from(await encodeToKTX2(png, { ...KIND[kind], generateMipmap: true, imageDecoder: decode }));
}
// a Poly Haven texture set: 1k colour, normal (OpenGL) and roughness for desktops; 512 colour only for phones
async function phSet(id, name, note) {
  const f = await json(`https://api.polyhaven.com/files/${id}`), info = await json(`https://api.polyhaven.com/info/${id}`);
  const src = { col: f.Diffuse['1k'].jpg.url, nrm: f.nor_gl['1k'].png.url, rgh: f.Rough['1k'].jpg.url }, by = Object.keys(info.authors).join(', '), m = (info.dimensions[0] / 1000).toFixed(2);
  for (const [k, url] of Object.entries(src)) {
    const p = await get(url, `tex/${id}_${k}_1k${path.extname(url)}`);
    const r = k === 'nrm' ? 512 : 1024, rn = r === 512 ? '512' : '1k'; // normal maps at 512: UASTC hardly shrinks with RDO here, and 512 is plenty for ground
    await put(`tex/${name}_${k}_${rn}.ktx2`, await ktx2(p, k, r)); credit(`tex/${name}_${k}_${rn}.ktx2`, `https://polyhaven.com/a/${id}`, `"${info.name}" by ${by}; ${m} m tile; ${note}`);
    if (k === 'col') { await put(`tex/${name}_col_512.ktx2`, await ktx2(p, k, 512)); credit(`tex/${name}_col_512.ktx2`, `https://polyhaven.com/a/${id}`, `"${info.name}" by ${by}; ${m} m tile; ${note}; phone size`); }
  }
  console.log(`  ${name}: one tile is ${m} m`);
}

// ── street props (stage 4): Poly Haven models, each joined into one mesh, simplified to a few hundred triangles and written
// together into one plain GLB (position, normal, uv; no textures inside). Each model's colour map becomes its own KTX2,
// 512 for desktops, 256 for phones. The game puts its own material on them.
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { flatten, join, weld, simplify, dedup, prune, resample, meshopt, transformPrimitive } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
// [Poly Haven id, name in the game, triangles to aim for, what it is in the game, how far the shape may change (fraction of its size)]
const PROPS = [
  ['plastic_monobloc_chair_01', 'chair', 500, 'plastic chairs at tea stalls'],
  ['painted_wooden_bench', 'bench', 700, 'the wooden benches of a roadside adda'],
  ['painted_wooden_stool', 'stool', 700, 'stools outside shops'],
  ['plastic_crate_02', 'crate', 500, 'stacked plastic crates of shop stock', .08],
  ['wooden_crate_02', 'wcrate', 300, 'wooden crates'],
  ['cement_bag', 'sack', 300, 'sacks piled outside shops'],
  ['trashbag', 'bag', 400, 'rubbish bags on the footpath'],
  ['old_tyre', 'tyre', 500, 'an old tyre'],
  ['barrel_03', 'drum', 500, 'oil drums'],
  ['planter_pot_clay', 'pot', 400, 'clay pots'],
  ['utility_box_01', 'ubox', 300, 'electric boxes on house walls'],
];
async function phModel(id) { // the 1k glTF and every file it needs, into the cache
  const f = await json(`https://api.polyhaven.com/files/${id}`), g = f.gltf['1k'].gltf;
  const main = await get(g.url, `models/${id}/${path.basename(g.url)}`);
  for (const [rel, v] of Object.entries(g.include || {})) await get(v.url, `models/${id}/${rel}`);
  return main;
}
// ── people (stage 5): Quaternius' animated low-poly men and women (CC0, from poly.pizza), all on the same 31-bone skeleton.
// Each model's parts are joined into one skinned mesh (one draw call a person) with each part's colour in COLOR_0 and its
// kind in _SLOT (1 skin, 2 top, 3 bottom, 4 hair, 0 keep: eyes, shoes, details), so the game can dress each person
// in its own colours. Only the walk, run and idle clips are kept.
// [poly.pizza id, file uuid, name in the game, title, what bare legs become: 3 trousers (the man's shorts made long), 2 the dress (a full-length saree)]
const PEOPLE = [
  ['HMnuH5geEG', '3746be88-6799-4817-929b-6bc067c47caa', 'man', 'Man', 3],
  ['mQnGoME1ez', '66b57880-bcb0-479a-8d72-5c3e88afaa39', 'suit', 'Man in Suit'],
  ['zMyPlQXBzq', 'a642af96-e239-4c5f-b50d-7661ff51deec', 'dress', 'Woman in Dress', 2],
  ['jpKRgGDxhk', '51d5abdd-bb87-4b8d-9967-21738ffb8437', 'woman', 'Woman Casual'],
];
const slotOf = n => /skin/i.test(n) ? 1 : /shirt|dress|jacket/i.test(n) ? 2 : /pant/i.test(n) ? 3 : /hair/i.test(n) ? 4 : 0;
// the clips each walker keeps; the standing crowd is posed from frames of these on the low-poly copies (same bones, so those carry no clips)
const KEEP = ['walk', 'run', 'idle', 'punch', 'swordslash', 'sitting'], KEEP_LO = [];
// the protagonist (stage 6): Quaternius' "Business Man" (CC0), a suit jacket over a shirt and tie, on the 62-bone skeleton with
// punches, kicks and a hit reaction. Parts carry slots the game colours: 1 skin, 2 jacket, 3 trousers, 4 hair, 5 shirt, 6 tie
const HERO = ['JFrLIKqvCH', 'e599abbe-7d73-488c-9d7e-3ead281e705c', 'hero', 'Business Man'];
const heroSlot = (m, part) => /skin/i.test(m) ? 1 : /suit/i.test(m) ? (/legs/i.test(part) ? 3 : 2) : /hair|eyebrow/i.test(m) ? 4 : /white/i.test(m) ? 5 : /tie/i.test(m) ? 6 : 0;
const HERO_KEEP = ['idle', 'idle_neutral', 'walk', 'run', 'punch_left', 'punch_right', 'kick_right', 'hitrecieve', 'death', 'interact'];
// join every skinned part of a model into one primitive (one draw call), with each part's colour in COLOR_0 and its slot in _SLOT.
// Parts may sit on separate skins over the same bones: their joint numbers are mapped onto the first skin's
function joinSkinned(doc, name, slot, legs = 0) {
  const root = doc.getRoot(), nodes = root.listNodes().filter(n => n.getMesh() && n.getSkin()), skin = nodes[0].getSkin(), J0 = skin.listJoints();
  const P = [], N = [], J = [], Wt = [], C = [], S = [], I = []; let base = 0, tris = 0;
  for (const n of nodes) {
    const js = n.getSkin().listJoints(), map = js.map(j => { const k = J0.indexOf(j) >= 0 ? J0.indexOf(j) : J0.findIndex(q => q.getName() === j.getName()); if (k < 0) throw new Error(`${name}: bone ${j.getName()} not on the first skin`); return k; });
    if (n.getMatrix().some((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) > 1e-5)) console.log(`  note: ${name} part ${n.getName()} has its own transform`);
    for (const p of n.getMesh().listPrimitives()) {
      const m = p.getMaterial(), col = m.getBaseColorFactor(), sl = slot(m.getName(), n.getName()), pa = p.getAttribute('POSITION'), na = p.getAttribute('NORMAL'), ja = p.getAttribute('JOINTS_0'), wa = p.getAttribute('WEIGHTS_0'), ix = p.getIndices(), cnt = pa.getCount();
      for (let i = 0; i < cnt; i++) { P.push(...pa.getElement(i, [])); N.push(...na.getElement(i, [])); J.push(...ja.getElement(i, []).map(j => map[j])); Wt.push(...wa.getElement(i, [])); C.push(col[0], col[1], col[2]); S.push(sl); }
      const k = ix ? ix.getCount() : cnt; for (let i = 0; i < k; i++) I.push(base + (ix ? ix.getScalar(i) : i)); base += cnt; tris += k / 3;
    }
  }
  if (legs) { // bare legs (skin below the knee-length hem) take the trousers' or the dress's colour. Up is whichever of y, z is taller
    const ext = [0, 1, 2].map(c => { let lo = 1e9, hi = -1e9; for (let i = c; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } return [lo, hi]; }), up = ext[2][1] - ext[2][0] > ext[1][1] - ext[1][0] ? 2 : 1, [lo, hi] = ext[up];
    for (let i = 0; i < S.length; i++) if (S[i] === 1 && P[i * 3 + up] < lo + (hi - lo) * .47) S[i] = legs; }
  const buf = root.listBuffers()[0], acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
  const pr = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N)))
    .setAttribute('JOINTS_0', acc('VEC4', new Uint16Array(J))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(Wt)))
    .setAttribute('COLOR_0', acc('VEC3', new Float32Array(C))).setAttribute('_SLOT', acc('SCALAR', new Float32Array(S))).setIndices(acc('SCALAR', new Uint16Array(I)));
  const mesh = doc.createMesh(name).addPrimitive(pr), mat = doc.createMaterial(name).setRoughnessFactor(.8); pr.setMaterial(mat);
  nodes[0].setMesh(mesh).setName(name); for (const n of nodes.slice(1)) n.dispose();
  for (const t of root.listTextures()) t.dispose();
  return tris;
}
const clipName = a => a.getName().replace(/^.*\|/, '').replace(/^(Man|Female)_/, '').toLowerCase();
const keepClips = (doc, keep) => { for (const a of doc.getRoot().listAnimations()) { const k = clipName(a); if (keep.includes(k)) a.setName(k); else { for (const s of a.listSamplers()) s.dispose(); /* their keyframe accessors can be shared with kept clips: prune() drops the orphans */ for (const c of a.listChannels()) c.dispose(); a.dispose(); } } };
const JOBS = {
  async people() {
    await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
    for (const [pid, uuid, name, title, legs = 0] of [...PEOPLE, HERO]) {
      const hero = name === 'hero', doc = await io.read(await get(`https://static.poly.pizza/${uuid}.glb`, `people/${pid}.glb`)), root = doc.getRoot();
      const tris = joinSkinned(doc, name, hero ? heroSlot : slotOf, legs);
      await doc.transform(prune(), prune(), weld(), dedup());
      // the standing crowd (hundreds of people baked into district meshes) is posed from a lighter copy of each model
      if (!hero) {
        const lo = await io.readBinary(await io.writeBinary(doc)); keepClips(lo, KEEP_LO);
        // the models are flat-shaded (every face its own vertices), so drop the normals and weld by position, or nothing can collapse; the game makes flat normals again
        for (const p of lo.getRoot().listMeshes()[0].listPrimitives()) p.setAttribute('NORMAL', null);
        await lo.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: .5, error: .02, lockBorder: false }), resample({ tolerance: 2e-4 }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
        const lt = lo.getRoot().listMeshes()[0].listPrimitives()[0].getIndices().getCount() / 3;
        await put(`people/${name}_lo.glb`, Buffer.from(await io.writeBinary(lo)));
        credit(`people/${name}_lo.glb`, `https://poly.pizza/m/${pid}`, `"${title}" by Quaternius; simplified to ${lt} triangles for the standing crowd`);
        console.log(`  ${name}_lo: ${lt} triangles`);
      }
      keepClips(doc, hero ? HERO_KEEP : KEEP);
      await doc.transform(resample({ tolerance: 2e-4 }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); // EXT_meshopt_compression: the game decodes it
      const anims = root.listAnimations().map(a => a.getName());
      await put(`people/${name}.glb`, Buffer.from(await io.writeBinary(doc)));
      credit(`people/${name}.glb`, `https://poly.pizza/m/${pid}`, `"${title}" by Quaternius; parts joined into one mesh, recoloured in the game; clips: ${anims.join(', ')}`);
      console.log(`  ${name}: ${tris} triangles, ${root.listSkins()[0].listJoints().length} bones, clips ${anims.join(', ')}`);
    }
  },
  // stage 7: realistic people (Universal Base Characters + mocap clips); replaces the files the people job writes
  async people2() { const { people2 } = await import('./people2.mjs'); await people2({ get, put, credit, ktx2, CACHE }); },
  async props() {
    await MeshoptSimplifier.ready;
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), out = new Document(), buf = out.createBuffer(), scene = out.createScene();
    for (const [id, name, aim, note, err = .02] of PROPS) {
      const doc = await io.read(await phModel(id)), info = await json(`https://api.polyhaven.com/info/${id}`), by = Object.keys(info.authors).join(', ');
      await doc.transform(flatten(), dedup(), prune());
      // bake each node's transform into its primitives, so all parts sit where the model has them
      const root = doc.getRoot(), parts = [];
      for (const n of root.listNodes()) { const me = n.getMesh(); if (!me) continue; const m = n.getWorldMatrix(); for (const p of me.listPrimitives()) { transformPrimitive(p, m); parts.push(p); } }
      const mats = new Set(parts.map(p => p.getMaterial())), tex = [...mats].map(m => m?.getBaseColorTexture()).find(Boolean);
      // gather every part into one triangle list (one material in the game)
      const P = [], N = [], U = [];
      for (const p of parts) { const pa = p.getAttribute('POSITION'), na = p.getAttribute('NORMAL'), ua = p.getAttribute('TEXCOORD_0'), ix = p.getIndices(), n = ix ? ix.getCount() : pa.getCount();
        for (let i = 0; i < n; i++) { const k = ix ? ix.getScalar(i) : i; P.push(...pa.getElement(k, [])); N.push(...(na ? na.getElement(k, []) : [0, 1, 0])); U.push(...(ua ? ua.getElement(k, []) : [0, 0])); } }
      const d2 = new Document(), b2 = d2.createBuffer(), pr = d2.createPrimitive()
        .setAttribute('POSITION', d2.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(b2))
        .setAttribute('NORMAL', d2.createAccessor().setType('VEC3').setArray(new Float32Array(N)).setBuffer(b2))
        .setAttribute('TEXCOORD_0', d2.createAccessor().setType('VEC2').setArray(new Float32Array(U)).setBuffer(b2));
      d2.createScene().addChild(d2.createNode(name).setMesh(d2.createMesh(name).addPrimitive(pr)));
      const t0 = P.length / 9;
      await d2.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, aim / t0), error: err, lockBorder: false }));
      const sp = d2.getRoot().listMeshes()[0].listPrimitives()[0], t1 = sp.getIndices().getCount() / 3;
      // copy the simplified mesh into the shared file, resting on the ground (y = 0) and centred
      const a = sp.getAttribute('POSITION').getArray(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < a.length; i += 3) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], a[i + c]); hi[c] = Math.max(hi[c], a[i + c]); }
      const pos = new Float32Array(a); for (let i = 0; i < pos.length; i += 3) { pos[i] -= (lo[0] + hi[0]) / 2; pos[i + 1] -= lo[1]; pos[i + 2] -= (lo[2] + hi[2]) / 2; }
      const acc = (type, arr) => out.createAccessor().setType(type).setArray(arr).setBuffer(buf);
      const p3 = out.createPrimitive().setAttribute('POSITION', acc('VEC3', pos)).setAttribute('NORMAL', acc('VEC3', new Float32Array(sp.getAttribute('NORMAL').getArray())))
        .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(sp.getAttribute('TEXCOORD_0').getArray()))).setIndices(acc('SCALAR', new Uint16Array(sp.getIndices().getArray())));
      scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(p3)));
      console.log(`  ${name}: ${t0} → ${t1} triangles, ${(hi[0] - lo[0]).toFixed(2)} × ${(hi[1] - lo[1]).toFixed(2)} × ${(hi[2] - lo[2]).toFixed(2)} m, ${mats.size} material(s)`);
      if (tex) for (const r of [512, 256]) { await put(`props/${name}_${r}.ktx2`, await ktx2(Buffer.from(tex.getImage()), 'col', r)); credit(`props/${name}_${r}.ktx2`, `https://polyhaven.com/a/${id}`, `"${info.name}" by ${by}; colour map, ${r}px; ${note}`); }
      credit('props/props.glb', 'https://polyhaven.com/models', 'street props, simplified: ' + PROPS.map(p => `${p[1]} = "${p[0]}"`).join(', '));
    }
    await put('props/props.glb', Buffer.from(await io.writeBinary(out)));
  },
  // the decoder three.js needs to read .ktx2 files, copied from the three package (MIT licence)
  async basis() {
    const dir = path.join(HERE, '..', 'node_modules', 'three', 'examples', 'jsm', 'libs', 'basis');
    for (const f of ['basis_transcoder.js', 'basis_transcoder.wasm']) { await put(`basis/${f}`, await fs.readFile(path.join(dir, f))); credit(`basis/${f}`, 'https://github.com/mrdoob/three.js/tree/r170/examples/jsm/libs/basis', 'KTX2 transcoder shipped with three.js', 'Apache-2.0 (Basis Universal)'); }
  },
  // Stage 2: ground surfaces
  async ground() {
    await phSet('asphalt_02', 'asphalt', 'roads');
    await phSet('concrete_tiles_02', 'paving', 'footpaths');
    await phSet('grass_ground', 'ground', 'open ground and river bank');
    await phSet('leafy_grass', 'grass', 'the Maidan and lawns');
    await phSet('stone_pavers', 'ghat', 'ghat steps and the embankment wall');
  },
  // Stage 3: building materials. Painted houses keep their own colours: the plaster set adds its relief, grain and stains on top
  async walls() {
    await phSet('worn_plaster_wall', 'plaster', 'weathered plaster under the painted houses and landmark walls');
    await phSet('red_bricks_04', 'brick', 'exposed brick');
    await phSet('red_plaster_weathered', 'redox', 'red-oxide plinths and floors');
    await phSet('rusty_corrugated_iron', 'tin', 'tin sheds and roofs');
  },
  // Stage 5: the landmarks' own materials (src/real/): Makrana-like white marble, sandstone
  // blocks for plinths and steps, clay roof tiles
  async landmarks() {
    await phSet('marble_01', 'marble', 'white marble: the Victoria Memorial, the Marble Palace');
    await phSet('large_sandstone_blocks', 'sandstone', 'sandstone blocks: plinths and steps');
    await phSet('clay_roof_tiles', 'tiles', 'clay roof tiles');
  },
  // Stage 1: an evening sky for reflections and ambient light
  async hdri() {
    const id = 'venice_sunset', f = await json(`https://api.polyhaven.com/files/${id}`), url = f.hdri['1k'].hdr.url;
    const img = readHDR(await fs.readFile(await get(url, `hdri/${id}_1k.hdr`)));
    // where the sun is in the picture (brightest pixel), so the game can turn the sky to match its own sun
    let b = 0, bi = 0; for (let k = 0; k < img.W * img.H; k++) { const v = img.px[k * 3] + img.px[k * 3 + 1] + img.px[k * 3 + 2]; if (v > b) { b = v; bi = k; } }
    const sunU = (bi % img.W + .5) / img.W, sunV = (Math.floor(bi / img.W) + .5) / img.H;
    // the game has its own sun light: cap the disc so it is not counted twice, but keep it bright enough for a highlight
    const CAP = 40; for (let k = 0; k < img.px.length; k++) img.px[k] = Math.min(img.px[k], CAP);
    await put('hdri/evening_1k.hdr', writeHDR(img)); await put('hdri/evening_512.hdr', writeHDR(half(img)));
    await put('hdri/evening.json', Buffer.from(JSON.stringify({ id, sunU: +sunU.toFixed(4), sunV: +sunV.toFixed(4), cap: CAP })));
    const info = await json(`https://api.polyhaven.com/info/${id}`), by = Object.keys(info.authors).join(', ');
    for (const r of ['1k', '512']) credit(`hdri/evening_${r}.hdr`, `https://polyhaven.com/a/${id}`, `"${info.name}" by ${by}; ${r === '1k' ? '1k file' : 'reduced from the 1k file'}, sun capped at ${CAP}`);
    console.log(`  sun at u=${sunU.toFixed(3)} v=${sunV.toFixed(3)}, peak ${b.toFixed(0)}`);
  },
};

async function writeCredits() { // merge with what is already listed, so jobs can run one at a time
  const p = path.join(OUT, 'CREDITS.md'); let old = ''; try { old = await fs.readFile(p, 'utf8'); } catch { }
  const rows = new Map(); for (const m of old.matchAll(/^\| `([^`]+)` \| (.*?) \| (.*?) \| (.*?) \|$/gm)) rows.set(m[1], [m[2], m[3], m[4]]);
  for (const [f, v] of credits) rows.set(f, v);
  for (const f of [...rows.keys()]) try { await fs.access(path.join(OUT, f)); } catch { rows.delete(f); } // forget files no longer made
  const body = [...rows].sort().map(([f, [u, l, n]]) => `| \`${f}\` | ${u} | ${l} | ${n} |`).join('\n');
  await fs.writeFile(p, `# Asset credits\n\nEvery sky, texture and model in this folder comes from a CC0 (public domain) source and was converted by \`tools/assets.mjs\`.\nCC0 needs no attribution; it is listed here so the source of each file is clear. The \`basis/\` decoder is program code\ncopied from three.js (Basis Universal, Apache-2.0).\n\n| File | Source | Licence | Notes |\n|---|---|---|---|\n${body}\n`);
}

const want = process.argv.slice(2); for (const j of want.length ? want : Object.keys(JOBS)) { console.log(j); await JOBS[j](); }
await writeCredits();
