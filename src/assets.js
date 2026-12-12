// Real (CC0) assets from public/assets, made by tools/assets.mjs; see public/assets/CREDITS.md.
// Everything here is optional: if a file fails to load, the game keeps its painted textures.
import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const ASSETS = import.meta.env.BASE_URL + 'assets/';
let ktx = null;
const loader = renderer => ktx || (ktx = new KTX2Loader().setTranscoderPath(ASSETS + 'basis/').detectSupport(renderer));

// ground and wall surfaces: one tile of each is this many metres across (from Poly Haven's measurements)
export const TILE = { asphalt: 3, paving: 1.83, ground: 2.51, grass: 2, ghat: 2, plaster: 1.8, brick: 2.5, redox: 2, tin: 2, marble: 1.5, sandstone: 3, tiles: 4 };
// 1k colour, 512 normal map, 1k roughness, phones too (the whole set is a few MB to download and ~25 MB on the card;
// the relief and the wet/dry sheen are much of what makes the ground and walls look real)
export async function loadSurfaces(renderer, lite) {
  const L = loader(renderer), one = async (n, k, r) => { const t = await L.loadAsync(`${ASSETS}tex/${n}_${k}_${r}.ktx2`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  try {
    const out = {};
    await Promise.all(Object.keys(TILE).map(async n => {
      const [map, normalMap, roughnessMap] = await Promise.all([one(n, 'col', '1k'), one(n, 'nrm', '512'), one(n, 'rgh', '1k')]);
      out[n] = { map, normalMap, roughnessMap };
    }));
    return out;
  } catch (e) { console.warn('ground and wall textures not loaded, using the painted ones', e); return null; }
}
// street props (stage 4): one small GLB holding every model's mesh, and a colour map for each (512 desktop, 256 phone)
export async function loadProps(renderer, lite) {
  const L = loader(renderer), r = lite ? 256 : 512;
  try {
    const { scene } = await new GLTFLoader().loadAsync(ASSETS + 'props/props.glb'), out = {};
    await Promise.all(scene.children.filter(n => n.isMesh).map(async n => { const map = await L.loadAsync(`${ASSETS}props/${n.name}_${r}.ktx2`); map.anisotropy = 4; out[n.name] = { geo: n.geometry, map }; }));
    return out;
  } catch (e) { console.warn('street props not loaded, the footpaths stay bare', e); return null; }
}
// people (stage 5): Quaternius' animated men and women, one skinned mesh each, compressed with meshopt
export async function loadPeople() {
  try {
    const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), out = {};
    // the four walkers, their low-poly copies for the standing crowd (`man_lo`…), and the protagonist (`hero`)
    await Promise.all(['man', 'suit', 'dress', 'woman', 'man_lo', 'suit_lo', 'dress_lo', 'woman_lo', 'hero'].map(async n => { out[n] = await L.loadAsync(`${ASSETS}people/${n}.glb`); }));
    return out;
  } catch (e) { console.warn('people models not loaded, using the drawn ones', e); return null; }
}
export const doneLoading = () => { ktx?.dispose(); ktx = null; }; // frees the decoder's workers once everything is in
