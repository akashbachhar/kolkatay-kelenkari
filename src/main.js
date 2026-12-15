import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { ASSETS, loadSurfaces, loadProps, loadPeople, doneLoading } from './assets.js';
import { prepPeople } from './chars.js';
import { makeProps } from './props.js';
import { makeStreetLife } from './streetlife.js';
import { initMats } from './kit.js';
import { buildWorld } from './world.js';
import { Traffic } from './traffic.js';
import { Player } from './player.js';
import { Hud } from './hud.js';
import { People } from './people.js';
import { Sound, Music } from './audio.js';
import { initTouch } from './touch.js';
import { Menu } from './menu.js';
import { folk, roams, anims, LM } from './landmarks.js';
import { Ferry } from './ferry.js';
import { Drive } from './drive.js';
import { Puja } from './puja.js';
import { Police } from './police.js';
import { Score, PTS } from './score.js';
import { makeFx } from './fx.js';
import { DayNight, PRESETS } from './daynight.js';
import { nearestRoad } from './world.js';
import * as collide from './collide.js';
import { RACE, LOCKED, ROADS, BRIDGE, DAK, COPS } from './data.js';
import { Couples } from './couples.js';
import { Account } from './account.js';
import { riverside, riverLife } from './riverside.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
// phones and tablets: touch controls, lighter rendering
const TOUCH = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && Math.min(innerWidth, innerHeight) < 900);
// phones get multisampled edges too (resolved on the chip by their tiled GPUs, so cheap). They still have no sun shadows:
// the evening sun is ~7° up, so its shadows barely show on the ground (the sky light does most of the lighting), and a
// shadow pass would cost a second drawing of the city; the budget goes to sharpness, clean edges, colour and textures
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.25 : 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !TOUCH; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// tone mapping: ACES keeps the warm, saturated evening; AgX (?tm=agx, exposure matched) was tried and looked grey and flat
const TM = Q.get('tm') === 'agx' ? [THREE.AgXToneMapping, .86] : [THREE.ACESFilmicToneMapping, .82];
renderer.toneMapping = TM[0]; renderer.toneMappingExposure = TM[1];
// phones have no post-processing passes, so the desktop's colour grade (fx.js: saturation, warm highlights, cool shadows)
// is done inside the tone mapping instead, in every material's own shader, at no cost; the vignette is a CSS overlay
if (TOUCH && !Q.has('tm')) {
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
    `vec3 CustomToneMapping( vec3 color ) { float l = dot( color, vec3( .2126, .7152, .0722 ) );
      color = max( mix( vec3( l ), color, 1.16 ), 0.0 );
      color *= mix( vec3( .95, .99, 1.06 ), vec3( 1.06, 1.0, .93 ), smoothstep( .03, .8, l ) );
      return ACESFilmicToneMapping( color ); }`);
  renderer.toneMapping = THREE.CustomToneMapping;
  const v = document.createElement('div'); v.id = 'vig'; v.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse 75% 70% at 50% 48%,transparent 55%,rgba(10,6,4,.42) 100%)';
  renderer.domElement.after(v);
}
const HDR_SUN_U = .6, ENV_I = 1; // where the sun is in the evening sky picture (tools/assets.mjs prints it); how strongly it lights
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, .3, 12000);

async function start() {
  // (the account screen came first, in boot.js: this file is only loaded once the player is through it)
  // real assets (Poly Haven, CC0) are fetched while the fonts load: the evening sky for reflections and ambient light, and the ground textures; phones get half-size files
  const hdrP = new RGBELoader().loadAsync(ASSETS + `hdri/evening_${TOUCH ? '512' : '1k'}.hdr`).catch(e => { console.warn('evening sky not loaded, using the painted one', e); return null; });
  const surfP = Q.get('assets') === '0' ? Promise.resolve(null) : loadSurfaces(renderer, TOUCH); // ?assets=0: the painted textures, to compare
  const propsP = Q.get('assets') === '0' ? Promise.resolve(null) : loadProps(renderer, TOUCH); // street props (chairs, crates, drums…); none with ?assets=0
  const peopleP = Q.get('assets') === '0' || Q.get('people') === '0' ? Promise.resolve(null) : loadPeople(); // the walking crowd from models; ?people=0: the drawn ones
  try { await Promise.race([Promise.all([document.fonts.load('700 36px "Baloo Da 2"', 'কলকাতা'), document.fonts.load('700 36px "Baloo Da 2"', 'Kolkata')]), new Promise(r => setTimeout(r, 2500))]); } catch { }
  // the loading bar: each stage of building the city reports in, and PLAY only appears once everything is ready and the first frames have been drawn
  const prog = async (p, txt) => { $('load').firstElementChild.textContent = `${txt} ${p}%`; $('load').lastElementChild.firstElementChild.style.width = p + '%'; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); };
  const music = new Music(TOUCH); // composed in the background while the city is built
  await prog(4, 'Fetching the streets…');
  const surf = await surfP;
  await prog(8, 'Painting the walls…');
  initMats(TOUCH, surf);
  await prog(30, 'Raising the landmarks…');
  // late-afternoon sun over the Hooghly, hazy Kolkata sky
  // evening: the sun about 7 degrees up in the west-south-west, setting over the Hooghly
  const sunDir = new THREE.Vector3(-.92, .13, .37).normalize();
  const mkSky = () => { const s = new Sky(); s.userData.noAO = true; s.scale.setScalar(10000); const u = s.material.uniforms; u.turbidity.value = 14; u.rayleigh.value = 2.8; u.mieCoefficient.value = .018; u.mieDirectionalG.value = .93; u.sunPosition.value.copy(sunDir);
    s.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );', 'gl_FragColor = vec4( min( retColor, vec3( 1.25 ) ), 1.0 );'); }; return s; }; // the sky's own sun is capped: no blinding flare
  const sky = mkSky(); scene.add(sky);
  const pm = new THREE.PMREMGenerator(renderer), hdr = await hdrP;
  if (hdr) { // the photographed sky lights and reflects; our painted sky stays the one you see. Turned so its sun (at u = .6 in the picture) sits where ours is
    scene.environment = pm.fromEquirectangular(hdr).texture; hdr.dispose();
    scene.environmentRotation.y = (HDR_SUN_U - .5) * 2 * Math.PI - Math.atan2(sunDir.z, sunDir.x); scene.environmentIntensity = ENV_I;
  } else { const es = new THREE.Scene(); es.add(mkSky()); scene.environment = pm.fromScene(es, 0, .1, 20000).texture; scene.environmentIntensity = 1.05; }
  pm.dispose();
  scene.fog = new THREE.FogExp2(0xd9b596, .00105); // dusty evening haze
  const hemi = new THREE.HemisphereLight(0xdfe4f2, 0x9a7c62, 1.75); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffc49a, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 1, far: 900 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .4;
  scene.add(sun, sun.target);
  // picture quality: 2 High (ambient occlusion, bloom, grade), 1 Medium (bloom, grade), 0 Low (plain). G changes it; it steps down by itself if the frame rate is poor
  const fx = makeFx(renderer, scene, camera, sun); fx.maxPR = TOUCH ? 1.6 : 9; fx.set(Q.has('gfx') ? +Q.get('gfx') : TOUCH ? 0 : 1); // desktops start on Medium (bloom and grade); High adds ambient occlusion, on G
  if (TOUCH) fx.mobile(Q.has('mq') ? +Q.get('mq') : 3); // phones: their own ladder (fx.js), starting at the top and stepping down if the frame rate is poor
  const note = s => { const w = $('ptsWhy'); w.style.color = ''; w.textContent = s; w.classList.add('on'); clearTimeout(fx.nt); fx.nt = setTimeout(() => w.classList.remove('on'), 2200); };
  const gfxNote = () => { const w = $('ptsWhy'); w.style.color = ''; w.textContent = 'Graphics · ' + fx.names[fx.tier]; w.classList.add('on'); clearTimeout(fx.nt); fx.nt = setTimeout(() => w.classList.remove('on'), 2200); };
  addEventListener('keydown', e => { if (e.code === 'KeyG' && !e.repeat) { fx.set((fx.tier + 2) % 3); fx.auto = false; gfxNote(); } });
  // the sun's disc and glow, kept far away along the sun direction
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,248,225,1)'); gr.addColorStop(.09, 'rgba(255,236,190,1)'); gr.addColorStop(.12, 'rgba(255,170,90,.75)'); gr.addColorStop(.35, 'rgba(255,120,60,.22)'); gr.addColorStop(1, 'rgba(255,90,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); sp.scale.setScalar(900); scene.add(sp); return sp; })();
  // the orange-pink band along the western horizon around the setting sun
  const band = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,125,40,.95)'); gr.addColorStop(.4, 'rgba(255,95,60,.5)'); gr.addColorStop(.75, 'rgba(225,80,105,.16)'); gr.addColorStop(1, 'rgba(200,80,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); sp.material.opacity = .45; sp.scale.set(9000, 1500, 1); scene.add(sp); return sp; })();

  const world = buildWorld(scene);
  // the clock: the sun, sky, light and every glow follow the hour (daynight.js); C shows it with the day / evening / night switch, T steps through them
  const dn = new DayNight({ scene, renderer, sky, sun, hemi, glow, band, clouds: world.clouds, lite: TOUCH, exp0: renderer.toneMappingExposure,
    envRot: d => { if (hdr) scene.environmentRotation.y = (HDR_SUN_U - .5) * 2 * Math.PI - Math.atan2(d.z, d.x); } });
  if (Q.has('time')) dn.set(+Q.get('time'));
  const river = Q.get('river') === '0' ? { update() { } } : riverside(scene); // the riverside walk on the east bank: before the couples, props and street life, which use it
  await prog(62, 'Putting taxis on the road…');
  const traffic = new Traffic(scene); await prog(76, 'Filling the streets…');
  const pk = prepPeople(await peopleP); // the people models (chars.js), or null: then everyone is drawn (human.js)
  traffic.riders(pk, TOUCH); // the buses fill up with them
  const player = new Player(scene, camera, renderer.domElement, pk, TOUCH), hud = new Hud(), people = new People(scene, folk, roams, TOUCH ? 26 : 48, TOUCH, pk), sound = new Sound(music, TOUCH);
  const couples = new Couples(scene, pk, TOUCH); player.couples = couples; // in the Victoria Memorial's gardens and round the Race Course
  let police; player.onStep = fast => sound.step(fast);
  player.onPunch = (x, z, fx, fz) => { // a person or an officer within reach falls; any officer within 50 m makes it a case
    const who = people.hitAt(x, z, fx, fz, sound), cop = who ? null : police.hitAt(x, z, fx, fz); sound.punch(!!(who || cop));
    if (who) { Score.add(PTS.person, 'Hit a passer-by'); police.offence(who.x, who.z, 'person'); }
  };
  const props = makeProps(scene, await propsP, TOUCH); // after the buildings, stalls and standing people, so props keep clear of them
  const life = Q.get('life') === '0' ? { update() { } } : makeStreetLife(scene, pk, TOUCH, riverLife); // hawkers, rickshaws, dogs, adda: after the props, from their own seed
  const ferry = new Ferry(scene, player, hud, sound); if (Q.get('zone') === 'dak') ferry.jump('dak');
  for (const k of ['x', 'z']) if (Q.has(k)) player.pos[k] = +Q.get(k);
  for (const k of ['yaw', 'pitch', 'dist', 'heading']) if (Q.has(k)) player[k] = +Q.get(k);
  const drive = new Drive(player, traffic, sound, hud, camera, people);
  police = new Police(scene, player, drive, hud, sound, pk, TOUCH); player.police = police; drive.police = police;
  const puja = new Puja(scene, player, sound, camera);
  collide.settle(); // everything is placed: the houses Metro and Quest replaced stop being solid, their own walls start (collide.js)
  window.kk = { props, life, couples, race: RACE, drive, puja, police, player, scene, camera, renderer, hud, sound, people, traffic, ferry };

  let playing = false; const dom = renderer.domElement, ov = $('overlay');
  const lock = () => { if (!TOUCH) dom.requestPointerLock?.()?.catch?.(() => { }); };
  const go = () => { playing = true; dn.set(Q.has('time') ? +Q.get('time') : PRESETS[1][2]); sound.start(); ov.classList.add('hide'); ov.classList.remove('home'); $('hud').classList.add('on'); lock(); }; // every game starts in the evening (17:00), whatever the loading and the intro took
  // phones: the grid button opens the menu (menu.js: map, leaderboard, places, controls, swiped between); tapping the points opens it at the places
  const menu = TOUCH ? new Menu(hud, Account) : null;
  if (TOUCH) initTouch(player, dom, { map: () => menu.toggle(0), sound: () => sound.cycle() });
  $('bHelp').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); hud.toggleHelp(); }); $('keys').addEventListener('pointerdown', () => hud.toggleHelp(false)); $('plist').addEventListener('pointerdown', e => { e.stopPropagation(); hud.togglePlaces(false); }); $('points').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); menu ? menu.toggle(2) : hud.togglePlaces(); });
  // before play: what earns points, the places to find, the controls
  Score.load();
  { const pgs = [...document.querySelectorAll('#intro .pg')]; let pi = -1;
    $('places').innerHTML = LM.map(l => `<span class="${Score.found.has(l.n) ? 'ok' : ''}">${l.n}</span>`).join('');
    $('ctl').innerHTML = document.querySelector('#keys .kb').innerHTML; { const t = $('ctl2'); t.id = 'ctl'; t.className = 'tc'; t.innerHTML = document.querySelector('#keys .tc').innerHTML; }
    const page = () => { sound.start(); pi++; if (pi >= pgs.length) { ov.classList.remove('pages'); return go(); } ov.classList.add('pages'); pgs.forEach((e, i) => e.classList.toggle('on', i === pi)); $('pgno').textContent = `${Score.BN(pi + 1)} / ${Score.BN(pgs.length)}`; $('next').textContent = pi === pgs.length - 1 ? 'Start ▶' : 'Next ›'; };
    window.kkPage = page; $('next').onclick = page; }
  $('play').onclick = () => playing ? lock() : window.kkPage(); dom.addEventListener('click', () => { if (playing && !police.busted && document.pointerLockElement !== dom) lock(); });
  window.kkLock = lock;
  // Esc (the mouse let go) pauses the whole game and brings back the title screen: the world stops, sound is suspended,
  // and nothing reaches the game until CONTINUE (or Enter) takes the mouse again; the title hides once it has it
  let paused = false;
  const pause = on => {
    if (on === paused) return; paused = on; player.paused = drive.paused = on; ov.classList.toggle('hide', !on); ov.classList.toggle('paused', on); $('play').textContent = 'CONTINUE';
    if (on) { hud.toggleHelp(false); hud.togglePlaces(false); Account.toggleBoard(false); if (hud.open) hud.toggleMap(); menu?.close(); }
    if (on) { player.keys = {}; player.joy.x = player.joy.y = 0; } if (sound.ctx) on ? sound.ctx.suspend() : sound.ctx.resume(); if (!on) clock.getDelta();
  };
  document.addEventListener('pointerlockchange', () => pause(playing && !TOUCH && !police.busted && document.pointerLockElement !== dom));
  addEventListener('keydown', e => { if (paused) { if (e.code === 'Enter') lock(); return; } if (e.code === 'KeyM' && playing) hud.toggleMap(); if (e.code === 'KeyC' && playing) { showClock(); hud.toggleHelp(); } if (e.code === 'KeyT' && playing) { const i = PRESETS.findIndex(p => p[2] > dn.h + .01); setTime(PRESETS[i < 0 ? 0 : i][2]); } if (e.code === 'KeyP' && playing) { Account.toggleBoard(false); hud.togglePlaces(); } if (e.code === 'KeyL' && playing) { hud.togglePlaces(false); Account.toggleBoard(); } if (e.code === 'KeyN' && playing) note({ on: 'Music & sound on', nomusic: 'Music off', off: 'All sound off' }[sound.cycle()]); if (e.code === 'Enter' && !playing && !ov.classList.contains('acct')) window.kkPage(); });
  const fit = () => { camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 72 : 58; camera.updateProjectionMatrix(); fx.size(); };
  addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250)); fit();
  if (Q.has('auto')) go();

  const clock = new THREE.Clock(); let t = 0, open = false, oc = 0, clk = 0;
  const showClock = () => { $('clkT').textContent = dn.label; $('clkP').textContent = dn.part; for (const b of document.querySelectorAll('#clock button')) b.classList.toggle('on', Math.abs(+b.dataset.h - dn.h) < .02); };
  const setTime = h => { dn.set(h); showClock(); note('Time · ' + dn.label + ' · ' + dn.part); };
  for (const b of document.querySelectorAll('#clock button')) b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); setTime(+b.dataset.h); });
  showClock();
  // window.kkManual stops the clock so a recorder can step frames itself with kk.step(dt); window.kkCam(camera, t) can take over the camera
  if (/[?&]rec=1/.test(location.search)) window.kkManual = true; // recorder mode: frames only advance on kk.step
  const frame = (dt, skip) => {
    t += dt;
    sound.listen(player.pos, player.yaw); traffic.update(dt, player.pos, playing ? sound : null); people.update(dt, player.pos, traffic); couples.update(dt, player.pos);
    if (playing && (oc -= dt) < 0) { oc = 1; open = !!player.zone || player.ride || nearestRoad(player.pos.x, player.pos.z).d > 45; }
    if (playing) { const tmp = !!player.zone && !player.ride; sound.tick(dt, open, tmp); sound.street.vehicles(traffic.v, drive.v, dt); sound.street.tick(dt, life, tmp); } // the street's own sounds (streetsound.js)
    music.mood(police.busted ? 'none' : (puja.t >= 0 || player.zone) && !player.ride ? 'temple' : police.wanted ? (police.cases >= 3 ? 'chase' : 'alert') : 'explore');
    ferry.update(dt, t, playing); for (const f of anims) f(t);
    if (playing) { const L = LOCKED.find(q => Math.hypot(player.pos.x - q.x, player.pos.z - q.z) < q.r), el = $('lock'); if ((L?.html || '') !== el.dataset.h) { el.dataset.h = L?.html || ''; el.innerHTML = L?.html || ''; el.classList.toggle('on', !!L); if (L) { const s = LM.find(l => l.n === 'Sonagachi'); if (s) Score.find(s); } } }
    if (playing && RACE.horses.length && Math.hypot(player.pos.x - RACE.x, player.pos.z - RACE.z) < RACE.a + 30) for (const h of RACE.horses) { // a galloping horse knocks people over
      const hx = RACE.x + h.g.position.x, hz = RACE.z + h.g.position.z, fx = Math.cos(h.g.rotation.y), fz = -Math.sin(h.g.rotation.y);
      for (const d of [1.1, 0, -.9]) {
        const px = hx + fx * d, pz = hz + fz * d;
        if (Math.hypot(player.pos.x - px, player.pos.z - pz) < .85) { const sx = player.pos.x - px, sz = player.pos.z - pz, l = Math.hypot(sx, sz) || 1; if (player.knock(fx * .8 + sx / l * .6, fz * .8 + sz / l * .6)) { sound.yelp(player.pos.x, player.pos.z); sound.punch(true); } }
        people.hitAt(px, pz, fx, fz, sound);
      }
    }
    drive.playing = playing; drive.update(dt); if (playing) police.update(dt);
    if (playing) { player.update(dt, traffic, people); drive.camera(); puja.update(dt, t); Account.tick(dt, Score.pts); } else { player.yaw += dt * .05; player.update(0, traffic); }
    if (playing && !menu?.on) dn.tick(dt); dn.place(player.pos, camera.position); if (playing && hud.help && (clk -= dt) < 0) { clk = .5; showClock(); } // (the clock stands still while the phone's menu is open)
    world.update(t, camera.position); river.update(camera.position); props.update(camera.position); life.update(camera.position); if (playing) hud.update(player);
    if (window.kkCam) window.kkCam(camera, t, dt);
    if (!skip) fx.render(t);
  };
  let ft = 0, fn = 0, warm = 0; fx.auto = !Q.has('gfx');
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); const l = $('load'); ov.classList.remove('hide', 'pages'); $('play').style.display = 'none'; l.style.display = 'block'; l.textContent = 'The graphics ran out of memory. Close other tabs and reload.'; });
  renderer.setAnimationLoop(() => { const raw = clock.getDelta(), dt = Math.min(.05, raw); if (window.kkManual || paused) return; frame(dt);
    if (playing && fx.auto && (TOUCH ? fx.plv > 0 : fx.tier > 0) && document.visibilityState === 'visible' && raw < .5) { if ((warm += raw) > 1.5) { ft += raw; fn++; if (ft > 2.5) { if (fn / ft < (TOUCH ? 28 : 32)) { if (TOUCH) fx.mobile(fx.plv - 1); else { fx.set(fx.tier - 1); gfxNote(); } warm = 0; } ft = fn = 0; } } } });
  Object.assign(window.kk, { fx, collide, step: (dt, skip) => frame(dt, skip), LM, ROADS, BRIDGE, DAK, COPS, dn, go: () => go() });
  await prog(84, 'Warming up…');
  try { await renderer.compileAsync(scene, camera); } catch (e) { }
  // send every building, vehicle, person and texture to the graphics card now, behind the loading bar, instead of
  // in the middle of play the first time each comes into view (that was the stutter after PLAY)
  await prog(93, 'Sending the city to the graphics card…');
  { const keep = [], rt = new THREE.WebGLRenderTarget(8, 8), au = renderer.shadowMap.autoUpdate;
    scene.traverse(o => { keep.push([o, o.visible, o.frustumCulled, o.isInstancedMesh ? o.count : -1]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count = o.instanceMatrix.count; });
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = au; rt.dispose();
    for (const [o, v, f, c] of keep) { o.visible = v; o.frustumCulled = f; if (c >= 0) o.count = c; }
    // the painted canvases are on the card now and never change: free their copies in memory
    const seen = new Set(); scene.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) for (const k in m) { const t = m[k]; if (!t || !t.isTexture || seen.has(t.source)) continue; seen.add(t.source);
      const im = t.image; if (im instanceof HTMLCanvasElement && t.version > 0) { t.image = { width: im.width, height: im.height }; im.width = im.height = 0; }
      if (t.isCompressedTexture && t.version > 0 && t.mipmaps?.length) { t.userData.mips = t.mipmaps.length; t.mipmaps = []; } } }); } // the same for the downloaded (KTX2) ones
  doneLoading();
  if (!window.kkManual) await new Promise(r => setTimeout(r, 900)); // let the first frames through behind the title
  await prog(100, 'Ready');
  $('load').style.display = 'none'; $('play').style.display = 'inline-block';
}
start().catch(e => { console.error(e); $('load').textContent = 'Could not start: ' + e.message; });
