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

const JOBS = {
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
