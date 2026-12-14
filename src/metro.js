import * as THREE from 'three';
import { M, PI, rng, FONT, canvas, isLite } from './kit.js';

// Metro Cinema on Chowringhee (1935, Art Deco, built for MGM): the cream front with its fluted central tower stepping up to the
// neon METRO, the marquee over the pavement, the marble lobby and its grand staircase, the long auditorium along S.N. Banerjee
// Road. Built after the city (landmarks.js: a later landmark), from its own random numbers, on ground a seeded house held (cut).
// The posters (Meghe Dhaka Tara, Bicycle Thieves) and the directors' portraits in the lobby are painted here, not copies of real posters or photographs.

// ── painted things: a canvas at full size on desktops, half on phones; lit from inside after dark when emi > 0
function paint(w, h, fn, emi = .35, seed = 1) {
  const L = isLite(), s = L ? .5 : 1, [c, g] = canvas(Math.round(w * s), Math.round(h * s));
  g.save(); g.scale(s, s); fn(g, rng(seed)); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = L ? 2 : 4;
  return new THREE.MeshStandardMaterial(emi ? { map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: emi, roughness: .5 } : { map: t, roughness: .6 });
}
const text = (g, t, x, y, px, fill, o = {}) => {
  g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.font = `${o.weight || 800} ${px}px ${o.font || FONT}`;
  if (o.max) while (g.measureText(t).width > o.max && px > 8) { px -= 2; g.font = `${o.weight || 800} ${px}px ${o.font || FONT}`; }
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.blur || 18; }
  if (o.stroke) { g.lineWidth = o.sw || 6; g.strokeStyle = o.stroke; g.lineJoin = 'round'; g.strokeText(t, x, y); }
  g.fillStyle = fill; g.fillText(t, x, y); g.shadowColor = 'transparent'; g.shadowBlur = 0;
};
const fig = (g, x, y, s, col) => { // a standing figure in silhouette, feet at (x, y), s tall
  g.fillStyle = col; g.beginPath(); g.arc(x, y - s * .9, s * .075, 0, PI * 2); g.fill();
  g.beginPath(); g.moveTo(x - s * .14, y - s * .8); g.lineTo(x + s * .14, y - s * .8); g.lineTo(x + s * .1, y - s * .45); g.lineTo(x + s * .09, y); g.lineTo(x + s * .02, y); g.lineTo(x, y - s * .4);
  g.lineTo(x - s * .02, y); g.lineTo(x - s * .09, y); g.lineTo(x - s * .1, y - s * .45); g.closePath(); g.fill();
};
// a hoarding's bottom strip
const strip = (g, t, fill = '#fff', bg = 'rgba(0,0,0,.75)') => { g.fillStyle = bg; g.fillRect(0, 306, 640, 34); text(g, t, 320, 323, 22, fill, { weight: 700, max: 620 }); };
// hoardings, 640 × 340: the classics now showing. Painted here, in the spirit of the films, not copies of their posters
const FILMS = {
  meghe(g, r) { // Meghe Dhaka Tara (Ritwik Ghatak, 1960): a storm over the hills, one star through the cloud, Nita alone on the slope
    const gr = g.createLinearGradient(0, 0, 0, 340); gr.addColorStop(0, '#0e1620'); gr.addColorStop(.55, '#3d4c58'); gr.addColorStop(1, '#141a1e'); g.fillStyle = gr; g.fillRect(0, 0, 640, 340);
    for (let i = 0; i < 60; i++) { const x = r() * 700 - 30, y = 20 + r() * 170, s = 30 + r() * 70; g.fillStyle = `rgba(${150 + r() * 60 | 0},${160 + r() * 60 | 0},${170 + r() * 50 | 0},${.05 + r() * .09})`; g.beginPath(); g.ellipse(x, y, s * 1.6, s * .5, 0, 0, PI * 2); g.fill(); } // the cloud
    const sx = 470, sy = 70, gl = g.createRadialGradient(sx, sy, 2, sx, sy, 90); gl.addColorStop(0, 'rgba(255,250,220,.9)'); gl.addColorStop(.15, 'rgba(220,225,230,.35)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(sx - 90, sy - 90, 180, 180);
    g.fillStyle = '#fffbe6'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, d = i % 2 ? 4 : 16; g.lineTo(sx + Math.cos(a) * d, sy + Math.sin(a) * d); } g.fill(); // the star
    g.fillStyle = '#080c10'; g.beginPath(); g.moveTo(0, 340); g.lineTo(0, 250); for (let x = 0; x <= 640; x += 20) g.lineTo(x, 238 - Math.sin(x / 90) * 26 - Math.sin(x / 33) * 6 - (x > 330 ? (x - 330) * .18 : 0)); g.lineTo(640, 340); g.fill(); // the hills
    // Nita, in a saree, the pallu blown out behind her
    g.fillStyle = '#05080a'; const nx = 480, ny = 190; g.beginPath(); g.arc(nx, ny - 64, 7, 0, PI * 2); g.fill();
    g.beginPath(); g.moveTo(nx - 7, ny - 56); g.lineTo(nx + 7, ny - 56); g.lineTo(nx + 10, ny - 20); g.lineTo(nx + 14, ny + 4); g.lineTo(nx - 14, ny + 4); g.lineTo(nx - 9, ny - 20); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(nx - 4, ny - 54); g.quadraticCurveTo(nx - 40, ny - 60, nx - 70, ny - 40); g.quadraticCurveTo(nx - 44, ny - 42, nx - 6, ny - 34); g.fill();
    g.strokeStyle = 'rgba(200,210,220,.12)'; g.lineWidth = 1; for (let i = 0; i < 120; i++) { const x = r() * 680, y = r() * 300; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 10, y + 26); g.stroke(); } // rain
    text(g, 'মেঘে ঢাকা তারা', 200, 100, 64, '#f2efe6', { glow: 'rgba(0,0,0,.8)', blur: 20, max: 360 });
    text(g, 'ঋত্বিক ঘটক · ১৯৬০', 200, 160, 28, '#c9d3da', { weight: 700 });
    text(g, '"দাদা, আমি বাঁচতে চাই"', 200, 204, 22, '#e0b45a', { weight: 600 });
    strip(g, 'চিরকালের ছবি · মেট্রো · ৩টে · ৬টা', '#e8eef2');
  },
  bicycle(g, r) { // Bicycle Thieves (Vittorio De Sica, 1948): a father and his son walking a Rome street beside the bicycle
    g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, 640, 340);
    g.fillStyle = '#c8b48a'; g.beginPath(); g.moveTo(360, 0); g.lineTo(640, 0); g.lineTo(640, 300); g.lineTo(380, 230); g.closePath(); g.fill(); // the street's houses, in perspective
    g.fillStyle = '#b39c70'; for (let i = 0; i < 6; i++) { const x = 400 + i * 40, t = (x - 380) / 260; g.fillRect(x, 30 + t * 10, 14 + t * 10, 40 + t * 30); g.fillRect(x, 120 + t * 20, 14 + t * 10, 40 + t * 30); }
    g.fillStyle = '#9a8a6a'; g.beginPath(); g.moveTo(0, 300); g.lineTo(380, 230); g.lineTo(640, 300); g.lineTo(640, 340); g.lineTo(0, 340); g.fill(); // the cobbles
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(60,50,35,.25)'; g.fillRect(r() * 640, 250 + r() * 56, 8, 3); }
    const ink = '#2a2118';
    fig(g, 230, 300, 190, ink); g.beginPath(); g.ellipse(230, 300 - 190 * .975, 22, 7, 0, 0, PI * 2); g.fill(); // the father, in his hat
    fig(g, 290, 300, 110, ink); // Bruno beside him
    // the bicycle, wheeling along on his other side
    g.strokeStyle = ink; g.lineWidth = 5; for (const x of [110, 190]) { g.beginPath(); g.arc(x, 270, 30, 0, PI * 2); g.stroke(); }
    g.lineWidth = 6; g.beginPath(); g.moveTo(110, 270); g.lineTo(140, 222); g.lineTo(182, 222); g.lineTo(190, 270); g.moveTo(140, 222); g.lineTo(150, 270); g.lineTo(110, 270); g.moveTo(182, 222); g.lineTo(178, 206); g.lineTo(196, 204); g.moveTo(136, 214); g.lineTo(150, 214); g.stroke();
    text(g, 'BICYCLE THIEVES', 500, 70, 50, '#8a1a12', { font: 'Georgia, serif', weight: 700, max: 250 });
    text(g, 'Ladri di biciclette', 500, 118, 26, ink, { font: 'Georgia, serif', weight: 400 });
    text(g, 'Vittorio De Sica · 1948', 500, 156, 22, ink, { font: 'Georgia, serif', weight: 700 });
    strip(g, 'A CLASSIC · NOW SHOWING · METRO · 12:00 · 9:00', '#f3e6c4', 'rgba(42,33,24,.9)');
  },
};
// the masters of cinema, framed photographs in the lobby: painted portraits (300 × 400), sepia, not photographs
const DIRECTORS = [
  { n: 'সত্যজিৎ রায়', e: 'SATYAJIT RAY · 1921–1992', hair: 'back', top: 'kurta', tall: 1.1 },
  { n: 'ঋত্বিক ঘটক', e: 'RITWIK GHATAK · 1925–1976', hair: 'wild', top: 'kurta', specs: true },
  { n: 'মৃণাল সেন', e: 'MRINAL SEN · 1923–2018', hair: 'grey', top: 'kurta', specs: true },
  { n: 'ভিত্তোরিও দে সিকা', e: 'VITTORIO DE SICA · 1901–1974', hair: 'silver', top: 'suit' },
];
function portrait(g, r, d) {
  const gr = g.createRadialGradient(150, 150, 20, 150, 170, 230); gr.addColorStop(0, '#d9c49a'); gr.addColorStop(1, '#5e4a30'); g.fillStyle = gr; g.fillRect(0, 0, 300, 400);
  const dk = '#2e2216', sk = '#a3825a', hl = 'rgba(214,184,140,.3)', t = d.tall || 1;
  // shoulders and clothes
  g.fillStyle = d.top === 'suit' ? '#2a2018' : '#e6d6b2'; g.beginPath(); g.moveTo(40, 330); g.quadraticCurveTo(60, 250, 150, 242); g.quadraticCurveTo(240, 250, 260, 330); g.closePath(); g.fill();
  if (d.top === 'suit') { g.fillStyle = '#efe4cc'; g.beginPath(); g.moveTo(128, 246); g.lineTo(150, 300); g.lineTo(172, 246); g.fill(); g.fillStyle = '#4a3624'; g.beginPath(); g.moveTo(146, 252); g.lineTo(154, 252); g.lineTo(158, 300); g.lineTo(150, 312); g.lineTo(142, 300); g.fill(); }
  else { g.strokeStyle = '#b8a47e'; g.lineWidth = 2; g.beginPath(); g.moveTo(150, 248); g.lineTo(150, 300); g.stroke(); }
  g.fillStyle = sk; g.fillRect(132, 205, 36, 44); // neck
  g.beginPath(); g.ellipse(150, 165, 46, 60 * t, 0, 0, PI * 2); g.fill(); // face
  g.fillStyle = hl; g.beginPath(); g.ellipse(138, 150, 18, 30, -.2, 0, PI * 2); g.fill(); // light on the face
  g.fillStyle = sk; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(150 + s * 46, 168, 8, 14, 0, 0, PI * 2); g.fill(); } // ears
  // hair
  g.fillStyle = d.hair === 'silver' ? '#d8d0c0' : d.hair === 'grey' ? '#8a8070' : '#1e160e';
  const top = 165 - 60 * t;
  if (d.hair === 'wild') { g.beginPath(); g.ellipse(150, top + 18, 54, 30, 0, PI, PI * 2); g.fill(); for (let i = 0; i < 14; i++) { const a = PI + i / 13 * PI; g.beginPath(); g.ellipse(150 + Math.cos(a) * 50, top + 22 + Math.sin(a) * 26, 10, 6, a, 0, PI * 2); g.fill(); } }
  else { g.beginPath(); g.moveTo(102, 160); g.quadraticCurveTo(100, top - 6, 150, top - 8); g.quadraticCurveTo(200, top - 6, 198, 160); g.quadraticCurveTo(190, top + 26, 150, top + 20); g.quadraticCurveTo(110, top + 26, 102, 160); g.fill(); }
  // brows, eyes, nose, mouth
  g.strokeStyle = dk; g.lineCap = 'round'; g.lineWidth = 4; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(150 + s * 10, 146); g.lineTo(150 + s * 30, 143); g.stroke(); }
  g.fillStyle = dk; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(150 + s * 19, 158, 5, 3, 0, 0, PI * 2); g.fill(); }
  if (d.specs) { g.lineWidth = 3.5; for (const s of [-1, 1]) g.strokeRect(150 + s * 19 - 14, 149, 28, 19); g.beginPath(); g.moveTo(145, 156); g.lineTo(155, 156); g.stroke(); }
  g.lineWidth = 3; g.beginPath(); g.moveTo(150, 162); g.lineTo(146, 186); g.lineTo(154, 188); g.stroke();
  g.lineWidth = 3.5; g.beginPath(); g.moveTo(136, 204 + (t - 1) * 40); g.quadraticCurveTo(150, 209 + (t - 1) * 40, 164, 204 + (t - 1) * 40); g.stroke();
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,240,210'},${r() * .08})`; g.fillRect(r() * 300, r() * 400, 2, 2); } // grain
  const v = g.createRadialGradient(150, 180, 120, 150, 180, 260); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(30,20,10,.55)'); g.fillStyle = v; g.fillRect(0, 0, 300, 400);
  g.fillStyle = '#1b1410'; g.fillRect(0, 330, 300, 70);
  text(g, d.n, 150, 352, 28, '#f3d27a', { max: 280 }); text(g, d.e, 150, 382, 15, '#d8c8a0', { weight: 600, max: 280 });
  g.strokeStyle = '#f1e6cc'; g.lineWidth = 10; g.strokeRect(5, 5, 290, 390); // the print's white border
}
const filmMats = {};
const film = n => filmMats[n] || (filmMats[n] = paint(640, 340, FILMS[n], .32, n.length * 131));

export function buildMetro(site) {
  // local frame: +z out of the front onto Chowringhee (west), +x south towards the Grand Hotel, -x north to S.N. Banerjee Road
  site('Metro Cinema', 'মেট্রো সিনেমা', [75, 57], -PI / 2, 32, (k, c) => {
    const q = rng(1935), rr = (a, b) => a + q() * (b - a), pk = a => a[(q() * a.length) | 0];
    const X0 = -8, X1 = 9, XC = (X0 + X1) / 2, WD = X1 - X0, F = 24, BK = -49; // the front's north and south ends, the front, the back
    const TX0 = XC - 4.1, TX1 = XC + 4.1; // the central tower
    const Cr = M.cream, Wt = M.white, Gl = M.glass, Dk = M.dark;
    const plane = (mat, w, h, x, y, z, ry = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.set(x, y, z); p.rotation.y = ry; k.extras.push(p); return p; };
    const glow = new THREE.MeshStandardMaterial({ color: '#4a3826', emissive: '#ffc98a', emissiveIntensity: .55, roughness: .8 }); // a lit room behind the glass
    const neonR = new THREE.MeshStandardMaterial({ color: '#ff3b3b', emissive: '#ff2a2a', emissiveIntensity: 2.4, roughness: .4 });
    const bulb = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd98a', emissiveIntensity: 2.6 });
    const brass = M.gold, carpet = new THREE.MeshStandardMaterial({ color: '#8a1420', roughness: .95 });
    c.cut(24, 34, 0, -36.5); // the house that stood behind, on S.N. Banerjee Road

    // ── the pavement in front and along the side, a step up from the road
    const PAVE = M.flag;
    k.box(PAVE, WD + 4, .14, 4, XC, 0, F + 2); k.box(PAVE, 3, .14, F - BK + 4.4, X0 - 1.5, 0, (F + BK) / 2 + 2.2);

    // ── ground floor: two shops either side of the lobby, the lobby open under the tower
    const shop = (x0, x1, name, sub, bg, fg, goods) => {
      const w = x1 - x0, cx = (x0 + x1) / 2;
      k.box(Cr, w, 5, F - 2.4 - 6, cx, 0, (F - 2.4 + 6) / 2); // the solid behind the shop
      k.box(PAVE, w, .12, 2.4, cx, 0, F - 1.2); plane(glow, w - .2, 3.4, cx, 1.9, F - 2.38); // the shop's floor and its lit back
      for (const s of [-1, 1]) k.box(Cr, .35, 5, 2.4, cx + s * (w / 2 - .175), 0, F - 1.2); // its side walls
      k.box(Cr, w, 1.4, 2.4, cx, 3.6, F - 1.2); // over the window
      k.box(M.cglass, w - .7, 3.3, .06, cx, .3, F - .25); c.box(cx, F - .25, w - .7, .3, 3.6);
      for (let i = 0; i <= 3; i++) k.box(M.chrome, .06, 3.3, .1, x0 + .35 + (w - .7) * i / 3, .3, F - .22);
      k.box(M.chrome, w - .6, .08, .12, cx, 3.6, F - .2); k.box(M.stone, w - .6, .3, .3, cx, 0, F - .2); // frame and stall riser
      k.box(M.wood, w - 1.4, .95, .6, cx, 0, F - 2.0); goods(cx, w); // the counter, what is sold
      k.sign(name, w - .6, .55, cx, 3.96, F + .02, 0, bg, fg); k.sign(sub, w - 1.6, .3, cx, 3.25, F - .32, 0, fg, bg); // the name under the canopy, a card in the window
    };
    shop(X0, TX0, 'ঘড়িঘর · WATCHES', 'মেরামত হয় · Repairs', '#1f2a44', '#f2d27a', (cx, w) => { for (let i = 0; i < 6; i++) k.cyl(brass, .09, .09, .03, cx - w / 2 + 1 + i * .55, 1.3, F - 2.0, 10); k.box(M.cglass, w - 1.6, .4, .5, cx, .95, F - 2); });
    shop(TX1, X1, 'চা-কফি · CAFÉ', 'কেক · পেস্ট্রি · কোল্ড কফি', '#5a2a16', '#ffe2b0', (cx, w) => { k.box(M.chrome, .5, .5, .4, cx - 1, .95, F - 2); for (let i = 0; i < 5; i++) k.dome(pk([M.saffron, M.cream, M.pink, M.yellow]), .14, cx + .2 + i * .3, .95, F - 2, .7, 8); });

    // ── the lobby: marble floor, glass doors, the box office, the grand staircase up to the circle, a chandelier
    const LX = TX1 - TX0, LZ0 = 6, DOOR = F - 3; // the doors stand 3 m back, under the canopy
    k.box(M.marble, LX, .3, F - LZ0, XC, 0, (F + LZ0) / 2);
    for (let i = 0; i < 6; i++) k.box(i % 2 ? M.marble : M.stone, LX - .2, .005, .6, XC, .3, DOOR + .6 + i * .5); // the threshold's banded marble
    { const n = 5, bw = LX / n; // doors: glass in chrome, the 2nd and 4th bays standing open
      const sun = paint(256, 160, g => { const gr = g.createLinearGradient(0, 160, 0, 0); gr.addColorStop(0, '#d9a63a'); gr.addColorStop(1, '#2c1a10'); g.fillStyle = gr; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#f3d27a'; g.lineWidth = 4; for (let a = 0; a <= 12; a++) { g.beginPath(); g.moveTo(128, 160); g.lineTo(128 + Math.cos(PI * a / 12) * 150, 160 - Math.sin(PI * a / 12) * 150); g.stroke(); } g.beginPath(); g.arc(128, 160, 40, PI, 0); g.fillStyle = '#f3d27a'; g.fill(); }, .5, 7);
      for (let i = 0; i < n; i++) { const x = TX0 + bw * (i + .5), open = i === 1 || i === 3;
        k.box(M.chrome, .1, 3.6, .14, TX0 + bw * i, .3, DOOR);
        if (open) for (const s of [-1, 1]) { k.box(M.cglass, .05, 2.6, bw / 2 - .1, x + s * (bw / 2 - .1), .3, DOOR - bw / 4); k.box(brass, .04, .5, .04, x + s * (bw / 2 - .16), 1.3, DOOR - bw / 2 + .1); }
        else { k.box(M.cglass, bw - .1, 2.6, .05, x, .3, DOOR); c.box(x, DOOR, bw, .3, 3); k.box(brass, .5, .05, .07, x, 1.3, DOOR + .05); }
        plane(sun, bw - .12, .95, x, 3.42, DOOR + .03); // the sunburst transom over each door
      }
      k.box(M.chrome, .1, 3.6, .14, TX1, .3, DOOR); k.box(M.chrome, LX, .12, .16, XC, 2.9, DOOR); k.box(Cr, LX, 3.1, .3, XC, 3.9, DOOR);
      k.box(Wt, LX, .2, F - DOOR, XC, 4.95, (F + DOOR) / 2); // the porch's soffit
    }
    // the walls inside, two storeys high, the ceiling with its coves of light
    const LH = 7;
    plane(paint(512, 256, g => { g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#b89a5e'; g.lineWidth = 3; for (let x = 0; x < 512; x += 64) { g.strokeRect(x + 8, 20, 48, 216); g.beginPath(); g.moveTo(x + 32, 30); g.lineTo(x + 32, 226); g.stroke(); } }, .12, 3), DOOR - LZ0, LH - .5, TX0 + .02, LH / 2, (DOOR + LZ0) / 2, PI / 2);
    k.box(Wt, LX, .3, DOOR - LZ0, XC, LH, (DOOR + LZ0) / 2); k.box(M.lamp, LX - 1.6, .06, .15, XC, LH - .07, DOOR - 1); k.box(M.lamp, LX - 1.6, .06, .15, XC, LH - .07, LZ0 + 1);
    for (const s of [-1, 1]) k.box(M.lamp, .15, .06, DOOR - LZ0 - 2, XC + s * (LX / 2 - .8), LH - .07, (DOOR + LZ0) / 2);
    // the chandelier: tiers of glass round a brass stem
    { const cx = XC, cz = 16, y = 4.6; k.cyl(brass, .03, .03, LH - y, cx, y, cz, 6); for (const [r, h] of [[.9, 0], [.65, .35], [.4, .65]]) { k.add(brass, new THREE.TorusGeometry(r, .03, 6, 24).rotateX(PI / 2), cx, y + h, cz); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; k.add(bulb, new THREE.SphereGeometry(.07, 6, 4), cx + Math.cos(a) * r, y + h - .05, cz + Math.sin(a) * r); } } k.dome(bulb, .22, cx, y - .25, cz, -1, 8); }
    // the box office, against the north wall
    { const bx = TX0 + .9, bz = 17.5;
      k.box(M.wood, 1.2, 1.1, 3.4, bx, .3, bz); k.box(M.marble, 1.4, .08, 3.6, bx, 1.4, bz); k.box(M.cglass, .05, 1.3, 3.4, bx + .55, 1.48, bz);
      for (let i = 0; i <= 3; i++) k.box(brass, .06, 1.3, .06, bx + .56, 1.48, bz - 1.7 + i * 1.133); k.box(M.wood, 1.2, 1.9, 3.4, bx, 2.78, bz);
      k.sign('টিকিট · BOOKING', 2.8, .55, bx + .62, 3.6, bz, PI / 2, '#2a1a10', '#f3d27a');
      k.sign('আজ · TODAY\nমেঘে ঢাকা তারা  ৩:০০ · ৬:০০\nBICYCLE THIEVES  12:00 · 9:00', 1.6, 1.25, bx + .62, 2.4, bz - 3.1, PI / 2, '#141414', '#ffe9a8');
      for (const z of [bz - 2.4, bz + 2.4]) { k.cyl(brass, .05, .06, .95, bx + 1.5, .3, z, 8); } k.beam(carpet, [bx + 1.5, 1.15, bz - 2.4], [bx + 1.5, 1.15, bz + 2.4], .05); // the queue's rope
    }
    // the grand staircase: marble flanked by brass rails, a red runner, to the circle's landing at the back
    { const SW = 4.2, n = 11, rise = 2.75 / n, run = .55, z0 = 14.2, y0 = .3;
      for (let i = 0; i < n; i++) { const top = y0 + rise * (i + 1), z = z0 - i * run; k.box(M.marble, SW, top, run, XC, 0, z); k.box(carpet, SW * .55, .01, run, XC, top, z); }
      const zl = z0 - n * run + run / 2; k.box(M.marble, LX, y0 + 2.75, zl - LZ0, XC, 0, (zl + LZ0) / 2); k.box(carpet, SW * .55, .01, zl - LZ0, XC, y0 + 2.75, (zl + LZ0) / 2);
      for (const s of [-1, 1]) { const x = XC + s * (SW / 2 + .1); k.box(M.marble, .25, .9, .3, x, 0, z0 + .3); k.dome(brass, .14, x, .9, z0 + .3, 1, 8);
        k.beam(brass, [x, y0 + 1, z0 + .3], [x, y0 + 2.75 + 1, z0 - n * run + .3], .06); for (let i = 0; i < n; i += 2) k.beam(brass, [x, y0 + rise * (i + 1), z0 - i * run], [x, y0 + rise * (i + 1) + 1, z0 - i * run], .03); }
      for (const s of [-1, 1]) k.box(Dk, 1.4, 2.3, .1, XC + s * 1.2, y0 + 2.75, LZ0 + .06); // the circle's doors
      k.sign('ব্যালকনি · DRESS CIRCLE', 3.6, .5, XC, y0 + 2.75 + 2.6, LZ0 + .08, 0, '#2a1a10', '#f3d27a');
    }
    // posters inside along the south wall, in brass frames
    DIRECTORS.forEach((d, i) => { const z = 19.6 - i * 1.75, w = 1.2, h = 1.6; k.box(brass, .08, h + .16, w + .16, TX1 - .05, 2.15 - h / 2 - .08, z); plane(paint(300, 400, (g, r) => portrait(g, r, d), .12, 41 + i), w, h, TX1 - .1, 2.15, z, -PI / 2); });
    k.sign('চলচ্চিত্রের কারিগর · MASTERS OF CINEMA', 6.6, .42, TX1 - .1, 3.4, 17, -PI / 2, '#2a1a10', '#f3d27a');

    // ── the front above: the wings, the fluted tower, its stepped crown
    for (const [x0, x1] of [[X0, TX0], [TX1, X1]]) { const w = x1 - x0, cx = (x0 + x1) / 2;
      k.box(Cr, w, 10.4, F - 6, cx, 5, (F + 6) / 2); k.box(Wt, w + .1, .6, F - 5.8, cx, 15.4, (F + 6) / 2); // the wing and its parapet
      for (const y of [8.2, 11]) { // windows rounded at the ends, a sill under each, a glazing bar across
        const W2 = w - 1.8, r = .75, b = W2 - 2 * r;
        k.box(Gl, b, 2 * r, .1, cx, y, F + .02); for (const s of [-1, 1]) k.add(Gl, new THREE.CylinderGeometry(r, r, .1, 12, 1, false, s < 0 ? PI : 0, PI).rotateX(PI / 2), cx + s * b / 2, y + r, F + .02);
        k.box(Wt, W2 + .3, .14, .35, cx, y - .14, F + .12); k.box(Wt, W2, .06, .12, cx, y + r, F + .07); k.box(Wt, .06, 2 * r, .12, cx, y, F + .07);
      }
      for (let i = 0; i < 3; i++) k.box(Wt, w, .14, .18, cx, 13 + i * .45, F + .09); // speed lines
    }
    // the north side's speed lines wrap round the corner and run back along S.N. Banerjee Road
    for (let i = 0; i < 3; i++) k.box(Wt, .18, .14, F - BK, X0 - .09, 13 + i * .45, (F + BK) / 2);
    k.box(Cr, LX, 23 - LH - .3, F - 6, XC, LH + .3, (F + 6) / 2); k.box(Cr, LX + .4, 2, 1.4, XC, 5, F + .7); // the tower's body, and its base over the canopy
    // the flutes: fins of falling height either side of the middle, dark glass between them
    { const n = 9, sp = (LX - .6) / (n - 1);
      k.box(Gl, LX - .4, 15.5, .1, XC, 7, F + .05);
      for (let i = 0; i < n; i++) { const x = TX0 + .3 + i * sp, d = Math.abs(i - (n - 1) / 2), top = 22.4 - d * .55, dep = .75 - d * .06;
        k.box(Cr, .34, top - 7, dep, x, 7, F + dep / 2); k.add(Cr, new THREE.CylinderGeometry(dep, dep, .34, 10, 1, false, 0, PI / 2).rotateZ(PI / 2), x, top, F); } // each fin's top rounds back into the wall
      k.box(Wt, LX + .2, .5, .9, XC, 6.5, F + .45);
    }
    // the crown: a band carrying METRO in red neon, then three steps and a mast
    k.box(Cr, LX + .4, 2.4, F - 13, XC, 23, (F + 13) / 2 + .35);
    plane(paint(768, 200, g => { g.fillStyle = '#e6d6ad'; g.fillRect(0, 0, 768, 200); g.strokeStyle = '#c9b88a'; g.lineWidth = 6; g.strokeRect(10, 10, 748, 180);
      text(g, 'METRO', 384, 108, 168, '#ff3030', { font: '"Arial Black", Impact, sans-serif', weight: 900, glow: '#ff1a1a', blur: 30, stroke: '#7a0000', sw: 4 }); }, 1.1, 11), LX - .2, 2.1, XC, 24.2, F + .36);
    for (const [i, w] of [[0, LX - 1.6], [1, LX - 3.6], [2, LX - 5.4]]) { k.box(Cr, w, 1.2, 8 - i * 2.4, XC, 25.4 + i * 1.2, F - 4 - i * .6); k.box(Wt, w + .2, .15, 8.2 - i * 2.4, XC, 26.45 + i * 1.2, F - 4 - i * .6); }
    k.cyl(M.steel, .05, .08, 5, XC, 29, F - 5.2, 6); k.dome(neonR, .16, XC, 34, F - 5.2, 1, 8); // the mast and its red lamp
    // the blade sign at the north corner: METRO down it in neon, bulbs chasing round its edge
    { const bx = X0 + .25, bz = F + 1.1, y0 = 6.2, h = 8.5;
      k.box(Cr, .36, h, 1.7, bx, y0, bz); k.box(Wt, .4, .3, 1.9, bx, y0 + h, bz); k.box(Wt, .4, .3, 1.9, bx, y0 - .3, bz);
      const bm = paint(160, 800, g => { g.fillStyle = '#1b1410'; g.fillRect(0, 0, 160, 800); g.strokeStyle = '#d4b46a'; g.lineWidth = 6; g.strokeRect(8, 8, 144, 784);
        [...'METRO'].forEach((ch, i) => text(g, ch, 80, 95 + i * 150, 130, '#ff3a3a', { font: '"Arial Black", Impact, sans-serif', weight: 900, glow: '#ff1a1a', blur: 26 })); }, 1, 13);
      for (const s of [-1, 1]) { plane(bm, 1.5, h - .2, bx + s * .19, y0 + h / 2, bz, s * PI / 2); for (let i = 0; i < 16; i++) { const t = i / 15; k.add(bulb, new THREE.SphereGeometry(.045, 6, 4), bx + s * .2, y0 + .1 + t * (h - .2), bz + .8); k.add(bulb, new THREE.SphereGeometry(.045, 6, 4), bx + s * .2, y0 + .1 + t * (h - .2), bz - .8); } }
      for (const y of [y0 + 1, y0 + h - 1]) k.beam(M.steel, [bx, y, bz + .85], [bx, y + .3, F], .05);
    }

    // ── the marquee over the pavement: chrome-edged, lit underneath, NOW SHOWING along it, two hoardings standing on it
    { const y = 4.3, d = 3.6, z = F + d / 2;
      k.box(Dk, WD + .6, .75, d, XC, y, z); k.box(M.chrome, WD + .7, .1, d + .1, XC, y + .75, z); k.box(M.chrome, WD + .7, .1, d + .1, XC, y - .02, z);
      for (let i = 0; i < 14; i++) for (const r of [-1, 0, 1]) k.box(bulb, .22, .04, .22, X0 + .6 + i * (WD - 1.2) / 13, y - .04, z + r * 1.1); // the bulbs in its soffit
      const strip = paint(1600, 80, g => { g.fillStyle = '#141414'; g.fillRect(0, 0, 1600, 80); for (let x = 12; x < 1600; x += 24) { g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(x, 10, 4, 0, PI * 2); g.arc(x, 70, 4, 0, PI * 2); g.fill(); }
        text(g, 'এখন চলছে · NOW SHOWING · মেঘে ঢাকা তারা · BICYCLE THIEVES · চিরকালের ছবি', 800, 41, 40, '#fff4c8', { weight: 700, glow: '#ffcc66', blur: 10, max: 1540 }); }, 1, 17);
      plane(strip, WD + .5, .6, XC, y + .38, F + d + .06); plane(strip, d - .2, .6, X0 - .31, y + .38, z, -PI / 2);
      for (const s of [-1, 1]) k.beam(M.steel, [XC + s * (WD / 2 - .6), y + .7, F + d - .2], [XC + s * (WD / 2 - .6), y + 4.6, F], .06); // the tie rods
      for (const [x, n] of [[(X0 + TX0) / 2, 'meghe'], [(TX1 + X1) / 2, 'bicycle']]) { const w = TX0 - X0 - .2, h = w * 340 / 640;
        k.box(Dk, w + .2, h + .2, .15, x, y + .85, F + 2.3); plane(film(n), w, h, x, y + .95 + h / 2, F + 2.385);
        for (const s of [-1, 1]) { k.box(M.steel, .08, .6, .08, x + s * w * .35, y + .85, F + 2.1); k.add(bulb, new THREE.SphereGeometry(.06, 6, 4), x + s * w * .35, y + 1 + h + .25, F + 2.6); k.beam(M.steel, [x + s * w * .35, y + 1 + h + .25, F + 2.6], [x + s * w * .35, y + 1 + h + .05, F + 2.35], .03); } }
    }

    // ── the auditorium: a long cream hall back along S.N. Banerjee Road, pilasters, the stage house rising at the back
    const AZ0 = BK, AZ1 = 6, AH = 17;
    k.box(Cr, WD, AH, AZ1 - AZ0, XC, 0, (AZ0 + AZ1) / 2); k.box(Wt, WD + .3, .5, AZ1 - AZ0 + .3, XC, AH, (AZ0 + AZ1) / 2); k.box(M.roof, WD - .6, .1, AZ1 - AZ0 - .6, XC, AH + .4, (AZ0 + AZ1) / 2);
    k.box(Cr, WD, 6, 10, XC, AH, AZ0 + 5); k.box(Wt, WD + .3, .4, 10.3, XC, AH + 6, AZ0 + 5); // the stage house
    for (let z = AZ1 - 3; z > AZ0 + 1; z -= 5.4) { k.box(Wt, .5, AH - 1, .8, X0 - .25, 1, z); k.box(Wt, .7, 1, 1, X0 - .3, 0, z); // pilasters on the street side
      k.box(Gl, .1, 3.2, .7, X0 - .05, AH - 5, z - 2.7); k.box(Wt, .3, .15, 1, X0 - .12, AH - 5.15, z - 2.7); } // slot windows high up between them
    k.box(Wt, .2, .25, AZ1 - AZ0, X0 - .1, 4.2, (AZ0 + AZ1) / 2); // a string course over the doors
    for (const z of [-5.1, -26.7, -42.9]) { // the exits, a canopy and a green EXIT over each
      k.box(Dk, .12, 2.6, 2.6, X0 - .06, 0, z); k.box(M.steel, .14, .06, 2.6, X0 - .07, 1.3, z); k.box(Wt, 1.2, .15, 3.2, X0 - .6, 2.9, z);
      k.sign('EXIT · বাহির', 1.6, .4, X0 - .08, 3.3, z, -PI / 2, '#0d6b38', '#ffffff');
    }
    for (const [z, n] of [[-15.9, 'bicycle'], [-32.1, 'meghe']]) { const w = 4, h = w * 340 / 640; k.box(Dk, .15, h + .3, w + .3, X0 - .08, 1, z); plane(film(n), w, h, X0 - .17, 1.15 + h / 2, z, -PI / 2); } // hoardings on the side wall
    k.sign('মেট্রো সিনেমা · METRO CINEMA', 7, .8, X0 - .02, 6.4, 13, -PI / 2, '#1b1410', '#f3d27a');
    // on the roof: the cooling plant and its ducts, water tanks
    for (const [x, z] of [[XC - 4, -20], [XC + 3, -20], [XC - 4, -30]]) { k.box(M.steel, 3, 1.8, 2.4, x, AH + .5, z); k.cyl(M.dark, .8, .8, .3, x, AH + 2.3, z, 12); }
    k.box(M.tin, 1, 1, 22, XC + 3, AH + .5, -36); for (const z of [0, -8]) k.cyl(Dk, 1, 1, 1.8, XC + 4, AH + .5, z, 8);

    // ── people: the queue at the box office, a crowd under the marquee waiting for the next show, a doorman, hawkers at the corner
    const P = (x, z, r2, w, o = {}, pose = 'stand', y = .14) => c.person(x, z, r2, w, pose, { rng: q, ...o }, y);
    const TOP = ['#b3261e', '#2f4a6b', '#e9e4d8', '#3f6e8c', '#d6b24a', '#5d7a4a', '#7b4b8a', '#1d1d22', '#f0f0f0'], JEANS = ['#283044', '#2b2b30', '#3a4a66', '#5a5148'];
    const KAM = ['#c0392b', '#2a6d8a', '#e0a526', '#7b3f8a', '#1f7a5c', '#d35d7a', '#efe9dc'];
    const man = () => [false, { top: pk(TOP), bottom: pk(JEANS), full: q() < .6 }], girl = () => [true, { salwar: true, top: pk(KAM), bottom: pk(['#efe9dc', '#2a2a2a']), dupatta: pk(['#d4af37', '#efe9dc', '#b3261e']) }];
    const anyone = () => q() < .45 ? (q() < .5 ? girl() : [true, {}]) : man(), face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
    const bx = TX0 + .9, bz = 17.5;
    P(bx - .2, bz, PI / 2, false, { top: '#f0f0f0', bottom: '#2b2b30', kurta: false }, 'stand', .3); // the clerk
    for (let i = 0; i < 6; i++) { const [w, o] = anyone(); P(bx + 1.05 + rr(-.08, .08), bz - 1.2 + i * .75, (i ? PI : -PI / 2) + rr(-.2, .2), w, o, 'stand', .3); } // the queue between the counter and the rope
    for (const s of [-1, 1]) P(XC + s * 2.3, DOOR + .8, 0, false, { top: '#7a1420', bottom: '#1d1d22', kurta: false }, 'stand', .3); // doormen in maroon
    for (let i = 0; i < 16; i++) { const x = rr(X0 + .8, X1 - .8), z = rr(F + .8, F + 3.4), [w, o] = anyone(); P(x, z, face(x, z, x + rr(-3, 3), F - 2) + rr(-.6, .6), w, o, q() < .2 ? 'popcorn' : 'stand'); }
    for (let i = 0; i < 4; i++) { const x = XC + rr(.5, 3.2), z = rr(15.2, 20); const [w, o] = anyone(); P(x, z, rr(-PI, PI), w, o, 'stand', .3); } // in the lobby, by the posters
    // a jhalmuri seller and his customers at the corner, on S.N. Banerjee Road's pavement
    { const hx = X0 - 1.5, hz = F - 3; k.box(M.wood, .7, .8, .7, hx, .14, hz); k.cyl(M.steel, .32, .28, .35, hx, .94, hz, 12); k.box(M.red, .9, .05, .9, hx, 2, hz); k.cyl(M.wood, .03, .03, 1.1, hx, .94, hz, 5);
      P(hx, hz - .6, 0, false, { top: '#e9e4d8', bottom: '#5d7a4a', kurta: true }); for (const [x, z] of [[hx - .6, hz + .55], [hx + .1, hz + .75]]) { const [w, o] = anyone(); P(x, z, face(x, z, hx, hz), w, o); } }
    c.roam(WD - 2, 2.6, XC, F + 2.1, 4, {}); c.roam(LX - 1.5, 5, XC, 18, 3, {});
  });
}
