// Player accounts, high scores, play time and the daily / weekly leaderboard, kept in Supabase.
// Optional: without logging in the game plays as before (a guest), and if the keys are missing or the
// server cannot be reached it says so once and carries on. The database is only reached through the
// functions in supabase/schema.sql. Play time is counted quietly (never shown) and sent every 30 s
// with the highest score reached since the last send; the server keeps the best of each.
const URL = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY, STORE = 'kk-acct-v1';
const $ = id => document.getElementById(id), BEAT = 30;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

async function rpc(fn, args, keepalive) {
  if (!URL || !KEY) throw new Error('offline');
  const r = await fetch(`${URL}/rest/v1/rpc/${fn}`, { method: 'POST', keepalive, headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
  if (!r.ok) throw new Error('http ' + r.status);
  return r.status === 204 ? null : r.json();
}

const MSG = {
  taken: 'That name is already taken. Pick another.', bad_name: 'Name: 3–16 letters, digits or _ only.',
  bad_pin: 'The PIN must be exactly 6 digits.', wrong: 'Wrong name or PIN.', locked: 'Too many wrong PINs. Try again in 10 minutes.',
  repeat: 'The two PINs are not the same.', net: 'Cannot reach the server. You can still play as a guest.',
};

const CSS = `
#acct{width:min(420px,92vw);margin:0 0 18px;font-size:15px}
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
#acct .guest{font-size:13px;opacity:.7;margin-top:6px}
#acct .who{font-size:17px}#acct .who b{color:var(--taxi)}
#acct .who,#acct.in form,#acct.in .guest{display:none}#acct.in .who{display:block}
#acct .bb{margin-top:8px}
#overlay.pages #acct{display:none}
#board{display:none;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:7;width:min(440px,94vw);max-height:90vh;overflow:auto;background:rgba(23,19,15,.96);border:5px solid var(--ink);box-shadow:0 0 0 2px var(--taxi),0 20px 60px rgba(0,0,0,.6);padding:14px 22px 12px;color:var(--paper);pointer-events:auto}
#board.on{display:block}body.board #touch{display:none!important}
#board h4{margin:0 0 6px;font-size:24px;color:var(--taxi);text-align:center}
#board .tabs{display:flex;justify-content:center;gap:6px;margin-bottom:10px}
#board .tabs button{border:0;background:none;color:var(--paper);font:700 16px "Baloo Da 2",system-ui;opacity:.6;cursor:pointer;padding:2px 12px;border-bottom:2px solid transparent}
#board .tabs button.on{opacity:1;color:var(--taxi);border-color:var(--taxi)}
#board ol{list-style:none;margin:0;padding:0;font-size:16px;font-weight:600}
#board li{display:grid;grid-template-columns:2.4em 1fr auto;gap:8px;padding:3px 2px;border-bottom:1px solid rgba(255,255,255,.1)}
#board li i{font-style:normal;opacity:.6}#board li b{color:var(--taxi)}#board li.me{background:rgba(242,193,24,.15)}
#board .gap{opacity:.5;text-align:center;border:0}
#board p{text-align:center;opacity:.75;margin:10px 0 0;font-size:14px}
#board small{display:block;text-align:center;margin-top:10px;opacity:.6}
#plist .bb{display:block;margin:8px auto 0}
.bb{border:2px solid var(--taxi);background:rgba(23,19,15,.6);color:var(--taxi);font:800 15px "Baloo Da 2",system-ui;padding:4px 16px;border-radius:4px;cursor:pointer;pointer-events:auto}
@media (max-height:500px){#acct{margin-bottom:8px}#acct form{gap:5px}#acct input{padding:3px 8px}#acct .anote{font-size:12px;padding:4px 8px}}
`;

export const Account = {
  name: null, token: null, best: 0, mode: 'login', on: false, kind: 'd',
  acc: 0, t: 0, hi: 0,

  init({ onBoard } = {}) {
    if (!URL || !KEY) return; // no keys: no accounts, the game as before
    this.on = true;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const box = document.createElement('div'); box.id = 'acct';
    box.innerHTML = `
      <div class="who">Playing as <b id="aName"></b> · best <b id="aBest">0</b> <button type="button" class="lnk" id="aOut">Log out</button></div>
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
      <div class="guest">Or just press PLAY as a guest: your score will not be saved.</div>
      <button type="button" class="bb" id="aBoard">🏆 Leaderboard</button>`;
    $('overlay').insertBefore(box, $('load'));
    const bd = document.createElement('div'); bd.id = 'board';
    bd.innerHTML = `<h4>Leaderboard</h4><div class="tabs"><button type="button" data-k="d" class="on">Today</button><button type="button" data-k="w">This week</button></div><ol id="bList"></ol><p id="bNote"></p><small>Tap to close · L in game</small>`;
    document.body.appendChild(bd);
    if ($('plist')) { const b = document.createElement('button'); b.className = 'bb'; b.textContent = '🏆 Leaderboard'; $('plist').insertBefore(b, $('plist').lastElementChild);
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); onBoard?.(); this.toggleBoard(true); }); }

    // typing in the boxes must not reach the game's keys (Enter would start, WASD would walk)
    for (const ev of ['keydown', 'keyup']) box.addEventListener(ev, e => e.stopPropagation());
    box.querySelectorAll('.tabs button').forEach(b => b.onclick = () => this.setMode(b.dataset.m));
    $('aForm').onsubmit = e => { e.preventDefault(); this.submit(); };
    $('aOut').onclick = () => this.logout();
    $('aBoard').onclick = () => this.toggleBoard(true);
    for (const id of ['aPin', 'aPin2']) $(id).addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); });
    $('aUser').addEventListener('input', () => this.checkName());
    bd.addEventListener('pointerdown', e => { e.stopPropagation(); if (!e.target.closest('.tabs')) this.toggleBoard(false); });
    bd.querySelectorAll('.tabs button').forEach(b => b.addEventListener('pointerdown', e => { e.stopPropagation(); this.kind = b.dataset.k; this.loadBoard(); }));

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
    $('aGo').disabled = true; this.say('');
    try { const r = await rpc(reg ? 'register' : 'login', { p_name: n, p_pin: p });
      if (r?.error) this.say(MSG[r.error] || r.error); else { this.set(r); $('aPin').value = $('aPin2').value = ''; } }
    catch (e) { this.say(MSG.net); }
    $('aGo').disabled = false;
  },
  set(r) { this.show(r.name, r.best, r.token); try { localStorage.setItem(STORE, JSON.stringify({ name: r.name, token: r.token, best: r.best })); } catch (e) { } },
  show(name, best, token) { this.name = name; this.best = best; this.token = token; $('aName').textContent = name; $('aBest').textContent = best; $('acct').classList.add('in'); },
  clear() { this.name = this.token = null; this.best = 0; $('acct').classList.remove('in'); try { localStorage.removeItem(STORE); } catch (e) { } },
  logout() { const t = this.token; this.flush(); this.clear(); if (t) rpc('logout', { p_token: t }).catch(() => { }); },

  // called every frame while playing (paused or hidden frames never get here)
  tick(dt, pts) {
    if (!this.token) return;
    this.acc += dt; this.hi = Math.max(this.hi, pts);
    if ((this.t += dt) >= BEAT) this.flush();
  },
  flush(leaving) {
    if (!this.token || (this.acc < 1 && this.hi <= 0)) return;
    const secs = Math.round(this.acc), score = this.hi; this.acc = 0; this.t = 0; this.hi = 0;
    rpc('beat', { p_token: this.token, p_secs: secs, p_score: score }, leaving).then(r => {
      if (r?.error === 'expired') return this.clear();
      if (r?.best != null && r.best !== this.best) { this.best = r.best; try { localStorage.setItem(STORE, JSON.stringify({ name: this.name, token: this.token, best: r.best })); } catch (e) { } }
    }).catch(() => { this.acc += secs; this.hi = Math.max(this.hi, score); }); // try again with the next beat
  },

  toggleBoard(v) {
    if (!this.on) return; this.bo = v ?? !this.bo; $('board').classList.toggle('on', this.bo); document.body.classList.toggle('board', this.bo);
    if (this.bo) { this.flush(); this.loadBoard(); }
  },
  async loadBoard() {
    $('board').querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.k === this.kind));
    const L = $('bList'), N = $('bNote'); L.innerHTML = ''; N.textContent = 'Loading…';
    try { await new Promise(r => setTimeout(r, 250)); // let a beat sent just now land first
      const r = await rpc('board', { p_kind: this.kind, p_token: this.token }), me = r.me;
      const li = x => `<li class="${me && x.rank === me.rank && x.name === me.name ? 'me' : ''}"><i>#${x.rank}</i><span>${esc(x.name)}</span><b>${x.score}</b></li>`;
      L.innerHTML = r.rows.map(li).join('') + (me && !r.rows.some(x => x.name === me.name) ? `<li class="gap">⋯</li>${li(me)}` : '');
      N.textContent = !r.rows.length ? `No scores yet ${this.kind === 'w' ? 'this week' : 'today'}. Be the first!` : this.token ? '' : 'Log in on the title screen to get on the board.';
    } catch (e) { N.textContent = MSG.net; }
  },
};
