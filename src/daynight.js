import * as THREE from 'three';

// Day and night: a virtual clock (one game day in DAY real seconds, 2.4 minutes) moves the sun along Kolkata's own path (latitude 22.6°,
// the winter sun, declination −15°), and the sky, light, fog, exposure, the sun's glow, the horizon band, the stars and moon,
// and everything that glows (lamps, lit windows, signs, headlights) follow it. The tuned evening look is the key at the sun's
// height at 17:00, so that hour looks as the game always did. After sunset a moon lights the city from high in the south-east.
export const DAY = 144; // real seconds per game day: ten game minutes a second
const LAT = 22.6 * Math.PI / 180, DEC = -15 * Math.PI / 180;
export const PRESETS = [['day', 'Day', 12], ['evening', 'Evening', 17], ['night', 'Night', 21.5]];

// keys by the sun's height (sin of its elevation): the 0.14 row is the game's original evening
const K = [ // night: moonlight and the warm bounce of the street lamps off the road, so streets and people stay readable
  { e: -1, sun: 0, sc: '#ffc49a', moon: .9, hs: '#6a7fb8', hg: '#6e5236', hi: 2.1, env: .35, fog: '#1c2438', fd: .001, exp: 1.3, lit: 1.5, band: 0, star: 1, cl: .16, glow: 0, tb: 14 },
  { e: -.16, sun: 0, sc: '#ffc49a', moon: .9, hs: '#6a7fb8', hg: '#6e5236', hi: 2.1, env: .35, fog: '#1c2438', fd: .001, exp: 1.3, lit: 1.5, band: 0, star: .7, cl: .16, glow: 0, tb: 14 },
  { e: -.06, sun: 0, sc: '#ff8a5a', moon: .45, hs: '#7a7fae', hg: '#5e4430', hi: 1.7, env: .45, fog: '#3e3a56', fd: .001, exp: 1.08, lit: 1.3, band: .35, star: .08, cl: .35, glow: 0, tb: 14 },
  { e: .02, sun: 1.3, sc: '#ff9560', moon: 0, hs: '#c4c4e0', hg: '#8a6a58', hi: 1.6, env: .8, fog: '#c99a86', fd: .00105, exp: .86, lit: 1.05, band: .6, star: 0, cl: .8, glow: 1, tb: 14 },
  { e: .14, sun: 2.5, sc: '#ffc49a', moon: 0, hs: '#dfe4f2', hg: '#9a7c62', hi: 1.75, env: 1, fog: '#d9b596', fd: .00105, exp: .82, lit: 1, band: .45, star: 0, cl: 1, glow: 1, tb: 14 },
  // day: kept warm and hazy like the evening, not white: a golden sun, the dusty haze, a lower exposure
  { e: .3, sun: 2.4, sc: '#ffd2a4', moon: 0, hs: '#d9d9e4', hg: '#9a7c62', hi: 1.5, env: .9, fog: '#d6bea2', fd: .001, exp: .72, lit: .2, band: .1, star: 0, cl: 1, glow: .8, tb: 11 },
  { e: .6, sun: 2.5, sc: '#ffdcb4', moon: 0, hs: '#d4dae8', hg: '#988068', hi: 1.45, env: .85, fog: '#d2c0a8', fd: .00095, exp: .68, lit: .08, band: 0, star: 0, cl: 1, glow: .6, tb: 9 },
  { e: 1, sun: 2.5, sc: '#ffdcb4', moon: 0, hs: '#d4dae8', hg: '#988068', hi: 1.45, env: .85, fog: '#d2c0a8', fd: .00095, exp: .68, lit: .08, band: 0, star: 0, cl: 1, glow: .6, tb: 9 },
];
const C = new THREE.Color(), C2 = new THREE.Color();
const lerpCol = (a, b, f, out) => out.set(a).lerp(C2.set(b), f);

export class DayNight {
  // o: { scene, renderer, sky, sun, hemi, glow, band, clouds, envRot(dir), exp0, lite }
  constructor(o) {
    Object.assign(this, o); this.h = 17; this.dir = new THREE.Vector3(); this.moonDir = new THREE.Vector3(.35, .62, .45).normalize(); this.bandDir = new THREE.Vector3();
    this.base = new Map(); this.scanT = 0; this.litNow = -1;
    // stars: one draw, on a sphere inside the sky box (which is 10 km across), fading in after dusk
    const n = o.lite ? 700 : 1400, p = new Float32Array(n * 3), s = new Float32Array(n); let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, y = Math.abs(u) * .97 + .03, r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * 4400, y * 4400, Math.sin(a) * r * 4400], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe6ff', size: o.lite ? 2.2 : 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
    this.stars.frustumCulled = false; this.stars.userData.noAO = true; this.stars.renderOrder = -2; o.scene.add(this.stars);
    // the moon: a soft disc
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(250,250,240,1)'); gr.addColorStop(.22, 'rgba(236,238,230,1)'); gr.addColorStop(.26, 'rgba(180,195,230,.35)'); gr.addColorStop(1, 'rgba(120,140,200,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
    c.fillStyle = 'rgba(160,160,150,.35)'; for (const [x, y, r] of [[56, 58, 5], [70, 66, 4], [62, 74, 3]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthWrite: false, transparent: true, toneMapped: false, opacity: 0 })); this.moon.scale.setScalar(520); o.scene.add(this.moon);
    this.set(17);
  }
  // the sun's direction at hour h (x east, y up, z south)
  sunAt(h, v = this.dir) {
    const H = (h - 12) * Math.PI / 12, cd = Math.cos(DEC), sd = Math.sin(DEC);
    const east = -cd * Math.sin(H), north = sd * Math.cos(LAT) - cd * Math.cos(H) * Math.sin(LAT), up = sd * Math.sin(LAT) + cd * Math.cos(H) * Math.cos(LAT);
    return v.set(east, up, -north).normalize();
  }
  get label() { const m = Math.floor(((this.h % 24) + 24) % 24 * 60), hh = Math.floor(m / 60), mm = m % 60; return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; }
  get part() { const h = this.h; return h < 5 ? 'Night' : h < 7 ? 'Dawn' : h < 11 ? 'Morning' : h < 15.5 ? 'Day' : h < 18 ? 'Evening' : h < 19.5 ? 'Dusk' : 'Night'; }
  set(h) { this.h = ((h % 24) + 24) % 24; this.apply(); this.scan(true); }
  tick(dt) { this.h = (this.h + dt * 24 / DAY) % 24; this.apply(); if ((this.scanT -= dt) < 0) this.scan(false); }
  key() { const e = this.dir.y; let i = 0; while (i < K.length - 2 && K[i + 1].e < e) i++; const a = K[i], b = K[i + 1], f = THREE.MathUtils.clamp((e - a.e) / (b.e - a.e), 0, 1); return [a, b, f]; }
  apply() {
    const d = this.sunAt(this.h), [a, b, f] = this.key(), L = k => a[k] + (b[k] - a[k]) * f; this.k = { L, a, b, f };
    const sky = this.sky.material.uniforms; sky.turbidity.value = L('tb'); sky.sunPosition.value.set(d.x, d.y + .07 * THREE.MathUtils.clamp((.12 - d.y) / .12, 0, 1), d.z).normalize(); // the sky keeps its glow a little after sunset (twilight)
    const moonI = L('moon'), sunI = L('sun'), night = moonI > sunI;
    this.sun.intensity = sunI + moonI; lerpCol(a.sc, b.sc, f, this.sun.color); if (night) this.sun.color.lerp(C.set('#9fb4ff'), Math.min(1, moonI / .3));
    this.light = night ? this.moonDir : d;
    lerpCol(a.hs, b.hs, f, this.hemi.color); lerpCol(a.hg, b.hg, f, this.hemi.groundColor); this.hemi.intensity = L('hi');
    this.scene.environmentIntensity = L('env'); this.envRot(d);
    lerpCol(a.fog, b.fog, f, this.scene.fog.color); this.scene.fog.density = L('fd');
    this.renderer.toneMappingExposure = this.exp0 * L('exp') / .82;
    this.glow.material.opacity = L('glow'); this.glow.visible = d.y > -.05; this.glow.scale.setScalar(900 - 300 * THREE.MathUtils.clamp((d.y - .14) / .4, 0, 1));
    this.band.material.opacity = L('band'); this.bandDir.set(d.x, .015, d.z).normalize();
    this.stars.material.opacity = L('star'); this.stars.visible = L('star') > .01;
    this.moon.material.opacity = Math.min(1, moonI * 2.2); this.moon.visible = moonI > .01;
    if (this.clouds) { const c = L('cl'); this.clouds.material.color.setRGB(c, c, Math.min(1, c * 1.06)); }
    this.lit = L('lit');
  }
  // everything that glows: base strengths are taken the first time a material is seen (they are the evening's), then scaled.
  // Materials marked userData.ownGlow (the police lights) are left alone; additive glows (the lamps' pools on the road) fade by colour
  scan(force) {
    this.scanT = 1; const lit = this.lit;
    if (!force && Math.abs(lit - this.litNow) < .01 && this.scene.children.length === this.nKids) { this.walk(lit, true); return; }
    this.nKids = this.scene.children.length; this.walk(lit, false); this.litNow = lit;
  }
  walk(lit, onlyNew) {
    const seen = new Set();
    this.scene.traverse(o => { if (!o.material || o.isSprite || o.isPoints) return; for (const m of [].concat(o.material)) {
      if (seen.has(m) || m.userData.ownGlow) continue; seen.add(m); let b = this.base.get(m);
      if (b === undefined) { b = m.isMeshStandardMaterial && m.emissiveIntensity > 0 && (m.emissive.r + m.emissive.g + m.emissive.b > 0 || m.emissiveMap) ? { e: m.emissiveIntensity } : m.isMeshBasicMaterial && m.blending === THREE.AdditiveBlending ? { c: m.color.clone() } : null; this.base.set(m, b); }
      else if (onlyNew) continue;
      if (!b) continue; if (b.e !== undefined) m.emissiveIntensity = b.e * lit; else m.color.copy(b.c).multiplyScalar(lit); // (above 1 at night: the lamps' pools glow brighter)
    } });
  }
  // per frame: lights follow the player, the discs and band follow the camera
  place(player, camera) {
    this.sun.position.copy(player).addScaledVector(this.light, 420); this.sun.target.position.copy(player);
    this.glow.position.copy(camera).addScaledVector(this.dir, 8000); this.band.position.copy(camera).addScaledVector(this.bandDir, 8000);
    this.stars.position.copy(camera); this.moon.position.copy(camera).addScaledVector(this.moonDir, 4300);
  }
}
