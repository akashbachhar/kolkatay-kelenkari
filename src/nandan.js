import * as THREE from 'three';
import { M, PI, rng, FONT, canvas, isLite } from './kit.js';
import { ll } from './data.js';

// Nandan, the West Bengal Film Centre, at the Maidan's south-east corner by A.J.C. Bose Road: the hall, its posters, the box office
// queue, a popcorn cart and an evening crowd of every age. Built last, from its own random numbers (rng), so nothing else moves.
// The posters are painted here: original designs with the films' Bengali titles (পাগলু, পথের পাঁচালী, শোলে), not the real posters or anyone's likeness.

// ── posters, painted on a 400 × 600 canvas
function heart(g, x, y, s, col) {
  g.fillStyle = col; g.beginPath(); g.moveTo(x, y + s * .3);
  g.bezierCurveTo(x, y, x - s * .5, y, x - s * .5, y + s * .3); g.bezierCurveTo(x - s * .5, y + s * .6, x, y + s * .8, x, y + s);
  g.bezierCurveTo(x, y + s * .8, x + s * .5, y + s * .6, x + s * .5, y + s * .3); g.bezierCurveTo(x + s * .5, y, x, y, x, y + s * .3); g.fill();
}
function limb(g, w, ...p) { g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); }
function title(g, t, y, px, fill, stroke, sw = 0, weight = 800) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${weight} ${px}px ${FONT}`;
  while (g.measureText(t).width > 370 && px > 10) { px -= 2; g.font = `${weight} ${px}px ${FONT}`; }
  if (sw) { g.lineWidth = sw; g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(t, 200, y); }
  g.fillStyle = fill; g.fillText(t, 200, y);
}
const PAINT = {
  // a bright Tollywood romance: sunburst, hearts, a boy and a girl dancing
  paglu(g, r) {
    const gr = g.createLinearGradient(0, 0, 0, 600); gr.addColorStop(0, '#ff2e88'); gr.addColorStop(.55, '#ff6a3d'); gr.addColorStop(1, '#ffb21f'); g.fillStyle = gr; g.fillRect(0, 0, 400, 600);
    g.save(); g.translate(200, 250); for (let i = 0; i < 24; i++) { g.rotate(PI / 12); g.fillStyle = i % 2 ? 'rgba(255,255,255,.13)' : 'rgba(255,240,120,.1)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-45, -560); g.lineTo(45, -560); g.fill(); } g.restore();
    for (let i = 0; i < 16; i++) heart(g, 20 + r() * 360, 50 + r() * 330, 14 + r() * 22, r() < .5 ? 'rgba(255,255,255,.55)' : 'rgba(200,0,60,.55)');
    g.fillStyle = 'rgba(60,0,40,.25)'; g.beginPath(); g.ellipse(200, 425, 130, 14, 0, 0, PI * 2); g.fill();
    g.strokeStyle = g.fillStyle = '#2a0a3a';
    // the boy, leaping, one arm flung up
    g.beginPath(); g.arc(140, 190, 20, 0, PI * 2); g.fill(); limb(g, 34, 140, 214, 146, 298);
    limb(g, 13, 136, 226, 102, 192, 84, 150); limb(g, 13, 146, 228, 182, 210, 206, 214); limb(g, 18, 146, 298, 120, 358, 106, 416); limb(g, 18, 146, 298, 172, 348, 194, 396);
    // the girl, twirling: hair flying, skirt flared
    g.beginPath(); g.arc(256, 198, 18, 0, PI * 2); g.fill();
    g.beginPath(); g.moveTo(262, 184); g.quadraticCurveTo(320, 170, 338, 214); g.quadraticCurveTo(300, 200, 270, 214); g.fill();
    limb(g, 24, 256, 218, 253, 286); g.beginPath(); g.moveTo(250, 276); g.lineTo(196, 362); g.quadraticCurveTo(252, 378, 306, 352); g.closePath(); g.fill();
    limb(g, 11, 252, 230, 222, 220, 206, 214); limb(g, 11, 260, 230, 292, 198, 312, 160); limb(g, 12, 238, 360, 236, 420); limb(g, 12, 266, 360, 286, 414);
    g.fillStyle = '#fff7b0'; for (let i = 0; i < 26; i++) { const x = r() * 400, y = r() * 400, s = 2 + r() * 4; g.fillRect(x - s, y - .8, s * 2, 1.6); g.fillRect(x - .8, y - s, 1.6, s * 2); }
    title(g, 'রোমান্টিক কমেডি', 34, 24, '#fff', null, 0, 700);
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 12; g.shadowOffsetY = 5; title(g, 'পাগলু', 472, 120, '#ffe23a', '#a0001c', 13, 900); g.shadowColor = 'transparent';
    title(g, 'প্রেম · নাচ · পাগলামি', 538, 26, '#fff', '#8a0018', 4, 700);
    g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(0, 562, 400, 38); title(g, 'এখন চলছে · নন্দন ১', 582, 24, '#ffe23a', null, 0, 700);
  },
  // Satyajit Ray retrospective: kash flowers, two children, a train's smoke along the horizon
  pather(g, r) {
    const gr = g.createLinearGradient(0, 0, 0, 440); gr.addColorStop(0, '#f3e9cf'); gr.addColorStop(1, '#d6c193'); g.fillStyle = gr; g.fillRect(0, 0, 400, 440);
    for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(45,38,32,${.42 - i * .024})`; g.beginPath(); g.arc(268 - i * 15, 262 - i * 7 - Math.sin(i * .9) * 6, 7 + i * 2.2, 0, PI * 2); g.fill(); }
    g.fillStyle = '#1b1510'; g.fillRect(256, 280, 58, 16); g.fillRect(304, 270, 20, 26); g.fillRect(264, 268, 7, 13); for (let i = 0; i < 4; i++) g.fillRect(330 + i * 26, 282, 23, 14);
    g.fillStyle = '#b9a676'; g.fillRect(0, 298, 400, 142);
    const blades = []; for (let i = 0; i < 300; i++) blades.push([r() * 400, 306 + r() * 140, 26 + r() * 44, (r() - .5) * 14]); blades.sort((a, b) => a[1] - b[1]);
    const grass = ([x, y, h, l]) => { g.strokeStyle = '#7d6e48'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * .3, y - h * .6, x + l, y - h); g.stroke(); g.fillStyle = 'rgba(255,253,244,.92)'; g.beginPath(); g.ellipse(x + l, y - h - 6, 3.2, 9, l * .05, 0, PI * 2); g.fill(); };
    let i = 0; for (; i < blades.length && blades[i][1] < 370; i++) grass(blades[i]);
    g.strokeStyle = g.fillStyle = '#2b1d12'; // the girl and her little brother, running through the kash
    g.beginPath(); g.arc(118, 318, 7, 0, PI * 2); g.fill(); g.beginPath(); g.moveTo(116, 326); g.lineTo(106, 352); g.lineTo(128, 352); g.closePath(); g.fill(); limb(g, 4, 112, 352, 108, 368); limb(g, 4, 122, 352, 130, 366); limb(g, 3.5, 118, 330, 136, 336);
    g.beginPath(); g.arc(150, 328, 6, 0, PI * 2); g.fill(); limb(g, 7, 150, 335, 152, 352); limb(g, 4, 151, 352, 144, 368); limb(g, 4, 152, 352, 162, 364); limb(g, 3.5, 150, 339, 140, 334);
    for (; i < blades.length; i++) grass(blades[i]);
    g.fillStyle = '#2a1a0e'; g.fillRect(0, 440, 400, 160);
    title(g, 'সত্যজিৎ রায় রেট্রোস্পেক্টিভ', 32, 21, '#5a3a1e', null, 0, 700);
    title(g, 'পথের পাঁচালী', 490, 60, '#f3e6c4'); title(g, 'সত্যজিৎ রায় · ১৯৫৫', 542, 28, '#e0b45a', null, 0, 700); title(g, 'অপরাজিত · অপুর সংসার · চারুলতা', 578, 18, '#cdbb94', null, 0, 600);
    g.strokeStyle = '#2a1a0e'; g.lineWidth = 8; g.strokeRect(4, 4, 392, 592);
  },
  // Sholay: the two friends on their motorbike and sidecar across the rocky Ramgarh hills under a blazing sky
  sholay(g, r) {
    const gr = g.createLinearGradient(0, 0, 0, 440); gr.addColorStop(0, '#5a0c06'); gr.addColorStop(.45, '#d8461a'); gr.addColorStop(.8, '#f7a531'); gr.addColorStop(1, '#ffd36a'); g.fillStyle = gr; g.fillRect(0, 0, 400, 440);
    const sun = g.createRadialGradient(200, 300, 10, 200, 300, 140); sun.addColorStop(0, 'rgba(255,245,200,1)'); sun.addColorStop(.3, 'rgba(255,220,120,.6)'); sun.addColorStop(1, 'rgba(255,180,60,0)'); g.fillStyle = sun; g.fillRect(0, 140, 400, 300);
    g.fillStyle = '#3a1608'; g.beginPath(); g.moveTo(0, 440); g.lineTo(0, 300); g.lineTo(40, 262); g.lineTo(70, 280); g.lineTo(96, 230); g.lineTo(150, 300); g.lineTo(230, 310); g.lineTo(280, 250); g.lineTo(320, 214); g.lineTo(352, 250); g.lineTo(400, 236); g.lineTo(400, 440); g.fill(); // the boulders
    g.fillStyle = '#4e1e0a'; for (const [x, y, s] of [[60, 300, 34], [300, 262, 40], [360, 280, 28], [120, 318, 24]]) { g.beginPath(); g.ellipse(x, y, s, s * .7, .3, 0, PI * 2); g.fill(); }
    g.fillStyle = '#1c0904'; g.fillRect(0, 370, 400, 70); // the road
    // the motorbike and its sidecar: two men riding, one with a mouth organ, the other's arm on his shoulder
    const ink = '#120603'; g.fillStyle = g.strokeStyle = ink;
    for (const x of [120, 200, 270]) { g.lineWidth = 7; g.beginPath(); g.arc(x, 366, 20, 0, PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(108, 352); g.lineTo(150, 330); g.lineTo(206, 334); g.lineTo(214, 352); g.closePath(); g.fill(); // the bike
    g.beginPath(); g.moveTo(232, 360); g.quadraticCurveTo(236, 326, 268, 324); g.quadraticCurveTo(300, 326, 298, 360); g.closePath(); g.fill(); // the sidecar
    limb(g, 6, 196, 334, 214, 300, 230, 296); // the handlebar
    g.beginPath(); g.arc(166, 262, 12, 0, PI * 2); g.fill(); limb(g, 24, 166, 278, 162, 320); limb(g, 9, 166, 286, 200, 300, 226, 298); limb(g, 12, 162, 320, 186, 336, 190, 360); // the rider
    g.beginPath(); g.arc(268, 280, 12, 0, PI * 2); g.fill(); limb(g, 22, 268, 296, 266, 326); limb(g, 9, 262, 300, 244, 290, 178, 278); limb(g, 9, 274, 300, 280, 286, 274, 282); // the friend in the sidecar
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,200,120,${r() * .35})`; g.beginPath(); g.arc(40 + r() * 70, 350 + r() * 30, 4 + r() * 10, 0, PI * 2); g.fill(); } // the dust
    title(g, 'রমেশ সিপ্পি-র', 34, 22, '#ffe2a0', null, 0, 700);
    g.fillStyle = '#1a0a04'; g.fillRect(0, 440, 400, 160);
    g.shadowColor = 'rgba(255,120,0,.6)'; g.shadowBlur = 18; title(g, 'শোলে', 488, 104, '#ffb21f', '#5a0c06', 10, 900); g.shadowColor = 'transparent';
    title(g, 'SHOLAY · ১৯৭৫', 548, 28, '#f3d27a', null, 0, 800); title(g, 'বন্ধুত্ব · প্রতিশোধ · রামগড়', 580, 18, '#d8b88a', null, 0, 600);
  },
};
const MATS = {};
function poster(kind, w, h) {
  let mat = MATS[kind];
  if (!mat) {
    const L = isLite(), W = L ? 256 : 512, H = W * 1.5, [c, g] = canvas(W, H);
    g.save(); g.scale(W / 400, H / 600); PAINT[kind](g, rng(kind.length * 977)); g.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = L ? 2 : 4;
    mat = MATS[kind] = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .25, roughness: .5 }); // lit from inside after dark
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

export function buildNandan(site) {
  site('Nandan', 'নন্দন', ll(22.5428, 88.3456), 0, 40, (k, c) => {
    // local frame: +z faces A.J.C. Bose Road (south), the hall at the back
    const q = rng(1985), rr = (a, b) => a + q() * (b - a), pk = a => a[(q() * a.length) | 0];
    const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
    const P = (x, z, r2, [w, o], pose = 'stand') => c.person(x, z, r2, w, pose, { rng: q, ...o }, .12); // on the paving
    // who comes to the pictures
    const TOP = ['#b3261e', '#2f4a6b', '#e9e4d8', '#3f6e8c', '#d6b24a', '#5d7a4a', '#7b4b8a', '#1d1d22', '#f0f0f0'], JEANS = ['#283044', '#2b2b30', '#3a4a66', '#5a5148'];
    const KAM = ['#c0392b', '#2a6d8a', '#e0a526', '#7b3f8a', '#1f7a5c', '#d35d7a', '#efe9dc'], KID = ['#f2c118', '#b3261e', '#27408f', '#e8e2d4', '#1d6b46', '#e8862a', '#d8568a'];
    const man = () => [false, { top: pk(TOP), bottom: pk(JEANS), full: q() < .5 }];
    const girl = () => [true, { salwar: true, top: pk(KAM), bottom: pk(['#efe9dc', '#2a2a2a', '#d9c6a0']), dupatta: pk(['#d4af37', '#efe9dc', '#b3261e', '#2a4d9b']), s: rr(.92, .97) }];
    const wife = () => [true, {}]; // a saree, from look()
    const oldMan = () => [false, { kurta: true, top: '#f1ede4', bottom: '#f1ede4', hair: '#c4bfb6', specs: true, s: .95 }];
    const oldWoman = () => [true, { top: '#efe9dc', border: '#b3261e', hair: '#c4bfb6', s: .9 }];
    const boy = () => [false, { s: rr(.6, .7), top: pk(KID), bottom: pk(JEANS), full: false, kurta: false, hair: '#17110d' }];
    const kidGirl = () => [true, { salwar: true, s: rr(.6, .7), top: pk(KID), bottom: '#efe9dc', dupatta: null, hair: '#17110d' }];
    c.keep(42, 52); // the Maidan's trees step back behind the hall

    // forecourt
    // (the Maidan's lawn is a decal pulled towards the camera; the paving is pulled further, or far off the lawn shows through it)
    const PAVE = M.flag.clone(); Object.assign(PAVE, { polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, onBeforeCompile: M.flag.onBeforeCompile, customProgramCacheKey: M.flag.customProgramCacheKey });
    k.box(PAVE, 38, .12, 48, 0, 0, 0);
    for (const [x, z] of [[-17.5, 3], [17.5, 3], [-17.5, 16], [17.5, 16]]) { k.box(M.conc, 1.4, .6, 1.4, x, 0, z); k.dome(M.green, .8, x, .6, z, .8, 8); }

    // the hall: a plain concrete block, the brick auditorium rising behind, a glass foyer under the projecting front
    const C = M.conc, W = M.white;
    k.box(C, 32, 12, 12, 0, 0, -17.5); k.box(W, 32.6, .5, 12.6, 0, 12, -17.5);
    k.box(M.brick, 22, 16, 9, 0, 0, -19); k.box(W, 22.6, .4, 9.6, 0, 16, -19);
    k.box(C, 32, 8.2, 3, 0, 4.6, -10); k.box(W, 32.6, .5, 3.6, 0, 12.6, -10); k.box(W, 32.6, .45, 3.4, 0, 4.2, -10);
    // the foyer's glass, stood clear of the block's own face (two faces at one depth flicker)
    k.box(M.glass, 30, 4.3, .2, 0, 0, -11.4); for (let x = -15; x <= 15; x += 2.5) k.box(M.steel, .1, 4.3, .26, x, 0, -11.3);
    for (const x of [-2.2, 2.2]) k.box(M.dark, 2, 2.6, .1, x, 0, -11.25);
    for (const x of [-14, -7, 0, 7, 14]) k.cyl(W, .32, .32, 4.6, x, 0, -9.2, 10);
    k.sign('নন্দন', 8, 3, 0, 9.4, -8.44, 0, '#7a1a1a', '#f8e7b8');
    k.sign('NANDAN · পশ্চিমবঙ্গ চলচ্চিত্র কেন্দ্র', 13, .9, 0, 6.1, -8.44, 0, '#f4efe4', '#3a1a12');
    k.sign('আজকের শো\nপাগলু — ১২টা · ৩টে · ৬টা\nপথের পাঁচালী — ২টো · ৫:৩০\nশোলে — ৯টা', 3.4, 2, 0, 2.6, -11.18, 0, '#141414', '#ffe9a8');
    // lightbox posters: four across the front, two on stands in the forecourt
    const board = (kind, x, y, z, w, h, legs = false) => {
      k.box(M.dark, w + .24, h + .24, .14, x, y - h / 2 - .12, z - .08); const p = poster(kind, w, h); p.position.set(x, y, z + .005); k.extras.push(p);
      if (legs) for (const s of [-1, 1]) k.box(M.dark, .1, y - h / 2 - .12, .1, x + s * w * .4, 0, z - .08);
    };
    board('paglu', -12.6, 8.6, -8.36, 2.8, 4.2); board('pather', -8.8, 8.6, -8.36, 2.8, 4.2); board('sholay', 8.8, 8.6, -8.36, 2.8, 4.2); board('paglu', 12.6, 8.6, -8.36, 2.8, 4.2);
    board('sholay', -5.5, 1.85, -5.5, 1.6, 2.4, true); board('pather', 5.5, 1.85, -5.5, 1.6, 2.4, true);

    // the box office: a window with bars, the queue between ropes
    const bx = -12, bz = -4;
    k.box(W, 5, 3, .2, bx, 0, bz - 1.1); for (const s of [-1, 1]) { k.box(W, .2, 3, 2.4, bx + s * 2.4, 0, bz); k.box(W, .7, 1.05, .2, bx + s * 2.15, 1.05, bz + 1.1); }
    k.box(W, 5, 1.05, .2, bx, 0, bz + 1.1); k.box(W, 5, .9, .2, bx, 2.1, bz + 1.1); k.box(M.wood, 3.8, .08, .45, bx, 1.05, bz + 1.3); k.box(M.red, 5.6, .3, 3, bx, 3, bz + .1);
    for (let i = 0; i < 7; i++) k.box(M.steel, .04, 1.05, .04, bx - 1.5 + i * .5, 1.05, bz + 1.1);
    k.sign('টিকিট কাউন্টার\nTICKETS', 4.2, 1.2, bx, 3.95, bz + 1.25, 0, '#7a1a1a', '#ffe9a8'); k.sign('টিকিট ₹৬০ · ব্যালকনি ₹৮০', 3, .45, bx, 2.55, bz + 1.22, 0, '#f4efe4', '#7a1a1a');
    P(bx, bz - .3, 0, [true, { salwar: true, top: '#2a6d8a', bottom: '#efe9dc' }]); // the clerk behind the window
    for (const s of [-1, 1]) { for (let z = bz + 1.8; z <= bz + 8; z += 2) k.cyl(M.steel, .04, .06, 1, bx + s * .8, 0, z, 6); k.beam(M.red, [bx + s * .8, .95, bz + 1.8], [bx + s * .8, .95, bz + 7.8], .03); }
    const queue = [man(), girl(), oldMan(), man(), wife(), girl(), man()];
    queue.forEach((p, i) => P(bx + rr(-.12, .12), bz + 1.85 + i * .8, PI + rr(-.15, .15), p));
    P(bx + .45, bz + 1.85 + 3 * .8 + .1, PI, boy()); // holding his father's place in the line
    P(bx - .25, bz + 1.85 + 7 * .8, PI + .2, man()); P(bx + .3, bz + 1.85 + 7 * .8 + .05, PI - .2, girl()); // a couple at the back

    // the popcorn cart: a glass case heaped yellow under a striped roof
    const cx = 11, cz = -3, POP = new THREE.MeshStandardMaterial({ color: '#f3d06a', roughness: .9 });
    k.box(M.red, 2, .85, 1, cx, .3, cz); for (const s of [-1, 1]) k.add(M.tyre, new THREE.CylinderGeometry(.28, .28, .08, 12).rotateZ(PI / 2), cx + s * 1.04, .28, cz);
    k.box(M.cglass, 1.8, .85, .9, cx, 1.15, cz); k.add(POP, new THREE.SphereGeometry(.5, 10, 5, 0, PI * 2, 0, PI / 2).scale(1.6, .7, .8), cx, 1.15, cz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.box(M.steel, .04, .85, .04, cx + sx * .88, 1.15, cz + sz * .43); k.box(M.steel, .03, .7, .03, cx + sx * .88, 2, cz + sz * .43); }
    for (let i = 0; i < 6; i++) k.box(i % 2 ? M.white : M.red, .38, .07, 1.3, cx - .95 + i * .38, 2.7, cz);
    k.sign('পপকর্ন · POPCORN', 2.2, .45, cx, 3.05, cz + .5, 0, '#c8102e', '#ffe14d'); k.sign('₹৫০ · ₹৮০', 1.2, .35, cx, .75, cz + .51, 0, '#ffe14d', '#c8102e');
    P(cx, cz - 1.05, 0, [false, { top: '#c8102e', bottom: '#2b2b30', kurta: false }]); // the popcorn wala
    P(cx - .55, cz + 1.25, PI, kidGirl(), 'popcorn'); P(cx + .1, cz + 1.35, PI + .1, wife()); P(cx + .85, cz + 1.45, PI - .25, man(), 'popcorn');

    // benches facing the road, with couples, an old pair, a grandfather and his grandson
    const bench = (x, z) => { k.box(M.wood, 2.4, .08, .55, x, .42, z); k.box(M.wood, 2.4, .5, .06, x, .55, z - .27); for (const s of [-1, 1]) k.box(M.iron, .06, .42, .5, x + s * 1.1, 0, z); };
    for (const x of [-13, -6, 6, 13]) bench(x, 9);
    P(-13.45, 9, 0, man(), 'sit'); P(-12.55, 9, 0, girl(), 'sit');
    P(-6.45, 9, 0, oldMan(), 'sit'); P(-5.55, 9, 0, oldWoman(), 'sit');
    P(5.6, 9, 0, oldMan(), 'sit'); P(6.4, 9.9, PI + .3, boy(), 'popcorn');
    P(12.55, 9, 0, man(), 'sit'); P(13.45, 9, 0, wife(), 'sit');

    // standing about: at the posters, a couple talking, a family, old friends, students
    P(-5.8, -3.9, PI, man()); P(-5.15, -3.85, PI - .1, girl(), 'popcorn'); // reading the Paglu board
    for (const [x, p] of [[4.9, man()], [5.5, girl()], [6.1, oldMan()]]) P(x, -3.8, PI + rr(-.2, .2), p); // and Ray's
    P(-1.4, 2, PI / 2, man()); P(-.75, 2, -PI / 2, girl()); // face to face
    for (const [x, z, p, pose] of [[2.1, 4.6, man()], [3, 4.6, wife()], [2.3, 5.5, kidGirl(), 'popcorn'], [2.9, 5.6, boy()]]) P(x, z, face(x, z, 2.55, 5.1), p, pose);
    P(-3.4, 6.5, face(-3.4, 6.5, -2.6, 6.6), oldMan()); P(-2.6, 6.6, face(-2.6, 6.6, -3.4, 6.5), oldWoman());
    for (const [x, z, p] of [[8.6, 4.6, girl()], [9.5, 4.4, man()], [9.1, 5.4, man()]]) P(x, z, face(x, z, 9.05, 4.8), p);
    P(14.2, 2.4, PI + .1, man()); P(14.8, 2.5, PI - .1, wife()); // a couple by the cart, the woman's arm in his
    P(0, -8.1, 0, [false, { top: '#2a3a5a', bottom: '#2a3a5a', kurta: false }]); // the doorman
    c.roam(30, 10, 0, 15, 5); c.roam(14, 3, 0, -6.5, 2);
  });
}
