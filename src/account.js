// Player accounts, high scores, play time and the daily / weekly leaderboard, kept in Supabase.
// Optional: without logging in the game plays as before (a guest), and if the keys are missing or the
// server cannot be reached it carries on. The database is only reached through the functions in
// supabase/schema.sql. Play time is counted quietly (never shown) and sent every 30 s with the highest
// score reached since the last send; the server keeps the best of each. The player's best shows under
// the points; the leaderboard (today and this week side by side, top 10) only opens with L in the game.
const URL = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY, STORE = 'kk-acct-v1';
const $ = id => document.getElementById(id), BEAT = 30, TOP = 10;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

async function rpc(fn, args, keepalive) {
  if (!URL || !KEY) throw new Error('offline');
  // never wait for ever: a free Supabase project that has gone to sleep can take a while to answer the first call
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 15000);
  try {
    const r = await fetch(`${URL}/rest/v1/rpc/${fn}`, { method: 'POST', keepalive, signal: ac.signal, headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
    if (!r.ok) throw new Error('http ' + r.status);
    return r.status === 204 ? null : r.json();
  } finally { clearTimeout(tm); }
}

const MSG = {
  taken: 'That name is already taken. Pick another.', bad_name: 'Name: 3–16 letters, digits or _ only.',
  bad_pin: 'The PIN must be exactly 6 digits.', wrong: 'Wrong name or PIN.', locked: 'Too many wrong PINs. Try again in 10 minutes.',
  repeat: 'The two PINs are not the same.', net: 'Cannot reach the server. You can still play as a guest.',
  slow: 'The server is taking too long. Try again, or play as a guest.',
};

const CSS = `
#acct{width:min(420px,92vw);margin:0 0 18px;font-size:15px;background:rgba(23,19,15,.62);padding:14px 16px 12px;border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,.35);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
#acct form{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#acct .tabs{grid-column:1/3;display:flex;justify-content:center;gap:4px;margin-bottom:2px}
#acct .tabs button,#acct .lnk{border:0;background:none;color:var(--paper);font:700 15px "Baloo Da 2",system-ui;opacity:.6;cursor:pointer;padding:2px 12px;border-bottom:2px solid transparent}
#acct .tabs button.on{opacity:1;color:var(--taxi);border-color:var(--taxi)}
#acct input{min-width:0;border:2px solid rgba(244,236,216,.35);background:rgba(23,19,15,.7);color:var(--paper);font:600 16px "Baloo Da 2",system-ui;padding:6px 10px;border-radius:4px;-webkit-user-select:text;user-select:text}
#acct input:focus{outline:none;border-color:var(--taxi)}
#acct .full{grid-column:1/3}
#acct #aPin2{display:none}#acct.reg #aPin2{display:block}#acct.reg #aPin{grid-column:auto}#acct #aPin{grid-column:1/3}
#acct #aGo{grid-column:1/3;border:0;background:var(--taxi);color:var(--ink);font:800 16px "Baloo Da 2",system-ui;padding:6px;border-radius:4px;cursor:pointer}
#acct #aGo:disabled{opacity:.5}
#aMsg{grid-column:1/3;min-height:1.2em;font-weight:700;color:#ff8a7a;font-size:14px}#aMsg.ok{color:#9be29b}
#aChk:empty{display:none}#aChk{grid-column:1/3;font-size:13px;font-weight:700;margin-top:-4px;min-height:1em;text-align:left}#aChk.no{color:#ff8a7a}#aChk.yes{color:#9be29b}
#acct .anote{display:none;grid-column:1/3;margin:0;font-size:13px;line-height:1.35;text-align:left;background:rgba(242,193,24,.12);border-left:4px solid var(--taxi);padding:6px 10px}
#acct.reg .anote{display:block}
#acct .guest{display:block;margin:10px auto 0;font-size:14px;opacity:.75;text-decoration:underline}#acct .guest:hover{opacity:1}
#acct .who{font-size:19px}#acct .who b{color:var(--taxi)}#acct .who #aOut{display:block;margin:8px auto 0;font-size:14px;text-decoration:underline}
#aCont{display:block;margin:14px auto 0;border:0;background:var(--red);color:#fff;font:800 20px "Baloo Da 2",system-ui;padding:9px 40px;border-radius:4px;cursor:pointer;box-shadow:0 4px 0 #6d140f}
/* step one: the account screen comes first; the loading bar and PLAY only after it, and it never comes back */
#overlay.acct #load,#overlay.acct #play{display:none!important}#overlay:not(.acct) #acct{display:none}
/* paused: clicks go through the title to the log out beside the best score */
#overlay.paused{pointer-events:none}#overlay.paused>*{pointer-events:auto}
#acct .who,#acct.in form,#acct.in .guest{display:none}#acct.in .who{display:block}
#overlay.pages #acct{display:none}
#board{display:none;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:7;width:min(760px,96vw);max-height:94vh;overflow:hidden;background:rgba(23,19,15,.96);border:5px solid var(--ink);box-shadow:0 0 0 2px var(--taxi),0 20px 60px rgba(0,0,0,.6);padding:clamp(8px,2vh,14px) clamp(12px,2.5vw,24px) clamp(6px,1.5vh,12px);color:var(--paper);pointer-events:auto;font-size:16px}
#board.on{display:block}body.board #touch{display:none!important}
#board h4{margin:0 0 .4em;font-size:1.5em;color:var(--taxi);text-align:center}
#board .cols{display:grid;grid-template-columns:1fr 1fr;gap:0 2em}
#board h5{margin:0 0 .3em;font-size:1.05em;text-align:center;color:var(--taxi);letter-spacing:.08em;text-transform:uppercase}
#board ol{list-style:none;margin:0;padding:0;font-weight:600}
#board li{display:grid;grid-template-columns:2.4em 1fr auto;gap:.5em;padding:.12em 2px;border-bottom:1px solid rgba(255,255,255,.1);white-space:nowrap}
#board li span{overflow:hidden;text-overflow:ellipsis}
#board li i{font-style:normal;opacity:.6}#board li b{color:var(--taxi)}#board li.me{background:rgba(242,193,24,.15)}
#board .gap{display:block;opacity:.5;text-align:center;border:0;line-height:.8}
#board .none{display:block;opacity:.65;text-align:center;border:0;padding:.6em 0;white-space:normal}
#board p{text-align:center;opacity:.75;margin:.6em 0 0;font-size:.85em}#board p:empty{display:none}
#board small{display:block;text-align:center;margin-top:.6em;opacity:.6;font-size:.8em}
#best{display:none;position:absolute;right:0;top:100%;font-size:14px;line-height:1;font-weight:700;color:#fff;white-space:nowrap}#best span{color:#f2c118}
#bOut{margin-left:8px;border:1px solid rgba(255,255,255,.55);background:rgba(23,19,15,.55);color:#fff;font:700 11px "Baloo Da 2",system-ui;padding:2px 7px 1px;border-radius:3px;cursor:pointer;pointer-events:auto;vertical-align:1px}#bOut.sure{background:#b3261e;border-color:#b3261e}
body.kkin #best{display:block}
body.kkin #ptsWhy{margin-top:18px}
@media (max-width:520px),(max-height:480px){body.touch.kkin #where{margin-top:14px}body.touch #best{font-size:12px}}
@media (max-height:500px){#acct{margin-bottom:8px}#acct form{gap:5px}#acct input{padding:3px 8px}#acct .anote{font-size:12px;padding:4px 8px}}
`;

export const Account = {
  name: null, token: null, best: 0, mode: 'login', on: false, bo: false,
  acc: 0, t: 0, hi: 0, shown: -1,

  // step one of the title: log in, register, carry on as the remembered player, or play as a guest; then onDone (the
  // loading bar and PLAY). skip: straight on (?auto=1)
  init({ onDone, skip } = {}) {
    this.onDone = onDone;
    if (!URL || !KEY) { $('overlay').classList.remove('acct'); return onDone?.(); } // no keys: no accounts, the game as before
    this.on = true;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const box = document.createElement('div'); box.id = 'acct';
    box.innerHTML = `
      <div class="who">Welcome back, <b id="aName"></b> · best <b id="aBest">0</b><button type="button" id="aCont">CONTINUE ▶</button><button type="button" class="lnk" id="aOut">Not you? Log out</button></div>
      <form id="aForm" autocomplete="on" novalidate>
        <div class="tabs"><button type="button" data-m="login" class="on">Log in</button><button type="button" data-m="reg">Register</button></div>
        <input id="aUser" class="full" placeholder="User name" maxlength="16" autocomplete="username" autocapitalize="off" spellcheck="false">
        <div id="aChk"></div>
        <input id="aPin" placeholder="6-digit PIN" inputmode="numeric" pattern="[0-9]*" maxlength="6" type="password" autocomplete="current-password">
        <input id="aPin2" placeholder="Repeat PIN" inputmode="numeric" pattern="[0-9]*" maxlength="6" type="password" autocomplete="new-password">
        <p class="anote">⚠ This name and PIN are only for saving your scores on the leaderboard and getting them back later. <b>Remember them</b>: a forgotten PIN cannot be recovered.</p>
        <button id="aGo" type="submit">Log in</button>
        <div id="aMsg"></div>
      </form>
      <button type="button" class="lnk guest" id="aGuest">Play as guest (your score will not be saved)</button>`;
    $('overlay').insertBefore(box, $('load')); if (skip) { $('overlay').classList.remove('acct'); onDone?.(); } else $('overlay').classList.add('acct');
    const bd = document.createElement('div'); bd.id = 'board';
    bd.innerHTML = `<h4>Leaderboard</h4><div class="cols"><div><h5>Today</h5><ol id="bD"></ol></div><div><h5>This week</h5><ol id="bW"></ol></div></div><p id="bNote"></p><small>Press L to close</small>`;
    document.body.appendChild(bd);
    const bs = document.createElement('div'); bs.id = 'best'; bs.innerHTML = 'BEST <span>0</span><button type="button" id="bOut">Log out</button>'; $('points')?.appendChild(bs);

    // typing in the boxes must not reach the game's keys (Enter would start, WASD would walk)
    for (const ev of ['keydown', 'keyup']) box.addEventListener(ev, e => e.stopPropagation());
    box.querySelectorAll('.tabs button').forEach(b => b.onclick = () => this.setMode(b.dataset.m));
    $('aForm').onsubmit = e => { e.preventDefault(); this.submit(); };
    $('aOut').onclick = () => this.logout(); $('aCont').onclick = $('aGuest').onclick = () => this.done();
    // in the game, beside the best: log out (a second tap within 3 s confirms; the game goes on as a guest)
    $('bOut').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const b = e.currentTarget;
      if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Sure?'; clearTimeout(this.st); this.st = setTimeout(() => { b.classList.remove('sure'); b.textContent = 'Log out'; }, 3000); return; }
      clearTimeout(this.st); b.classList.remove('sure'); b.textContent = 'Log out'; this.logout(); });
    for (const id of ['aPin', 'aPin2']) $(id).addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); });
    $('aUser').addEventListener('input', () => this.checkName());
    bd.addEventListener('pointerdown', e => { e.stopPropagation(); this.toggleBoard(false); });

    // back on a later visit: carry on logged in
    try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s?.token) { this.show(s.name, s.best || 0, s.token);
      rpc('resume', { p_token: s.token }).then(r => r?.error ? this.clear() : this.set(r)).catch(() => { }); } } catch (e) { }
    // leaving the page: send what is left
    addEventListener('pagehide', () => this.flush(true));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.flush(true); });
  },

  setMode(m) {
    this.mode = m; $('acct').classList.toggle('reg', m === 'reg');
    $('acct').querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    $('aGo').textContent = m === 'reg' ? 'Register' : 'Log in'; $('aPin').autocomplete = m === 'reg' ? 'new-password' : 'current-password';
    this.say(''); this.checkName();
  },
  say(t, ok) { const e = $('aMsg'); e.textContent = t; e.classList.toggle('ok', !!ok); },
  checkName() { // while registering: is the name free?
    clearTimeout(this.ct); const c = $('aChk'), n = $('aUser').value.trim(); c.textContent = ''; c.className = '';
    if (this.mode !== 'reg' || !n) return;
    if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) { c.textContent = '3–16 letters, digits or _'; c.className = 'no'; return; }
    this.ct = setTimeout(() => rpc('name_free', { p_name: n }).then(free => { if ($('aUser').value.trim() !== n) return;
      c.textContent = free ? '✓ Name available' : '✗ This name already exists. Pick another.'; c.className = free ? 'yes' : 'no'; }).catch(() => { }), 350);
  },
  async submit() {
    const n = $('aUser').value.trim(), p = $('aPin').value, reg = this.mode === 'reg';
    if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) return this.say(MSG.bad_name);
    if (!/^\d{6}$/.test(p)) return this.say(MSG.bad_pin);
    if (reg && $('aPin2').value !== p) return this.say(MSG.repeat);
    if (this.busy) return; this.busy = true; const go = $('aGo'), label = go.textContent;
    go.disabled = true; go.textContent = reg ? 'Registering…' : 'Logging in…'; this.say('');
    try { const r = await rpc(reg ? 'register' : 'login', { p_name: n, p_pin: p });
      if (r?.error) this.say(MSG[r.error] || r.error); else { this.set(r); $('aPin').value = $('aPin2').value = ''; this.done(); } }
    catch (e) { this.say(e.name === 'AbortError' ? MSG.slow : MSG.net); }
    go.disabled = false; go.textContent = label; this.busy = false;
  },
  done() { if (!$('overlay').classList.contains('acct')) return; $('overlay').classList.remove('acct'); document.activeElement?.blur?.(); this.onDone?.(); },
  keep() { try { localStorage.setItem(STORE, JSON.stringify({ name: this.name, token: this.token, best: this.best })); } catch (e) { } },
  set(r) { this.show(r.name, r.best, r.token); this.keep(); },
  show(name, best, token) { this.name = name; this.best = best; this.token = token; $('aName').textContent = name; $('aBest').textContent = best; $('acct').classList.add('in'); document.body.classList.add('kkin'); this.showBest(0); },
  clear() { this.name = this.token = null; this.best = 0; $('acct').classList.remove('in'); document.body.classList.remove('kkin'); try { localStorage.removeItem(STORE); } catch (e) { } },
  logout() { const t = this.token; this.flush(); this.clear(); if (t) rpc('logout', { p_token: t }).catch(() => { }); },
  showBest(pts) { // under the points: the best ever, which the score of this visit can beat as it goes
    const b = Math.max(this.best, pts); if (b === this.shown) return; this.shown = b;
    const e = $('best'); if (e) e.querySelector('span').textContent = b; $('aBest').textContent = b;
  },

  // called every frame while playing (paused or hidden frames never get here)
  tick(dt, pts) {
    if (!this.token) return;
    this.acc += dt; this.hi = Math.max(this.hi, pts); this.showBest(pts);
    if ((this.t += dt) >= BEAT) this.flush();
  },
  flush(leaving) {
    if (!this.token || (this.acc < 1 && this.hi <= 0)) return null;
    const secs = Math.round(this.acc), score = this.hi; this.acc = 0; this.t = 0; this.hi = 0;
    return rpc('beat', { p_token: this.token, p_secs: secs, p_score: score }, leaving).then(r => {
      if (r?.error === 'expired') return this.clear();
      if (r?.best != null && r.best > this.best) { this.best = r.best; this.keep(); }
    }).catch(() => { this.acc += secs; this.hi = Math.max(this.hi, score); }); // try again with the next beat
  },

  toggleBoard(v) {
    if (!this.on) return; this.bo = v ?? !this.bo; $('board').classList.toggle('on', this.bo); document.body.classList.toggle('board', this.bo);
    if (this.bo) this.loadBoard();
  },
  async loadBoard() {
    const N = $('bNote'); $('bD').innerHTML = $('bW').innerHTML = ''; N.textContent = 'Loading…';
    try { await this.flush(); // the score of this visit first, so it is on the board
      const [d, w] = await Promise.all(['d', 'w'].map(k => rpc('board', { p_kind: k, p_token: this.token })));
      const fill = (el, r, when) => {
        const rows = r.rows.filter(x => x.rank <= TOP), me = r.me;
        const li = x => `<li class="${me && x.name === me.name ? 'me' : ''}"><i>#${x.rank}</i><span>${esc(x.name)}</span><b>${x.score}</b></li>`;
        el.innerHTML = !rows.length ? `<li class="none">No scores yet ${when}</li>` : rows.map(li).join('') + (me && !rows.some(x => x.name === me.name) ? `<li class="gap">⋯</li>${li(me)}` : '');
      };
      fill($('bD'), d, 'today'); fill($('bW'), w, 'this week');
      N.textContent = this.token ? '' : 'Log in on the title screen (Esc) to get on the board.';
    } catch (e) { N.textContent = MSG.net; }
    this.fit();
  },
  fit() { // one panel, no scrolling: the text shrinks until it all fits the screen
    const b = $('board'); let f = 16; b.style.fontSize = f + 'px';
    while (b.scrollHeight > b.clientHeight + 1 && f > 9) b.style.fontSize = (f -= .5) + 'px';
  },
};
