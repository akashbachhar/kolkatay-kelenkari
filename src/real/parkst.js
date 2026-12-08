import * as THREE from 'three';
import { M, PI } from '../kit.js';
import { rmat, lod, post } from './arch.js';

// The Park Street gateway, rebuilt as a cast-iron gantry over the street. Site frame: across the street along x, the street along
// z. Two fluted iron columns on stone bases with collars and lanterns on top, a lattice girder between them with scroll brackets
// at its ends and a cresting over the middle; the street's festoon lights (it's lit for Christmas all winter) sag across under the
// signs and wind up the columns. The two signs are the old site's.

let LT;
const lights = () => LT || (LT = ['#ffd27a', '#ff6a5a', '#7ad0ff', '#9dff8a'].map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.4, roughness: .4 })));

function gantry(k, D) {
  const I = M.iron, S = rmat('sandstone'), L = lights(), X = 10.5;
  for (const s of [-1, 1]) { const x = s * X;
    post(k, x, 0, .4, 0, 8);
    k.add(S, new THREE.BoxGeometry(1, .9, 1), x, .45, 0); k.add(S, new THREE.BoxGeometry(1.15, .15, 1.15), x, .97, 0);
    k.add(I, new THREE.CylinderGeometry(.34, .4, .5, D ? 16 : 8), x, 1.3, 0);
    const sh = new THREE.CylinderGeometry(.2, .26, 6.2, D ? 16 : 8); if (D) { const P = sh.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), f = 1 + .07 * Math.cos(a * 8); P.setX(i, P.getX(i) * f); P.setZ(i, P.getZ(i) * f); } sh.computeVertexNormals(); } // its flutes
    k.add(I, sh, x, 4.65, 0);
    for (const y of [2.2, 4.3]) k.add(I, new THREE.TorusGeometry(.26, .05, 5, D ? 14 : 8).rotateX(PI / 2), x, y, 0);
    k.add(I, new THREE.CylinderGeometry(.42, .24, .5, D ? 16 : 8), x, 8, 0); k.add(I, new THREE.BoxGeometry(.9, .14, .9), x, 8.32, 0);
    // the lantern on top
    k.add(I, new THREE.CylinderGeometry(.1, .14, .7, 8), x, 8.74, 0); k.add(M.lamp, new THREE.CylinderGeometry(.26, .18, .6, D ? 8 : 4), x, 9.4, 0); k.add(I, new THREE.ConeGeometry(.34, .35, D ? 8 : 4), x, 9.88, 0); k.add(I, new THREE.SphereGeometry(.07, 6, 4), x, 10.1, 0);
    // the scroll brackets under the girder's ends
    if (D) for (const r of [.9, .55]) k.add(I, new THREE.TorusGeometry(r, .04, 4, 12, PI / 2).rotateZ(s > 0 ? 0 : PI / 2), x - s * r, 7.8 - r, 0);
    // the festoon wound up the column
    if (D) { const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * PI * 14; pts.push(new THREE.Vector3(x + Math.cos(a) * .3, 1.6 + t * 5.9, Math.sin(a) * .3)); } k.add(L[(s + 1) / 2], new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, .03, 4), 0, 0, 0); }
  }
  // the lattice girder: two chords, the zigzag between, end posts
  for (const y of [7.85, 8.75]) for (const z of [-.12, .12]) k.add(I, new THREE.BoxGeometry(2 * X + .6, .1, .08), 0, y, z);
  const n = 14, dx = 2 * X / n, dl = Math.hypot(dx, .9), a = Math.atan2(.9, dx);
  for (let i = 0; i < n; i++) for (const z of [-.12, .12]) k.add(I, new THREE.BoxGeometry(dl, .06, .05), -X + dx * (i + .5), 8.3, z, 0, 0, i % 2 ? a : -a);
  // the cresting over the middle: an arch of iron and a finial
  if (D) { k.add(I, new THREE.TorusGeometry(1.6, .06, 5, 20, PI), 0, 8.8, 0); k.add(I, new THREE.TorusGeometry(1.1, .04, 4, 16, PI), 0, 8.8, 0); k.add(I, new THREE.ConeGeometry(.12, .7, 6), 0, 10.75, 0); k.add(M.gold, new THREE.SphereGeometry(.14, 8, 6), 0, 10.4, 0); }
  // the festoons across under the signs, both faces
  if (D) for (const z of [-.5, .5]) for (const [y, sag, m] of [[5.6, .5, 0], [5.3, .8, 1]]) { const pts = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector3(-X + 2 * X * t, y - sag * Math.sin(t * PI), z)); }
    const cv = new THREE.CatmullRomCurve3(pts); k.add(M.dark, new THREE.TubeGeometry(cv, 32, .012, 3), 0, 0, 0);
    for (let i = 1; i < 40; i++) { const p = cv.getPoint(i / 40); k.add(L[(i + m) % 4], new THREE.SphereGeometry(.07, 6, 4), p.x, p.y - .06, p.z); } }
}

export function parkStreetGate(k) { lod(k, (kk, D) => gantry(kk, D), 220); }
