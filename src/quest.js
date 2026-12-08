import * as THREE from 'three';
import { M, PI, rng, FONT, canvas, isLite } from './kit.js';
import { mapRoads } from './landmarks.js';

// Quest Mall (2013) on Syed Amir Ali Avenue, south of Park Circus: a glass box 90 m long and 35 m high behind a white ceramic
// jaali screen, the screen broken asymmetrically where the atrium shows through, luxury shops along the ground floor, the
// lit floors of shops behind the lattice, a forecourt with a drop-off and a fountain. The avenue from Park Circus is laid
// here too, lined with shophouses. The map ends before the real site, so the mall stands about 100 m north of it.
// Built after the city (landmarks.js: a later landmark), from its own random numbers, where seeded houses stood (cuts).
// Every shop name is made up.

const NAMES = ['AURUM', 'SILK ROUTE', 'ATELIER 33', 'NORTHSTAR', 'VERDE', 'KOLKATA KITCHEN', 'BOOK NOOK', 'TIMEPIECE', 'SNEAKR', 'CHAI BAR', 'GAME ZONE', 'SPICE COURT', 'BLOOM', 'DENIM CO', 'LUMEN', 'TANT & TASSAR', 'PETALS', 'URBAN KID', 'OPTIX', 'MAISON DUTTA'];
function tex(w, h, fn, seed, rep = false) {
  const L = isLite(), s = L ? .5 : 1, [c, g] = canvas(Math.round(w * s), Math.round(h * s));
  g.save(); g.scale(s, s); fn(g, rng(seed)); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = L ? 2 : 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const lit = (t, e = .7) => new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: e, roughness: .6 });
const say = (g, t, x, y, px, fill, o = {}) => {
  g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.font = `${o.weight || 700} ${px}px ${o.font || FONT}`;
  if (o.max) while (g.measureText(t).width > o.max && px > 6) { px -= 1; g.font = `${o.weight || 700} ${px}px ${o.font || FONT}`; }
  g.fillStyle = fill; g.fillText(t, x, y);
};
// a floor of shops seen from outside: each unit lit from its ceiling, darker to the floor, shelves and racks along its back wall,
// mannequins and shoppers, its name on a fascia over the front; 1024 × 128 for 30 m
function shopsTex(seed) {
  return tex(1024, 128, (g, r) => {
    g.fillStyle = '#1d1a17'; g.fillRect(0, 0, 1024, 128);
    let x = 0; while (x < 1024) { const w = 90 + r() * 90 | 0, hue = r() * 360, warm = r() < .7, l = 58 + r() * 14;
      const gr = g.createLinearGradient(0, 26, 0, 118); gr.addColorStop(0, warm ? `hsl(${32 + r() * 14},40%,${l + 14}%)` : `hsl(${195 + r() * 25},18%,${l + 16}%)`); gr.addColorStop(1, warm ? `hsl(30,28%,${l - 28}%)` : `hsl(200,12%,${l - 24}%)`);
      g.fillStyle = gr; g.fillRect(x + 3, 26, w - 6, 92); // the shop, its lights at the top
      g.fillStyle = 'rgba(0,0,0,.18)'; for (const y of [48, 70]) g.fillRect(x + 6, y, w - 12, 3); // shelves along the back
      for (let i = 0; i < 9; i++) { g.fillStyle = `hsla(${(hue + r() * 80) % 360},${30 + r() * 30}%,${30 + r() * 35}%,.9)`; g.fillRect(x + 8 + r() * (w - 22), (r() < .5 ? 36 : 58) + r() * 4, 4 + r() * 8, 10); } // the goods on them
      for (let i = 0; i < 2 + (r() * 3 | 0); i++) { g.fillStyle = `hsl(${r() * 360},${20 + r() * 30}%,${25 + r() * 30}%)`; g.fillRect(x + 10 + r() * (w - 30), 82 + r() * 6, 10 + r() * 14, 28); } // racks, tables
      for (let i = 0; i < 2; i++) if (r() < .6) { const px = x + 14 + r() * (w - 28); g.fillStyle = '#e8e2d8'; g.beginPath(); g.arc(px, 72, 4, 0, PI * 2); g.fill(); g.fillStyle = `hsl(${r() * 360},45%,40%)`; g.fillRect(px - 5, 77, 10, 18); g.fillStyle = '#e8e2d8'; g.fillRect(px - 1, 95, 2, 18); } // a mannequin
      for (let i = 0; i < (r() * 3 | 0); i++) { const px = x + 15 + r() * (w - 30); g.fillStyle = 'rgba(28,22,18,.8)'; g.beginPath(); g.arc(px, 76, 5, 0, PI * 2); g.fill(); g.fillRect(px - 5, 82, 10, 34); } // shoppers
      g.fillStyle = 'rgba(255,255,236,.95)'; for (let i = 0; i < 4; i++) g.fillRect(x + 10 + i * (w - 26) / 3, 27, 8, 2); // downlights
      g.fillStyle = `hsl(${hue},45%,${14 + r() * 16}%)`; g.fillRect(x + 3, 6, w - 6, 20); say(g, NAMES[r() * NAMES.length | 0], x + w / 2, 16.5, 14, '#fff8e6', { max: w - 14, font: 'Helvetica, Arial, sans-serif' });
      g.fillStyle = '#0e0d0c'; g.fillRect(x, 0, 3, 128); x += w; } // the partition
    g.fillStyle = '#e8e4dc'; g.fillRect(0, 118, 1024, 10); // the floor's edge
  }, seed, true);
}
// the white ceramic lattice: a solid screen pierced with rounded lozenges, big and small in turn, so it reads as a white veil
// with the building glowing through it; one tile is 6 m square
function jaaliTex() {
  return tex(512, 512, g => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512); g.globalCompositeOperation = 'destination-out';
    const hole = (x, y, rx, ry) => { g.beginPath(); g.moveTo(x, y - ry); g.quadraticCurveTo(x + rx * .2, y - ry * .2, x + rx, y); g.quadraticCurveTo(x + rx * .2, y + ry * .2, x, y + ry); g.quadraticCurveTo(x - rx * .2, y + ry * .2, x - rx, y); g.quadraticCurveTo(x - rx * .2, y - ry * .2, x, y - ry); g.fill(); };
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const x = i * 128, y = j * 128; hole(x, y, 52, 58); hole(x + 64, y + 64, 40, 44); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(i * 128 + 64, j * 128, 9, 0, PI * 2); g.arc(i * 128, j * 128 + 64, 9, 0, PI * 2); g.fill(); }
  }, 33, true);
}// the atrium as seen through the glass: galleries floor above floor, escalators crossing, a chandelier of globes
function atriumTex() {
  return tex(512, 1024, (g, r) => {
    const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, '#d9d2c4'); gr.addColorStop(1, '#a8957a'); g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
    for (let f = 0; f < 8; f++) { const y = 1024 - f * 128;
      g.fillStyle = '#efe9df'; g.fillRect(0, y - 14, 512, 14); g.fillStyle = 'rgba(160,200,210,.35)'; g.fillRect(0, y - 40, 512, 26); g.fillStyle = '#c9c2b2'; g.fillRect(0, y - 41, 512, 2); // gallery slab and glass rail
      for (let x = 0; x < 512; x += 64 + r() * 40) { g.fillStyle = `hsl(${r() * 360},40%,${45 + r() * 20}%)`; g.fillRect(x + 4, y - 110, 50, 16); g.fillStyle = `hsl(${35 + r() * 15},50%,75%)`; g.fillRect(x + 4, y - 94, 50, 50); }
      if (f < 7) { const left = f % 2 === 0; g.strokeStyle = '#8c8c90'; g.lineWidth = 12; g.beginPath(); g.moveTo(left ? 110 : 400, y - 16); g.lineTo(left ? 400 : 110, y - 140); g.stroke(); g.strokeStyle = '#2a2a2e'; g.lineWidth = 3; g.stroke(); } // an escalator up to the next floor
      for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(40,30,25,.8)'; const px = 30 + r() * 450; g.beginPath(); g.arc(px, y - 70, 5, 0, PI * 2); g.fill(); g.fillRect(px - 5, y - 65, 10, 26); }
    }
    for (let i = 0; i < 40; i++) { const x = 180 + r() * 150, y = 80 + r() * 700; g.fillStyle = 'rgba(255,246,214,.9)'; g.beginPath(); g.arc(x, y, 6 + r() * 6, 0, PI * 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x, 0); g.stroke(); }
  }, 51);
}
// a plane w × h with its texture tiled every `tile` metres
const tiled = (w, h, tile) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tile); return g; };

export function buildQuest(site) {
  const [X, Z] = [717, 1125];
  // local frame: +z north, out of the front towards Park Circus; +x west. The avenue runs from the forecourt to Park Circus at z ≈ 228
  site('Quest Mall', 'কোয়েস্ট মল', [X, Z], PI, 60, (k, c) => {
    const q = rng(2013), rr = (a, b) => a + q() * (b - a), pk = a => a[(q() * a.length) | 0];
    const HW = 45, F = 25, B = -25, H = 35, FL = [0, 9, 13.4, 17.8, 22.2, 26.6, 31, H]; // half-length, front, back, height, floor levels
    const AV0 = 46, AV1 = 228; // the avenue's ends
    mapRoads.push({ n: 'Syed Amir Ali Avenue', w: 12, p: [[X, 886], c.W(0, AV1), c.W(0, F + 12)] }); // from Park Circus to the forecourt, for the maps
    mapRoads.push({ area: [c.W(-HW, F), c.W(HW, F), c.W(HW, B), c.W(-HW, B)] }); // and the mall's outline
    c.cut(2 * HW + 10, F - B + 25, 0, (F + 20 + B - 5) / 2); c.cut(36, AV1 - AV0 + 6, 0, (AV0 + AV1) / 2); // the mall's ground; the avenue and its shophouses
    const plane = (mat, geo, x, y, z, ry = 0) => { const p = new THREE.Mesh(geo, mat); p.position.set(x, y, z); p.rotation.y = ry; k.extras.push(p); return p; };
    const Wt = M.white, Cn = M.conc;
    const tg = new THREE.MeshStandardMaterial({ color: '#33464f', transparent: true, opacity: .38, roughness: .04, metalness: .7, depthWrite: false }); // the curtain wall, see-through
    const frame = new THREE.MeshStandardMaterial({ color: '#d9dcde', metalness: .6, roughness: .35 });

    // ── the box: a solid core, a lit band of shops on each floor behind the glass, the glass with its mullions and slab edges
    for (const [x0, x1, f] of [[-HW + .3, -5, F - 3.5], [-5, 12, F - 6.2], [12, HW - .3, F - 3.5]]) k.box(Cn, x1 - x0, H - .3, f - B, (x0 + x1) / 2, 0, (f + B) / 2); // the core, deeper behind the atrium
    k.box(Wt, 2 * HW + .4, .6, F - B + .4, 0, H - .3, (F + B) / 2); // the roof's edge
    const floors = [shopsTex(5), shopsTex(9), shopsTex(17)].map(t => lit(t, .6));
    for (let i = 0; i < FL.length - 1; i++) { const y0 = FL[i], h = FL[i + 1] - y0, yc = y0 + (i ? h / 2 : h / 2 + .4);
      for (const [x0, x1] of [[-HW + .3, -5], [12, HW - .3]]) { const w = x1 - x0, g = new THREE.PlaneGeometry(w, i ? h - .5 : h - 1.5), uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, uv.getX(j) * w / 30 + i * .37);
        plane(floors[i % 3], g, (x0 + x1) / 2, yc, F - 3.45); }
      if (i) k.box(Wt, 2 * HW, .5, .5, 0, y0 - .25, F - .2); // the slab's white edge
    }
    for (const [x0, x1] of [[-HW, -4], [11, HW]]) { k.box(tg, x1 - x0, H - .4, .06, (x0 + x1) / 2, 0, F); c.box((x0 + x1) / 2, F, x1 - x0, .4, 9); } // the glass, open over the entrance
    k.box(tg, 15, H - 9.4, .06, 3.5, 9, F);
    for (let x = -HW; x <= HW + .01; x += 2.5) k.box(frame, .08, H - .6, .16, x, 0, F + .06); // mullions
    // the ends and back: concrete with a band of the lattice's white at the top
    for (const s of [-1, 1]) { k.box(Wt, .3, H, F - B, s * (HW - .15), 0, (F + B) / 2); }
    k.box(Wt, 2 * HW, H, .3, 0, 0, B + .15);
    for (const s of [-1, 1]) for (let z = B + 4; z < F - 2; z += 6) k.box(Cn, .35, H - 2, 1, s * (HW + .1), 0, z); // fins down the ends

    // ── the atrium: a tall slot of clear glass between the two screens, the galleries and escalators inside
    { const x0 = -5, x1 = 12, w = x1 - x0; plane(lit(atriumTex(), .6), new THREE.PlaneGeometry(w, H - 1), (x0 + x1) / 2, (H - 1) / 2 + .2, F - 6);
      for (const s of [x0, x1]) k.box(Cn, .4, H, 6, s, 0, F - 3); // its side walls
      k.box(Wt, w, .4, 6, (x0 + x1) / 2, H - .4, F - 3); }

    // ── the jaali: white ceramic lattice a metre and a half in front of the glass, two screens of different heights, wrapping round the ends
    { const t = jaaliTex(), jm = new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, roughness: .5, color: '#f5f3ee' });
      const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: .5 }); // shadows with holes in them
      const scr = (w, h, x, y, z, ry = 0) => { const p = plane(jm, tiled(w, h, 6), x, y, z, ry); p.castShadow = true; p.customDepthMaterial = dm; };
      const JZ = F + 1.6;
      scr(HW - 5, H - 9, (-HW - 5) / 2, 9 + (H - 9) / 2, JZ); scr(HW - 12, H - 14, (HW + 12) / 2, 14 + (H - 14) / 2, JZ); // west (left) screen low, east screen higher
      for (const s of [-1, 1]) scr(F - B - 6, H - 9, s * (HW + 1.6), 9 + (H - 9) / 2, (F + B) / 2 + 3, PI / 2); // round the ends
      // the screens' white frames and the steel arms holding them off the glass
      const edge = (x0, x1, y0, y1) => { k.box(Wt, x1 - x0 + .4, .35, .35, (x0 + x1) / 2, y1, JZ); k.box(Wt, x1 - x0 + .4, .35, .35, (x0 + x1) / 2, y0 - .35, JZ); for (const x of [x0, x1]) k.box(Wt, .35, y1 - y0, .35, x, y0, JZ); };
      edge(-HW, -5, 9, H); edge(12, HW, 14, H);
      for (let x = -HW + 3; x < HW; x += 6) if (x < -6 || x > 13) for (const y of [x < 0 ? 12 : 17, 24, 31]) k.box(frame, .12, .12, 1.6, x, y, F + .8);
    }
    // the name: a bold lit "quest" on a dark panel, high on the atrium where it is seen all the way down the avenue from Park
    // Circus, again on the east screen and the end wall, and QUEST MALL in English and Bengali along the canopy's edge
    { const t = tex(1024, 320, g => { g.fillStyle = '#16181b'; g.fillRect(0, 0, 1024, 320); g.strokeStyle = '#c9b27a'; g.lineWidth = 6; g.strokeRect(14, 14, 996, 292);
        g.shadowColor = 'rgba(255,255,255,.85)'; g.shadowBlur = 24; say(g, 'quest', 512, 150, 230, '#ffffff', { font: '"Helvetica Neue", Helvetica, Arial, sans-serif', weight: 800 }); g.shadowBlur = 0;
        say(g, 'M  A  L  L', 512, 268, 40, '#e2c98a', { font: '"Helvetica Neue", Helvetica, Arial, sans-serif', weight: 600 }); }, 3);
      const m = lit(t, 1.2), sign = (w, x, y, z, ry = 0) => { plane(m, new THREE.PlaneGeometry(w, w * 320 / 1024), x, y, z, ry); };
      sign(15, 3.5, H - 4.6, F + .2); k.box(frame, 15.4, .2, .5, 3.5, H - 7.1, F + .2); // on the atrium, over the entrance
      sign(16, (HW + 12) / 2 + 2, 11.6, F + 1.65); k.box(M.dark, 16.4, 5.4, .2, (HW + 12) / 2 + 2, 8.9, F + 1.5);
      sign(9, -HW - .32, 6, 10, -PI / 2);
      k.sign('QUEST MALL · কোয়েস্ট মল', 16, .9, 3.5, 8.2, F + 8.04, 0, '#16181b', '#f3e2b0'); } // along the canopy's front

    // ── ground floor: the boutiques' fronts, black fascias with gold names, and the main entrance under a cantilevered canopy
    const fasc = (name, w) => { const t = tex(512, 64, g => { g.fillStyle = '#111'; g.fillRect(0, 0, 512, 64); say(g, name, 256, 34, 36, '#d9b45a', { font: 'Didot, "Bodoni MT", Georgia, serif', weight: 400, max: 480 }); }, name.length); return lit(t, .5); };
    for (const [x0, x1] of [[-HW + .5, -5], [12, HW - .5]]) { const n = Math.round((x1 - x0) / 7.5), bw = (x1 - x0) / n;
      for (let i = 0; i < n; i++) { const x = x0 + bw * (i + .5), nm = pk(NAMES);
        plane(fasc(nm, bw), new THREE.PlaneGeometry(bw - .6, .75), x, 7.6, F + .12); k.box(M.dark, bw - .4, 1, .12, x, 7.1, F + .04);
        k.box(Wt, .5, 7, .5, x0 + bw * i, 0, F + .25); } // piers between the shops
      k.box(Wt, .5, 7, .5, x1, 0, F + .25); }
    // the entrance: doors set back, a revolving door either side, the canopy out over the drop-off on two slim columns
    { const ex = 3.5, ew = 15, ez = F - 2;
      k.box(M.marble, ew, .12, 4, ex, 0, F - 1); for (const s of [-1, 1]) { k.cyl(tg, 1.4, 1.4, 3, ex + s * 5, .12, ez + .4, 18); c.circ(ex + s * 5, ez + .4, 1.4, 3.2); k.cyl(frame, 1.45, 1.45, .15, ex + s * 5, 3.1, ez + .4, 18); for (let a = 0; a < 4; a++) k.add(M.cglass, new THREE.BoxGeometry(2.7, 2.8, .04), ex + s * 5, 1.55, ez + .4, a * PI / 4); }
      for (const s of [-1, 1]) k.box(tg, 1.6, 3.4, .06, ex + s * 2.2, .12, ez); k.box(frame, 6, .12, .14, ex, 3.5, ez); // sliding doors, standing open in the middle
      for (const s of [-1, 1]) { k.box(Cn, .4, 9, 2, ex + s * (ew / 2 + .2), 0, F - 1); }
      k.box(Wt, 18, .5, 9, ex, 7.2, F + 3.5); k.box(tg, 17, .05, 8, ex, 7.7, F + 3.5); // the canopy, glass on top
      for (const s of [-1, 1]) { k.cyl(frame, .14, .18, 7.2, ex + s * 7, 0, F + 7.4, 10); k.beam(frame, [ex + s * 7, 7.2, F + 7.4], [ex + s * 3, 11, F + 1.6], .08); }
      for (let i = 0; i < 8; i++) k.box(M.lamp, .5, .04, .5, ex - 7 + i * 2, 7.16, F + 3.5);
    }

    // ── the forecourt: paving, the drop-off loop round a planted island, planters with palms, bollards, benches, a fountain
    const PAVE = M.flag;
    k.box(PAVE, 2 * HW + 10, .12, 21, 0, 0, F + 10.5);
    k.box(M.apron, 40, .02, 9, 3.5, .12, F + 12); k.box(M.apron, 9, .02, AV0 - F - 16, 3.5, .12, (F + 16 + AV0) / 2); // the drive in, from the avenue
    const palm = (x, z, h = 6) => { k.cyl(M.wood, .16, .24, h, x, .6, z, 7); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + .3; k.beam(M.green, [x, h + .5, z], [x + Math.cos(a) * 2.4, h - .3, z + Math.sin(a) * 2.4], .12); k.add(M.green, new THREE.BoxGeometry(2.6, .04, .6), x + Math.cos(a) * 1.2, h + .15, z + Math.sin(a) * 1.2, -a, 0, -.35); } };
    const planter = (x, z, w, d, p) => { k.box(M.stone, w, .6, d, x, .12, z); k.box(M.grass, w - .3, .05, d - .3, x, .72, z); for (let i = 0; i < Math.round(w / 1.4); i++) k.dome(pk([M.green, M.moss, M.green]), .5, x - w / 2 + .7 + i * 1.4, .72, z, .8, 8); if (p) palm(x, z); };
    planter(3.5, F + 12, 22, 3, false); for (const x of [-6, 13]) palm(x, F + 12, 5.5);
    for (const x of [-38, -26, 26, 38]) planter(x, F + 14, 6, 3, true);
    for (let x = -HW; x <= HW; x += 3) if (Math.abs(x - 3.5) > 6) k.cyl(Wt, .12, .14, .8, x, .12, F + 20, 8); // bollards along the edge
    for (const x of [-22, -12, 20, 32]) { k.box(M.wood, 2.2, .08, .6, x, .45, F + 5); for (const s of [-1, 1]) k.box(M.steel, .08, .45, .55, x + s * .95, .12, F + 5); }
    { const fx = -32, fz = F + 9; k.cyl(M.stone, 3.2, 3.3, .55, fx, .12, fz, 28); k.cyl(M.water, 2.95, 2.95, .02, fx, .6, fz, 28); c.circ(fx, fz, 3.3, .67);
      for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.cone(M.cglass, .12, 1.2, fx + Math.cos(a) * 1.8, .6, fz + Math.sin(a) * 1.8, 6); } k.cone(M.cglass, .25, 2.4, fx, .6, fz, 8); }
    const lampPost = (x, z) => { k.cyl(Wt, .08, .12, 6, x, .12, z, 8); k.box(Wt, .9, .12, .2, x, 6, z); k.box(M.lamp, .7, .05, .16, x, 5.97, z); };
    for (const x of [-40, -24, -12, 19, 31, 42]) lampPost(x, F + 18);

    // ── the avenue from Park Circus: two lanes, pavements, lamps, lined both sides with shophouses
    { const L = AV1 - AV0, zc = (AV0 + AV1) / 2;
      k.box(M.apron, 12, .02, L, 0, 0, zc); for (const s of [-1, 1]) { k.box(PAVE, 3, .15, L, s * 7.5, 0, zc); k.box(M.stone, .2, .17, L, s * 6.05, 0, zc); }
      for (let z = AV0 + 6; z < AV1; z += 6) k.box(M.lineT, .15, .01, 3, 0, .03, z); // the centre line
      for (let z = AV0 + 10; z < AV1 - 4; z += 22) for (const s of [-1, 1]) lampPost(s * 8.6, z + (s > 0 ? 11 : 0));
      const WALL = [M.cream, M.white, M.redOx, M.cream, M.white, M.sand], SHOP = ['মিষ্টান্ন ভাণ্ডার', 'বস্ত্রালয়', 'ঔষধালয়', 'বিরিয়ানি হাউস', 'স্টেশনারি', 'মোবাইল রিচার্জ', 'চায়ের দোকান', 'রোল সেন্টার', 'হার্ডওয়্যার', 'জুয়েলার্স', 'ফটো স্টুডিও', 'টেলার্স'];
      for (const s of [-1, 1]) for (let z = AV0 + 4; z < AV1 - 22;) { const w = Math.min(rr(9, 14), AV1 - 12 - z), d = 16, x = s * (9 + d / 2), zm = z + w / 2, f = 2 + (q() * 3 | 0), h = f * 3.3, wm = pk(WALL), ry = s < 0 ? PI / 2 : -PI / 2, fx = s * 9;
        k.box(wm, d, h, w - .3, x, 0, zm); k.box(Wt, d + .3, .3, w, x, h, zm); // the house and its parapet
        if (q() < .35) { k.box(M.tin, .12, 2.6, w - 1.2, fx - s * .06, .15, zm); } // a shutter down
        else { plane(lit(tex(256, 96, (g, r) => { const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, `hsl(${35 + r() * 20},40%,66%)`); gr.addColorStop(1, '#3a2e24'); g.fillStyle = gr; g.fillRect(0, 0, 256, 96); g.fillStyle = 'rgba(255,255,236,.9)'; for (let x = 10; x < 256; x += 40) g.fillRect(x, 1, 14, 3); for (const y of [26, 46, 66]) { g.fillStyle = 'rgba(40,28,18,.5)'; g.fillRect(4, y, 248, 3); for (let x = 6; x < 250; x += 5 + r() * 8) { g.fillStyle = `hsl(${r() * 360},${30 + r() * 40}%,${30 + r() * 35}%)`; g.fillRect(x, y - 9 - r() * 4, 3 + r() * 5, 9 + r() * 4); } } g.fillStyle = '#4a3020'; g.fillRect(30, 72, 196, 24); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(30, 72, 196, 3); }, zm * 7 | 0), .5), new THREE.PlaneGeometry(w - 1.4, 2.5), fx - s * .02, 1.45, zm, ry); }
        k.sign(pk(SHOP), w - 1.6, .7, fx - s * .08, 3.6, zm, ry, pk(['#b3261e', '#1f4e8c', '#f2c118', '#1d6b46', '#f4f1e8', '#5a2d82']), pk(['#ffffff', '#141414']));
        k.add(pk([M.red, M.blue, M.green, M.tinD, M.yellow]), new THREE.BoxGeometry(1.4, .05, w - .6), fx - s * .68, 2.85, zm, 0, 0, s * .22); // the awning, sloping to the street
        for (let fi = 1; fi < f; fi++) { const y = fi * 3.3 + .9; for (let j = 0; j < Math.max(1, Math.round(w / 3.4)); j++) { const wz = z + .9 + (j + .5) * (w - 1.8) / Math.max(1, Math.round(w / 3.4));
          k.box(M.glass, .08, 1.5, 1.2, fx - s * .02, y, wz); k.box(Wt, .3, .1, 1.5, fx - s * .12, y - .1, wz); }
          if (q() < .4) { k.box(Cn, 1, .12, w - 1, fx - s * .5, y - .5, zm); k.box(M.iron, .06, .05, w - 1, fx - s * 1, y + .45, zm); for (let b = 0; b <= Math.round((w - 1) / .35); b++) k.box(M.iron, .025, .87, .025, fx - s * 1, y - .38, zm - (w - 1) / 2 + b * .35); } } // a balcony with a rail
        if (q() < .5) k.cyl(M.dark, .9, .9, 1.7, x, h + .3, zm, 8); // the water tank on the roof
        z += w + (q() < .2 ? rr(1.5, 3) : 0);
      }
      // the two corner blocks at the mouth, shops facing Park Circus, where the cut-away houses left open ground
      for (const s of [-1, 1]) { const x0 = 9, x1 = 32, z0 = AV1 - 11, z1 = AV1 - 1, cx = s * (x0 + x1) / 2, w = x1 - x0, h = 3 * 3.3;
        k.box(M.cream, w, h, z1 - z0, cx, 0, (z0 + z1) / 2); k.box(Wt, w + .3, .3, z1 - z0 + .3, cx, h, (z0 + z1) / 2);
        for (let i = 0; i < 3; i++) { const sx = s * (x0 + 1 + (i + .5) * (w - 2) / 3), sw = (w - 2) / 3 - .6;
          if (i === 1 && s > 0) k.box(M.tin, sw, 2.6, .12, sx, .15, z1 + .06); else plane(lit(tex(256, 96, (g, r) => { const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, '#e8c89a'); gr.addColorStop(1, '#3a2e24'); g.fillStyle = gr; g.fillRect(0, 0, 256, 96); for (const y of [30, 55]) for (let x = 6; x < 250; x += 6 + r() * 8) { g.fillStyle = `hsl(${r() * 360},40%,${35 + r() * 30}%)`; g.fillRect(x, y - 10, 4 + r() * 4, 10); } }, 900 + i * 7 + s), .5), new THREE.PlaneGeometry(sw, 2.5), sx, 1.45, z1 + .02);
          k.sign(pk(SHOP), sw, .7, sx, 3.6, z1 + .08, 0, pk(['#b3261e', '#1f4e8c', '#1d6b46', '#5a2d82']), '#ffffff');
          k.add(pk([M.red, M.blue, M.green]), new THREE.BoxGeometry(sw + .4, .05, 1.4), sx, 2.85, z1 + .68, 0, .22, 0);
          for (const y of [4.2, 7.5]) for (const dx of [-1.6, 0, 1.6]) { k.box(M.glass, 1.1, 1.5, .08, sx + dx, y, z1 + .02); k.box(Wt, 1.4, .1, .3, sx + dx, y - .1, z1 + .12); } }
        k.cyl(M.dark, .9, .9, 1.7, cx, h + .3, (z0 + z1) / 2, 8); }
    }

    // ── people: shoppers with bags, families, couples, friends, a guard at the doors, a phuchka seller at the avenue's corner
    const P = (x, z, r2, w, o = {}, pose = 'stand', y = .12) => c.person(x, z, r2, w, pose, { rng: q, ...o }, y);
    const TOP = ['#b3261e', '#2f4a6b', '#e9e4d8', '#3f6e8c', '#d6b24a', '#5d7a4a', '#7b4b8a', '#1d1d22', '#f0f0f0', '#e07a5f'], JEANS = ['#283044', '#2b2b30', '#3a4a66', '#5a5148', '#d9c6a0'];
    const KAM = ['#c0392b', '#2a6d8a', '#e0a526', '#7b3f8a', '#1f7a5c', '#d35d7a', '#efe9dc'];
    const anyone = () => { const v = q(); return v < .35 ? [true, { salwar: true, top: pk(KAM), bottom: pk(['#efe9dc', '#2a2a2a']), dupatta: pk(['#d4af37', '#efe9dc', '#b3261e', null]) }] : v < .5 ? [true, {}] : [false, { top: pk(TOP), bottom: pk(JEANS), full: q() < .5 }]; };
    const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
    for (const s of [-1, 1]) P(3.5 + s * 2.2, F + .9, 0, false, { top: '#1d1d22', bottom: '#1d1d22', kurta: false }); // security in black at the doors
    for (let i = 0; i < 26; i++) { const x = rr(-HW + 4, HW - 4), z = rr(F + 1.5, F + 6.5); const [w, o] = anyone(); P(x, z, face(x, z, x + rr(-6, 6), z + rr(-6, 6)), w, o); }
    for (let i = 0; i < 5; i++) { const x = rr(-14, 22), z = rr(F + 8, F + 10); if (Math.abs(x - 3.5) < 12) continue; const [w, o] = anyone(); P(x, z, rr(-PI, PI), w, o); }
    for (const x of [-22, -12, 20, 32]) { for (const dx of [-.45, .45]) if (q() < .7) { const [w, o] = anyone(); P(x + dx, F + 5.15, PI, w, o, 'sit'); } } // on the benches, facing the mall
    { const hx = 7.6, hz = AV1 - 4; k.box(M.wood, 1.2, .8, .7, hx, .15, hz); k.dome(M.cream, .35, hx, .95, hz, .6, 10); k.cyl(M.steel, .2, .2, .3, hx + .35, .95, hz, 8); k.box(M.red, 1.6, .05, 1.2, hx, 2.1, hz); k.cyl(M.wood, .03, .03, 1.2, hx, .95, hz, 5); // a phuchka seller
      P(hx + .6, hz, -PI / 2, false, { top: '#e9e4d8', bottom: '#e9e4d8', kurta: true }); for (const [x, z] of [[hx - .4, hz - .8], [hx - .9, hz - .1], [hx - .5, hz + .7]]) { const [w, o] = anyone(); P(x, z, face(x, z, hx, hz), w, o); } }
    c.roam(2 * HW - 8, 6, 0, F + 4, 8, {}); for (const s of [-1, 1]) c.roam(2.4, AV1 - AV0 - 10, s * 7.5, (AV0 + AV1) / 2, 5, {});
  });
}
