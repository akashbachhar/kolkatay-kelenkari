import { ROADS, BANK, RIVER_W, MAIDAN, AREAS, X0, X1, Z0, Z1, BRIDGE as B, DAK } from './data.js';
import { LM, mapRoads } from './landmarks.js';
// the name of a map-only street (mapRoads) under (x, z), if on it
const mapRoadAt = (x, z) => { for (const r of mapRoads) if (r.p) for (let i = 0; i < r.p.length - 1; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r.w / 2 + 4) return r.n; } return null; };
import { nearestRoad } from './world.js';
import { Score } from './score.js';

const K = .8, $ = id => document.getElementById(id); let OX = X0, OZ = Z0;
const mx = x => (x - OX) * K, mz = z => (z - OZ) * K;

export class Hud {
  constructor() {
    this.mini = $('mini').getContext('2d'); this.big = $('big'); this.n = 0; this.open = false; this.dak = false;
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w * K; c.height = h * K; const g = c.getContext('2d'); g.fillStyle = '#e4dccb'; g.fillRect(0, 0, c.width, c.height); g.lineJoin = g.lineCap = 'round'; return [c, g]; };
    { const [c, g] = mk(X1 - X0, Z1 - Z0), path = (pts, close) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(mx(p[0]), mz(p[1])) : g.moveTo(mx(p[0]), mz(p[1]))); if (close) g.closePath(); };
      path([...BANK, ...BANK.map(p => [p[0] - RIVER_W, p[1]]).reverse()], true); g.fillStyle = '#8fb6c9'; g.fill();
      path(MAIDAN, true); g.fillStyle = '#b4cf95'; g.fill();
      for (const [col, ex] of [['#b3aa97', 3], ['#fffdf6', 0]]) for (const r of ROADS.concat(mapRoads.filter(r => r.p))) { path(r.p); g.strokeStyle = col; g.lineWidth = r.w * K * .8 + ex; g.stroke(); }
      for (const r of mapRoads) if (r.area) { path(r.area, true); g.fillStyle = '#c9bfa9'; g.fill(); g.strokeStyle = '#a89d86'; g.lineWidth = 2; g.stroke(); } // a later landmark's footprint (Quest Mall)
      g.strokeStyle = '#7d858c'; g.lineWidth = 9; g.beginPath(); g.moveTo(mx(B.x), mz(B.z)); g.lineTo(mx(B.x + B.dx * 340), mz(B.z + B.dz * 340)); g.stroke();
      g.fillStyle = '#5d7f93'; g.font = 'italic 600 30px Georgia,serif'; g.save(); g.translate(mx(-930), mz(330)); g.rotate(-1.05); g.fillText('H o o g h l y', 0, 0); g.restore(); this.city = c; }
    { OX = DAK.bx - 430; OZ = DAK.z - 330; const [c, g] = mk(720, 660), rc = (x, z, w, h, col) => { g.fillStyle = col; g.fillRect(mx(x), mz(z), w * K, h * K); };
      rc(DAK.bx - RIVER_W, DAK.z - 330, RIVER_W, 660, '#8fb6c9'); rc(DAK.bx + 2, DAK.z - 116, 204, 232, '#b4cf95'); rc(DAK.bx + 4, DAK.z - 92, 153, 184, '#f4eedf');
      for (const [lx, lz, w, d] of [[-12, -80, 27, 27], [30, -80, 24, 18], [-52, -80, 17, 13], [0, -13, 21, 17], [-89, -88, 6, 132], [89, -88, 6, 132], [-50, -154, 78, 6], [50, -154, 78, 6]]) rc(DAK.bx - lz - d / 2, DAK.z + lx - w / 2, d, w, '#c9a98a');
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) rc(DAK.bx + 9.5, DAK.z + s * (17.6 + i * 11.2) - 3.5, 7, 7, '#c9a98a');
      g.strokeStyle = '#7d858c'; g.lineWidth = 8; g.beginPath(); g.moveTo(mx(DAK.bx + 70), mz(DAK.z - 335)); g.lineTo(mx(DAK.bx - 280), mz(DAK.z - 335)); g.stroke();
      g.fillStyle = '#5d7f93'; g.font = 'italic 600 26px Georgia,serif'; g.save(); g.translate(mx(DAK.bx - 90), mz(DAK.z + 120)); g.rotate(-Math.PI / 2); g.fillText('H o o g h l y', 0, 0); g.restore(); this.dakMap = c; }
    this.setZone(false);
  }
  setZone(d) { this.dak = d; this.base = d ? this.dakMap : this.city; OX = d ? DAK.bx - 430 : X0; OZ = d ? DAK.z - 330 : Z0; }
  toggleHelp(v) { this.help = v ?? !this.help; $('keys').classList.toggle('on', this.help); if (this.help && this.open) this.toggleMap(); if (this.help) this.togglePlaces(false); }
  togglePlaces(v) { // every place, ticked once found, and the count
    this.pl = v ?? !this.pl; const e = $('plist'); e.classList.toggle('on', this.pl); document.body.classList.toggle('plist', this.pl); if (!this.pl) return; if (this.open) this.toggleMap(); if (this.help) this.toggleHelp(false);
    e.firstElementChild.textContent = this.fillPlaces(); const g = $('places2');
    // one page, no scrolling: the text shrinks (and so more columns fit) until the whole list fits the screen
    let f = 15; g.style.fontSize = f + 'px'; while (e.scrollHeight > e.clientHeight + 1 && f > 7) g.style.fontSize = (f -= .5) + 'px';
  }
  // the list of places, found ones ticked; returns the count line (the phone menu shows it scrolling, at full size)
  fillPlaces() { const g = $('places2'); g.style.fontSize = ''; g.innerHTML = LM.map(l => `<span class="${Score.found.has(l.n) ? 'ok' : ''}">${l.n}</span>`).join(''); return `Found ${LM.filter(l => Score.found.has(l.n)).length} / ${LM.length}`; }
  toggleMap() { if (!this.open && this.help) this.toggleHelp(false); if (!this.open && this.pl) this.togglePlaces(false); this.open = !this.open; this.big.style.display = this.open ? 'block' : 'none'; this.n = 0; }
  // the phone menu's map page (menu.js): the big map is drawn into this canvas, sized to its page, while it shows
  mapTo(c) { this.tgt = c; this.n = 0; }
  update(pl) {
    const p = pl.pos, n = this.n++;
    if (!!pl.zone !== this.dak) this.setZone(!!pl.zone);
    if (n % 12 === 0) {
      const r = nearestRoad(p.x, p.z); let a = AREAS[0], bd = 1e9;
      for (const e of AREAS) { const d = (e.p[0] - p.x) ** 2 + (e.p[1] - p.z) ** 2; if (d < bd) { bd = d; a = e; } }
      if (!pl.ride && !pl.held) for (const l of LM) if (l.r > 0 && !Score.found.has(l.n) && Math.hypot(l.x - p.x, l.z - p.z) < Math.max(22, l.r * .8)) Score.find(l);
      $('road').textContent = pl.ride ? 'On the Hooghly' : r.d < 12 ? r.s.n : mapRoadAt(p.x, p.z) || ''; $('area').textContent = a.n;
      if (pl.edge) this.toast(pl.zone ? '<small>DAKSHINESWAR</small>Take the ferry back from the ghat' : '<small>CITY LIMIT</small>More of Kolkata is coming soon', 1);
    }
    if (n % 2 === 0) {
      const g = this.mini, Z = 1.05 / K;
      g.save(); g.clearRect(0, 0, 200, 200); g.beginPath(); g.arc(100, 100, 97, 0, 7); g.clip(); g.fillStyle = pl.ride ? '#8fb6c9' : '#e4dccb'; g.fillRect(0, 0, 200, 200);
      g.translate(100, 100); g.rotate(pl.yaw); g.scale(Z, Z); g.translate(-mx(p.x), -mz(p.z)); g.drawImage(this.base, 0, 0);
      for (const l of LM) { if (!Score.found.has(l.n)) continue; g.beginPath(); g.arc(mx(l.x), mz(l.z), 4.5, 0, 7); g.fillStyle = /Metro$/.test(l.n) ? '#2a5bd7' : /Police/.test(l.n) ? '#1b2a55' : '#d99a1c'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); }
      g.translate(mx(p.x), mz(p.z)); g.rotate(Math.PI - pl.heading); g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3.5); g.lineTo(-6, 7); g.closePath(); g.fillStyle = '#c0261c'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#fff'; g.stroke();
      g.restore();
      g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(100 + 86 * Math.sin(pl.yaw), 100 - 86 * Math.cos(pl.yaw), 9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 11px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 100 + 86 * Math.sin(pl.yaw), 100.5 - 86 * Math.cos(pl.yaw));
    }
    if ((this.open || this.tgt) && n % 20 === 0) {
      const c = this.tgt || this.big, box = this.tgt?.parentElement, bw = box ? box.clientWidth - 16 : innerWidth * .9, bh = box ? box.clientHeight - 16 : innerHeight * .9;
      const s = Math.min(bh / this.base.height, bw / this.base.width), g = c.getContext('2d');
      c.width = this.base.width * s; c.height = this.base.height * s; g.drawImage(this.base, 0, 0, c.width, c.height);
      // places: gold = landmarks, blue square = metro, navy = police; labels skip spots that would overlap
      const kind = l => /Metro$/.test(l.n) ? 1 : /Police/.test(l.n) ? 2 : 0, pts = LM.filter(l => Score.found.has(l.n)).map(l => ({ l, k: kind(l), x: mx(l.x) * s, y: mz(l.z) * s })), boxes = [];
      for (const q of pts) { g.beginPath(); if (q.k === 1) g.rect(q.x - 4, q.y - 4, 8, 8); else g.arc(q.x, q.y, q.k ? 3.5 : 4.5, 0, 7); g.fillStyle = ['#d99a1c', '#2a5bd7', '#1b2a55'][q.k]; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); boxes.push([q.x - 5, q.y - 5, q.x + 5, q.y + 5]); }
      g.lineJoin = 'round'; g.textBaseline = 'middle';
      for (const q of [...pts].sort((a, b) => a.k - b.k)) {
        const t = q.l.n.replace(/ Metro$/, '').replace(/ Police Station$/, ' P.S.').replace(/ Police Headquarters$/, ' Police HQ'); g.font = q.k ? '600 10px system-ui' : '700 11px system-ui';
        const w = g.measureText(t).width, h = q.k ? 11 : 12;
        for (const [dx, dy, al] of [[0, -11, 'center'], [0, 11, 'center'], [7, 0, 'left'], [-7, 0, 'right']]) {
          const x0 = al === 'center' ? q.x - w / 2 : al === 'left' ? q.x + dx : q.x + dx - w, y0 = q.y + dy - h / 2, b = [x0 - 1, y0, x0 + w + 1, y0 + h];
          if (b[0] < 2 || b[2] > c.width - 2 || b[1] < 2 || b[3] > c.height - 2 || boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
          boxes.push(b); g.textAlign = al; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(t, q.x + dx, q.y + dy); g.fillStyle = ['#222', '#1d3f9e', '#1b2a55'][q.k]; g.fillText(t, q.x + dx, q.y + dy); break;
        }
      }
      g.textAlign = 'left'; g.font = '600 11px system-ui'; const lg = [['#d99a1c', 'Landmark'], ['#2a5bd7', 'Metro'], ['#1b2a55', 'Police']]; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(8, c.height - 26, 230, 20);
      { const t = `Found ${pts.length} / ${LM.length}`; g.font = '700 14px system-ui'; const w = g.measureText(t).width + 16; g.fillStyle = 'rgba(23,19,15,.85)'; g.fillRect(c.width - w - 8, c.height - 30, w, 24); g.fillStyle = '#f2c118'; g.fillText(t, c.width - w, c.height - 17); g.font = '600 11px system-ui'; }
      lg.forEach(([col, t], i) => { g.fillStyle = col; g.beginPath(); g.arc(18 + i * 78, c.height - 16, 4.5, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillText(t, 26 + i * 78, c.height - 16); });
      g.beginPath(); g.arc(mx(p.x) * s, mz(p.z) * s, 6, 0, 7); g.fillStyle = '#c0261c'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    }
  }
  toast() { } // pop-up messages are switched off
  _toast(html, quiet) {
    const t = $('toast'); if (quiet && t.classList.contains('on')) return;
    t.innerHTML = html; t.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove('on'), 3800);
  }
}
