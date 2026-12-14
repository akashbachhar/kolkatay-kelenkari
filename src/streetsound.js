// The sound of the street, all synthesised (audio.js holds the context and the noise buffers):
//  - engines: a few voices follow the nearest moving vehicles, each in its kind's voice (taxi and bus diesels, motorbikes, petrol
//    cars) and pitched by its speed, with a Doppler shift as it passes; trams rumble on their rails and clack over the joints;
//  - bus conductors call the route from the door ("Dhormotola, Dhormotola!"), hawkers call by their stalls (streetlife.js),
//    dogs bark now and then, and at dusk a conch is blown in a house somewhere near;
//  - at the temple: three long blows of a conch and a hand bell rung fast, over the old chimes.
// The voices are the browser's own Bengali speech (speechSynthesis, a voice whose lang is bn-IN or bn-BD: Android Chrome and
// Microsoft Edge have one; where none is installed the street is just quiet). The words are written in Bengali so they are
// read as Bengali. Each line gets its own pitch and speed, and is louder the nearer its speaker stands; the browser speaks it
// straight to the speakers, so it has no left and right, and one line is spoken at a time.
// Uses Math.random only: nothing here touches the city's sequence.

const R = Math.random, SP = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
export class StreetSound {
  constructor(snd, lite) {
    this.s = snd; this.lite = lite; this.N = lite ? 3 : 6; this.voices = null; this.pick = 0; this.busy = 0;
    this.conchT = 25 + R() * 30; this.dogT = 8 + R() * 12; this.hawkT = 3; this.tconchT = 6; this.ghantaT = 3; this.calls = new WeakMap();
    // a man's voice: the browsers' Bengali voices known to be male (Microsoft Bashkar and Pradeep; any named male), Indian
    // first; if only a woman's voice is there (Safari's, Google's), it is pitched well down (this.low) to sound like a man
    this.bn = null; if (SP) { const find = () => { const V = SP.getVoices().filter(v => /^bn/i.test(v.lang)), man = v => /bashkar|pradeep|male|man\b|পুরুষ/i.test(v.name) && !/female/i.test(v.name), ind = v => /IN/i.test(v.lang);
      this.bn = V.find(v => man(v) && ind(v)) || V.find(man) || V.find(ind) || V[0] || null; this.low = !!this.bn && !man(this.bn); }; find(); SP.addEventListener?.('voiceschanged', find); }
  }
  get ok() { return this.s.ctx && !this.s.muted; }
  // a silent line spoken inside the player's tap (sound.start): iOS Safari refuses speech that never began in one
  unlock() { if (!SP || this.unlocked) return; this.unlocked = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; SP.speak(u); } catch (e) { /* no speech */ } }
  // a line called out at (x, z): loudness vol (at 10 m), reach in metres. Returns a guess at how long it lasts, or 0 if it was
  // not spoken (no Bengali voice, muted, too far, or another line still being spoken)
  say(text, x, z, vol = .4, reach = 70) {
    const S = this.s; if (!this.ok || !this.bn || SP.speaking || SP.pending) return 0; const a = S.at(x, z, vol, reach); if (!a) return 0;
    const u = new SpeechSynthesisUtterance(text); u.voice = this.bn; u.lang = this.bn.lang;
    u.volume = Math.min(1, a[0] * 2.4); u.pitch = this.low ? .35 + R() * .2 : .75 + R() * .35; u.rate = 1 + R() * .15; // a different man each time, called briskly
    SP.speak(u); return 1.5 + text.length * .08;
  }
  // ── a conch (shankha): a breathy horn, scooping up into the note, three blows; vol at the listener, pan
  conch(vol, pan, f0 = 290 + R() * 50) {
    if (!this.ok) return; const S = this.s, c = S.ctx;
    const out = c.createGain(); out.gain.value = vol; let dst = S.out; if (c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = pan; pn.connect(S.out); dst = pn; } out.connect(dst);
    let t = c.currentTime + .05;
    for (const len of [1.9 + R() * .6, 1.6 + R() * .5, 2.6 + R() * .8]) {
      const o1 = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), bp = c.createBiquadFilter(), g = c.createGain(), nz = c.createBufferSource(), nb = c.createBiquadFilter(), ng = c.createGain();
      o1.type = 'sawtooth'; o2.type = 'triangle'; bp.type = 'bandpass'; bp.frequency.value = f0 * 3.2; bp.Q.value = .9;
      o1.frequency.setValueAtTime(f0 * .93, t); o1.frequency.exponentialRampToValueAtTime(f0, t + .35); o1.frequency.setValueAtTime(f0, t + len - .4); o1.frequency.exponentialRampToValueAtTime(f0 * .9, t + len);
      o2.frequency.setValueAtTime(f0 * 1.86, t); o2.frequency.exponentialRampToValueAtTime(f0 * 2, t + .35); o2.frequency.setValueAtTime(f0 * 2, t + len - .4); o2.frequency.exponentialRampToValueAtTime(f0 * 1.8, t + len);
      lfo.frequency.value = 5.2; lg.gain.value = f0 * .012; lfo.connect(lg); lg.connect(o1.frequency);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .3); g.gain.setValueAtTime(.5, t + len - .35); g.gain.linearRampToValueAtTime(0, t + len);
      nz.buffer = S.white; nz.loop = true; nb.type = 'bandpass'; nb.frequency.value = f0 * 4; nb.Q.value = .7; ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(.12, t + .15); ng.gain.linearRampToValueAtTime(0, t + len);
      o1.connect(bp); o2.connect(bp); bp.connect(g); g.connect(out); nz.connect(nb); nb.connect(ng); ng.connect(out);
      for (const s of [o1, o2, lfo, nz]) { s.start(t); s.stop(t + len + .05); }
      t += len + .5 + R() * .3;
    }
  }
  // a hand bell rung fast during the arati: inharmonic strikes
  ghanta(vol, pan, n = 18 + (R() * 14 | 0)) {
    if (!this.ok) return; const S = this.s, f0 = 1180 + R() * 160;
    for (let i = 0; i < n; i++) { const t = i * (.105 + R() * .03), v = vol * (.7 + R() * .3); S.voice([f0, f0 * 2.76], t, .32, v, pan, 'sine', 9000); S.voice([f0 * 5.4], t, .12, v * .4, pan, 'sine', 12000); }
  }
  bark(x, z) {
    const S = this.s; if (!this.ok) return; const a = S.at(x, z, .32, 90); if (!a) return; const f = 330 + R() * 200, n = 2 + (R() * 3 | 0);
    for (let i = 0; i < n; i++) { const t = i * (.28 + R() * .18); S.voice([f, f * 1.5, f * 2.02], t, .13, a[0] * .3, a[1], 'sawtooth', 1500, .72); }
    S.noise(600, .8, a[0] * .25, .1);
  }

  // ── engines ───────────────────────────────────────────────────────────────────
  // voice for a kind: osc types, firing hz at rest and per m/s, low-pass at rest and per m/s, noise band and its share, loudness
  static kind(k) {
    if (k === 1 || k === 4) return { a: 'sawtooth', b: 'square', f0: 26, fs: 2.4, lp0: 260, lps: 40, nb: 380, nv: .55, vol: .16, gear: 4.5 }; // bus: a deep diesel
    if (k === 0 || k === 10) return { a: 'sawtooth', b: 'square', f0: 34, fs: 3.6, lp0: 380, lps: 55, nb: 900, nv: .4, vol: .1, gear: 5.5 }; // the Ambassador's clatter
    if (k === 5) return { a: 'square', b: 'sawtooth', f0: 42, fs: 7.5, lp0: 700, lps: 70, nb: 1500, nv: .25, vol: .09, gear: 6 }; // motorbike
    if (k === 2) return { tram: true, vol: .2 };
    return { a: 'triangle', b: 'sawtooth', f0: 30, fs: 4.2, lp0: 420, lps: 45, nb: 700, nv: .2, vol: .07, gear: 6.5 }; // petrol cars, police cars
  }
  mkVoice() {
    const S = this.s, c = S.ctx, o1 = c.createOscillator(), o2 = c.createOscillator(), g1 = c.createGain(), g2 = c.createGain(), nz = c.createBufferSource(), nb = c.createBiquadFilter(), ng = c.createGain(), lp = c.createBiquadFilter(), g = c.createGain();
    nz.buffer = S.brown; nz.loop = true; nz.loopStart = R() * 3; nb.type = 'bandpass'; nb.Q.value = .8; lp.type = 'lowpass'; lp.Q.value = .7; g.gain.value = 0;
    o1.connect(g1); o2.connect(g2); g1.connect(lp); g2.connect(lp); nz.connect(nb); nb.connect(ng); ng.connect(lp); lp.connect(g);
    let pn = null; if (c.createStereoPanner) { pn = c.createStereoPanner(); g.connect(pn); pn.connect(S.out); } else g.connect(S.out);
    o1.start(); o2.start(); nz.start(0, R() * 3);
    return { o1, o2, g1, g2, nb, ng, lp, g, pn, v: null, run: 0 };
  }
  // called every frame with the traffic's vehicles, the one the player drives (it has its own engine, audio.js) and dt
  vehicles(V, mine, dt) {
    const S = this.s; if (!S.ctx) return; const c = S.ctx, t = c.currentTime;
    if (!this.voices) this.voices = Array.from({ length: this.N }, () => this.mkVoice());
    const live = v => v !== mine && !v.park && !v.hide && v.k !== 3 && (!v.own || v.k === 6);
    // every 0.2 s: the nearest moving vehicles take the voices (one keeps its voice while it stays among them)
    if ((this.pick -= dt) < 0) {
      this.pick = .2; const near = [];
      for (const v of V) { if (!live(v)) continue; const d = Math.hypot(v.x - S.px, v.z - S.pz); if (d < (v.k === 1 || v.k === 4 || v.k === 2 ? 90 : 70)) near.push([d, v]); }
      near.sort((a, b) => a[0] - b[0]); const want = new Set(near.slice(0, this.N).map(n => n[1]));
      for (const o of this.voices) if (o.v && !want.has(o.v)) { o.v = null; o.g.gain.setTargetAtTime(0, t, .15); }
      for (const v of want) if (!this.voices.some(o => o.v === v)) { const o = this.voices.find(o => !o.v && o.g.gain.value < .004) || this.voices.find(o => !o.v); if (!o) break; o.v = v; o.k = StreetSound.kind(v.k); o.run = 0;
        const K = o.k; if (K.tram) { o.o1.type = 'sine'; o.o2.type = 'sine'; o.nb.frequency.value = 160; } else { o.o1.type = K.a; o.o2.type = K.b; o.nb.frequency.value = K.nb; } }
    }
    for (const o of this.voices) {
      const v = o.v; if (!v) continue; const K = o.k;
      const dx = v.x - S.px, dz = v.z - S.pz, d = Math.max(2, Math.hypot(dx, dz)), sp = Math.abs(v.sp || 0);
      // Doppler: the speed towards the listener raises the pitch, away lowers it
      const fd = v.k === 2 ? (v.dir || 1) : 1, vx = Math.cos(v.a) * fd * (v.sp || 0), vz = -Math.sin(v.a) * fd * (v.sp || 0), dop = 343 / (343 + (vx * dx + vz * dz) / d);
      const pan = Math.max(-1, Math.min(1, (dx * Math.cos(S.yaw) - dz * Math.sin(S.yaw)) / Math.max(d, 4))), fall = 1 / (1 + d / 9);
      if (o.pn) o.pn.pan.setTargetAtTime(pan, t, .05);
      if (S.muted) { o.g.gain.setTargetAtTime(0, t, .05); continue; }
      if (K.tram) { // the rails' rumble rising with speed, the motors' whine, and the wheels over each joint
        o.g1.gain.setTargetAtTime(.05 * Math.min(1, sp / 4), t, .2); o.o1.frequency.setTargetAtTime((120 + sp * 55) * dop, t, .2); o.g2.gain.value = 0;
        o.ng.gain.setTargetAtTime(.25 + Math.min(1, sp / 5) * 1.1, t, .2); o.lp.frequency.setTargetAtTime(260 + sp * 30, t, .2);
        o.g.gain.setTargetAtTime(K.vol * fall * (sp > .3 ? 1 : .25), t, .15);
        o.run += sp * dt; if (o.run > 12.5) { o.run = 0; for (const [dt2, k] of [[0, 1], [.95 / Math.max(sp, 1), .8], [7.5 / Math.max(sp, 1), .9], [8.45 / Math.max(sp, 1), .7]]) setTimeout(() => this.clack(v, k), dt2 * 1000); }
        continue;
      }
      const gear = Math.min(3, Math.floor(sp / K.gear)), hz = (K.f0 + (sp - gear * K.gear) * K.fs * 1.6 + gear * K.fs * 2.2) * dop;
      o.o1.frequency.setTargetAtTime(hz, t, .08); o.o2.frequency.setTargetAtTime(hz * .5, t, .08);
      o.g1.gain.setTargetAtTime(.5, t, .1); o.g2.gain.setTargetAtTime(.35, t, .1); o.ng.gain.setTargetAtTime(K.nv * (1 + sp * .05), t, .1);
      o.lp.frequency.setTargetAtTime((K.lp0 + sp * K.lps) * Math.max(.45, 1 - d / 160), t, .1);
      o.g.gain.setTargetAtTime(K.vol * fall * (.55 + Math.min(.45, sp * .05)), t, .1);
    }
    // a bus's conductor calls its route at the door: as it waits or goes slowly past, now and then
    if (this.busy > t || this.hawkT < 0) return; // a hawker due to call goes first (tick), so the buses do not drown them out
    for (const v of V) {
      if (!(v.k === 1 || v.k === 4) || v === mine) continue; const d = Math.hypot(v.x - S.px, v.z - S.pz); if (d > 45) continue;
      const due = this.calls.get(v) ?? t + 1 + R() * 4; if (!this.calls.has(v)) this.calls.set(v, due);
      if (t < due || (Math.abs(v.sp || 0) > 4 && R() < .7)) continue;
      this.calls.set(v, t + 9 + R() * 12);
      // the route ("Dhormotola! Dhormotola!"), and now and then a word to the passengers after it, in the same voice
      const dn = ROUTE[v.route] || ROUTE.D28B, line = (R() < .5 ? `${dn}! ${dn}! ${dn}!` : `${dn}, ${dn}!`) + (R() < .45 ? ' ' + pick(EXTRA) : '');
      const len = this.say(line, v.x, v.z, .55, 70); if (len) this.busy = t + len + 5 + R() * 6; break; // one at a time, with a breath between
    }
  }
  clack(v, k) { if (!this.ok) return; const S = this.s, a = S.at(v.x, v.z, .5 * k, 90); if (!a) return; S.voice([95], 0, .09, a[0] * .5, a[1], 'sine', 600, .7); S.noise(1100 + R() * 400, 1.4, a[0] * .45, .05); }

  // ── the rest of the street, once a frame: hawkers and dogs near you (life: streetlife.js), the dusk conch, the temple
  tick(dt, life, temple) {
    const S = this.s; if (S.muted && SP?.speaking) SP.cancel(); if (!this.ok) return; const t = S.ctx.currentTime;
    if (temple) {
      if ((this.tconchT -= dt) < 0) { this.tconchT = 35 + R() * 30; this.conch(.06, R() * 1.2 - .6); }
      if ((this.ghantaT -= dt) < 0) { this.ghantaT = 9 + R() * 12; this.ghanta(.012, R() * 1.4 - .7); }
      return;
    }
    // at dusk the households blow their conches: one somewhere near, far off and soft
    if ((this.conchT -= dt) < 0) { this.conchT = 50 + R() * 60; this.conch(.012 + R() * .012, R() * 1.6 - .8); }
    const items = life?.items; if (!items) return;
    if ((this.hawkT -= dt) < 0 && this.busy < t) {
      this.hawkT = 4 + R() * 6; let best = null, bd = 30;
      for (const o of items) { if (!CRY[o.n]) continue; const d = Math.hypot(o.x - S.px, o.z - S.pz); if (d < bd && R() < .8) { bd = d; best = o; } }
      if (best) { const len = this.say(pick(CRY[best.n]), best.x, best.z, .4, 40); if (len) this.busy = t + len + 1; }
    }
    if ((this.dogT -= dt) < 0) {
      this.dogT = 10 + R() * 22; let best = null, bd = 70;
      for (const o of items) { if (o.n !== 'dogSit' && o.n !== 'dogLie') continue; const d = Math.hypot(o.x - S.px, o.z - S.pz); if (d < bd && (o.n === 'dogSit' || R() < .3)) { bd = d; best = o; } }
      if (best) this.bark(best.x, best.z);
      else if (R() < .5) { const a = R() * 6.28, d = 60 + R() * 40; this.bark(S.px + Math.cos(a) * d, S.pz + Math.sin(a) * d); } // somewhere off in the lanes
    }
  }
}
const pick = a => a[(R() * a.length) | 0];
// the routes as their conductors call them (BUS_ROUTES in data.js)
const ROUTE = { D28B: 'ধর্মতলা', 43: 'দক্ষিণেশ্বর', '34B': 'ডানলপ', 46: 'এয়ারপোর্ট', '46B': 'মুনবিম', '34C': 'নোয়াপাড়া', '30A': 'সিঁথি', '214A': 'সোদপুর', 'RT-18': 'কোনা মোড়', 'RT-11': 'বেলুড় মঠ', 'RT-3': 'কদমতলা', '12 SHUTTLE': 'বাদারতলা' };
// what a conductor adds after the route: slow down, a lady is getting off; move up to the back; get on; seats free
const EXTRA = ['আস্তে, লেডিস!', 'পেছন দিকে এগিয়ে যান!', 'উঠে পড়ুন, উঠে পড়ুন!', 'সিট খালি আছে, উঠে আসুন!'];
// what the sellers call, by stall
const CRY = { tea: ['চা! গরম চা!', 'চা, চা, চা!', 'লেবু চা, দুধ চা!'], phuchka: ['ফুচকা! ফুচকা!', 'টক জলের ফুচকা!'], muri: ['ঝালমুড়ি! ঝালমুড়ি!', 'মশলা মুড়ি, ঝালমুড়ি!'] };
