import * as THREE from 'three';
import { M, PI, canvas } from '../kit.js';
import { rmat } from './arch.js';

// Howrah Bridge (Rabindra Setu, 1943), rebuilt: a cantilever bridge of riveted steel K-trusses, in the game's shortened length
// (295 m, the real one 705). Site frame: x along the bridge from the Kolkata portal (0) over the river, the trusses at z = ±7.5,
// the road between them at y 0, the footpaths outside. Anchor arms 0–45 and 250–295, the towers at 45 and 250 rising to 62 m,
// the cantilever arms falling from the towers' tops to the hinges at 109 and 186, the suspended span humped between them.
// Every member is built up as the real ones are: solid plate webs, and on the faces you see from the road and the river, lattice
// lacing (an alpha-tested texture, which casts patterned shadows) over a dark inside. Gusset plates at the joints, sway and lateral
// bracing overhead, the towers' latticed legs with portal girders and X bracing, red aircraft lights, lamps along the road.

let LAT = null, INS = null, RED = null;
function lattice() { // diagonal lacing bars crossing between two edge angles, rivets along the angles; one tile is 4 member widths long
  if (LAT) return LAT;
  const [c, g] = canvas(64, 256); g.clearRect(0, 0, 64, 256); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 9, 256); g.fillRect(55, 0, 9, 256);
  g.strokeStyle = '#ffffff'; g.lineWidth = 7; for (let y = -64; y < 320; y += 64) { g.beginPath(); g.moveTo(4, y); g.lineTo(60, y + 64); g.moveTo(60, y); g.lineTo(4, y + 64); g.stroke(); }
  g.fillStyle = '#7d8386'; for (let y = 4; y < 256; y += 16) for (const x of [4.5, 59.5]) { g.beginPath(); g.arc(x, y, 1.7, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return LAT = new THREE.MeshStandardMaterial({ map: t, color: '#959da0', metalness: .2, roughness: .62, alphaTest: .5, side: THREE.DoubleSide });
}
const inside = () => INS ||= new THREE.MeshStandardMaterial({ color: '#4a5154', metalness: .15, roughness: .8, side: THREE.DoubleSide });
const red = () => RED ||= new THREE.MeshStandardMaterial({ color: '#ff2a1a', emissive: '#ff2a1a', emissiveIntensity: 3 });

const UP = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), A = new THREE.Vector3(), Bv = new THREE.Vector3(), C = new THREE.Vector3(), dir = new THREE.Vector3();
// a member from a to b: w its depth in the truss's plane, d its width across it. laced: two plate webs, lacing on the other two faces
function member(k, a, b, w, d, laced = false) {
  A.set(...a); Bv.set(...b); const L = A.distanceTo(Bv); dir.subVectors(Bv, A).normalize(); q.setFromUnitVectors(UP, dir); C.addVectors(A, Bv).multiplyScalar(.5);
  const put = (mat, g) => { g.applyQuaternion(q); k.add(mat, g, C.x, C.y, C.z); };
  if (!laced) return put(rmat('steel'), new THREE.BoxGeometry(w, L, d));
  for (const s of [-1, 1]) put(rmat('steel'), new THREE.BoxGeometry(.1, L, d).translate(s * (w / 2 - .05), 0, 0));
  for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(w - .02, L), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * L / (4 * w)); put(lattice(), g.translate(0, 0, s * d / 2)); }
  put(inside(), new THREE.PlaneGeometry(w - .2, L));
}
const gusset = (k, x, y, z, s = 1.7) => { for (const o of [-.6, .6]) k.add(rmat('steel'), new THREE.BoxGeometry(s, s, .04), x, y, z + o); };

export function howrahBridge(k, B) {
  const Z = 7.5, yb = .95, A1 = 45, A2 = 250, J1 = 109, MID = 147.5;
  // the top chord's height: anchor arms rising to the towers, cantilever arms falling to the hinges, the suspended span humped
  const h = a => { if (a > MID) return h(2 * MID - a); if (a <= A1) return 14 + 46 * Math.pow(a / A1, 1.15);
    if (a <= J1) { const t = (a - A1) / (J1 - A1); return 60 - 38 * t - 5 * t * (1 - t); } return 22 + 8 * Math.sin((a - J1) / (MID - J1) * PI / 2); };
  const nodes = []; for (let i = 0; i < 4; i++) nodes.push(i * 11.25); for (let i = 0; i < 6; i++) nodes.push(A1 + i * 64 / 6);
  for (let i = 0; i < 8; i++) nodes.push(J1 + i * 77 / 8); for (let i = 0; i < 6; i++) nodes.push(186 + i * 64 / 6); for (let i = 0; i <= 4; i++) nodes.push(A2 + i * 11.25);
  // the K's point goes away from the towers on the arms, towards the middle on the suspended span
  const far = a => a > J1 && a < 186 ? 1000 - Math.abs(a - MID) : Math.min(Math.abs(a - A1), Math.abs(a - A2));
  nodes.forEach((a, i) => {
    const H = h(a), mid = (yb + H) / 2, hinge = Math.abs(a - J1) < .1 || Math.abs(a - 186) < .1;
    for (const z of [-Z, Z]) {
      member(k, [a, yb, z], [a, H, z], hinge ? 1.4 : .9, 1.1, true); for (const y of [yb, mid, H]) gusset(k, a, y, z);
      if (i === nodes.length - 1) continue;
      const a1 = nodes[i + 1], H1 = h(a1), [n, f] = far(a1) > far(a) ? [a, a1] : [a1, a], hf = (yb + h(f)) / 2;
      member(k, [a, H, z], [a1, H1, z], 1.5, 1.3); member(k, [a, yb, z], [a1, yb, z], 1.7, 1.3);
      member(k, [n, h(n), z], [f, hf, z], .75, 1, true); member(k, [n, yb, z], [f, hf, z], .75, 1, true);
    }
    // overhead: a strut between the top chords, sway bracing below it, X bracing to the next node
    member(k, [a, H, -Z], [a, H, Z], 1, .8, true);
    if (H > 20) { const s = H - 6; member(k, [a, s, -Z], [a, s, Z], .7, .6, true); member(k, [a, s, -Z], [a, H, Z], .4, .4); member(k, [a, s, Z], [a, H, -Z], .4, .4); }
    else for (const z of [-Z, Z]) member(k, [a, H - 3.5, z], [a, H, z - Math.sign(z) * 3.5], .5, .5);
    if (i < nodes.length - 1) { const a1 = nodes[i + 1], H1 = h(a1); member(k, [a, H, -Z], [a1, H1, Z], .4, .4); member(k, [a, H, Z], [a1, H1, -Z], .4, .4); }
    if (i % 2 === 0) for (const z of [-Z, Z]) { const s = -Math.sign(z); k.add(rmat('steel'), new THREE.BoxGeometry(.12, .12, 1.4), a, 8.6, z + s * 1.2); k.add(M.lamp, new THREE.BoxGeometry(.4, .22, .6), a, 8.45, z + s * 1.9); } // lamps over the road
  });
  // the towers: two latticed legs on each, portal girders across, X bracing between them, knee braces over the road
  for (const a of [A1, A2]) {
    for (const z of [-Z, Z]) { member(k, [a, -1, z], [a, 63, z], 2.8, 2.8, true); k.cl?.push([true, a, z, 3, 3, 0, 0, 62, false]); for (const y of [4, 18, 30, 42, 52]) k.add(rmat('steel'), new THREE.BoxGeometry(3.2, .5, 3.2), a, y, z); }
    const lv = [18, 30, 42, 52, 58.6];
    for (let j = 0; j < lv.length; j++) { member(k, [a, lv[j], -Z + 1.4], [a, lv[j], Z - 1.4], 1.3, 2); if (j < lv.length - 1) { member(k, [a, lv[j], -Z + 1.4], [a, lv[j + 1], Z - 1.4], .5, .5, true); member(k, [a, lv[j], Z - 1.4], [a, lv[j + 1], -Z + 1.4], .5, .5, true); } }
    for (const z of [-Z, Z]) member(k, [a, 12, z - Math.sign(z) * 1.4], [a, 18, z - Math.sign(z) * 5], .7, .7, true);
    k.add(rmat('steel'), new THREE.BoxGeometry(3.4, 3.4, 18.4), a, 60.3, 0); k.add(rmat('steelD'), new THREE.BoxGeometry(3.8, .4, 18.8), a, 62.2, 0);
    for (const z of [-Z, Z]) { k.add(rmat('steel'), new THREE.BoxGeometry(3.6, 1.2, 3.6), a, 63, z); k.add(red(), new THREE.SphereGeometry(.3, 8, 6), a, 64, z); }
    // the pier under it: sandstone with rounded cutwaters
    k.box(rmat('sandstone'), 12, 9, 28, a, -9, 0); for (const s of [-1, 1]) k.cyl(rmat('sandstone'), 6, 6.2, 9, a, -9, s * 14, 20);
  }
  // the lower chords are walls between the road and the footpaths
  for (const z of [-Z, Z]) k.cl?.push([true, 147.5, z, 295, 1.3, 0, 0, 1.8, false]);
  // the road, the footpaths outside the trusses with their railings, the barrier where the game's map ends, the name board
  const St = M.steel;
  k.box(M.asph, 345, 1, 15.4, 167.5, -.96, 0);
  for (const s of [-1, 1]) { k.box(M.conc, 345, 1.2, 3.6, 167.5, -.9, s * 9.5); k.box(St, 345, .12, .12, 167.5, 1.35, s * 11.2); k.box(St, 345, .1, .1, 167.5, .85, s * 11.2); for (let a = -4; a < 340; a += 5.2) k.box(St, .12, 1.1, .12, a, .3, s * 11.2); }
  for (let a = 4; a < 338; a += 12) k.box(M.white, 4, .03, .25, a, .05, 0);
  k.box(M.yellow, .7, 1.3, 22, B.end + 2, .2, 0); for (let i = -4; i <= 4; i++) k.box(M.dark, .74, 1.34, 1.1, B.end + 2, .2, i * 2.4);
  k.sign('হাওড়া — রাস্তা বন্ধ\nHOWRAH SIDE · COMING SOON', 12, 3, B.end + 1.5, 3.4, 0, -PI / 2, '#f2c118', '#141414');
  k.sign('RABINDRA SETU · হাওড়া ব্রিজ · 1943', 12, 1.6, -1.6, 10.4, 0, -PI / 2, '#f1ecdc', '#3a2a1a');
}
