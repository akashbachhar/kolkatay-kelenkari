// The phone menu (the grid button, bMap): one full-screen panel of pages you swipe between, or pick from the tabs along the
// top: the city map, the leaderboard, the places found, the controls. The desktop panels (#board from account.js, #plist and
// #keys from index.html) are moved into its pages once and laid out to scroll there; the map is drawn into the first page by
// hud.js (mapTo). The game goes on underneath; the touch controls are hidden while it is open.
const $ = id => document.getElementById(id);
const TABS = [['map', 'Map'], ['board', 'Leaderboard'], ['places', 'Places'], ['keys', 'Controls']];
const CSS = `
#menu{display:none;position:fixed;inset:0;z-index:20;flex-direction:column;background:rgba(18,15,12,.97);color:var(--paper);font-family:"Baloo Da 2",system-ui;pointer-events:auto}
#menu.on{display:flex}body.menu #touch{display:none!important}
#menu .top{display:flex;align-items:center;gap:6px;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) 6px max(8px,env(safe-area-inset-left))}
#menu .tabs{flex:1;display:flex;gap:5px;min-width:0}
#menu .tabs button{flex:1 1 0;min-width:0;padding:7px 2px 5px;border:2px solid rgba(242,193,24,.35);border-radius:10px;background:none;color:var(--paper);font:700 13px "Baloo Da 2",system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#menu .tabs button.on{background:var(--taxi);border-color:var(--taxi);color:#141414}
#menu .x{flex:none;width:42px;height:42px;border-radius:50%;border:2px solid var(--taxi);background:none;color:var(--taxi);font:800 18px system-ui;padding:0}
#menu .track{flex:1;min-height:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;touch-action:pan-x pan-y;overscroll-behavior:contain}
#menu .track::-webkit-scrollbar{display:none}
#menu .pg{flex:0 0 100%;min-width:0;box-sizing:border-box;scroll-snap-align:start;scroll-snap-stop:always;overflow-y:auto;overscroll-behavior:contain;padding:4px max(10px,env(safe-area-inset-right)) 10px max(10px,env(safe-area-inset-left));touch-action:pan-x pan-y}
#menu .pg[data-k=map]{display:flex;align-items:center;justify-content:center;overflow:hidden;padding:4px}
#menu #mMap{display:block;border:3px solid var(--ink);box-shadow:0 0 0 2px var(--taxi)}
#menu #board,#menu #plist,#menu #keys{display:block;position:static;transform:none;width:auto;max-width:none;max-height:none;overflow:visible;box-shadow:none;border:0;background:none;padding:2px 0;margin:0 auto}
#menu #board{max-width:640px}#menu small{display:none!important}
#menu #board h4,#menu #plist h4,#menu #keys h4{display:none}
#menu .count{text-align:center;color:var(--taxi);font:700 17px "Baloo Da 2",system-ui;margin:2px 0 8px}
#menu .none{opacity:.7;text-align:center;margin-top:30%}
#menu .dots{display:flex;justify-content:center;gap:9px;padding:6px 0 max(8px,env(safe-area-inset-bottom))}
#menu .dots i{width:8px;height:8px;border-radius:50%;background:rgba(244,236,216,.3)}#menu .dots i.on{background:var(--taxi)}
@media (max-width:560px){#menu #board .cols{grid-template-columns:1fr;gap:.9em}}
@media (max-width:440px){#menu .tabs{gap:3px}#menu .tabs button{font-size:11.5px;padding:7px 0 5px;letter-spacing:-.01em}#menu .x{width:36px;height:36px;font-size:16px}}`;

export class Menu {
  constructor(hud, account) {
    this.hud = hud; this.acc = account; this.on = false; this.i = 0;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const m = this.m = document.createElement('div'); m.id = 'menu';
    m.innerHTML = `<div class="top"><div class="tabs">${TABS.map(([, t], i) => `<button type="button" data-i="${i}">${t}</button>`).join('')}</div><button type="button" class="x" aria-label="Close">✕</button></div>`
      + `<div class="track">${TABS.map(([k]) => `<section class="pg" data-k="${k}"></section>`).join('')}</div><div class="dots">${TABS.map(() => '<i></i>').join('')}</div>`;
    document.body.appendChild(m);
    this.track = m.querySelector('.track'); this.pgs = [...m.querySelectorAll('.pg')]; this.tabs = [...m.querySelectorAll('.tabs button')]; this.dots = [...m.querySelectorAll('.dots i')];
    const [pMap, pBoard, pPlaces, pKeys] = this.pgs;
    this.map = document.createElement('canvas'); this.map.id = 'mMap'; pMap.appendChild(this.map);
    if ($('board')) pBoard.appendChild($('board')); else pBoard.innerHTML = '<p class="none">The leaderboard is not available here.</p>';
    this.count = document.createElement('div'); this.count.className = 'count'; pPlaces.appendChild(this.count); pPlaces.appendChild($('plist')); pKeys.appendChild($('keys'));
    // the panels' own taps close them on desktop: inside the menu a tap does nothing but scroll (capture, before they see it)
    m.addEventListener('pointerdown', e => { if (!e.target.closest('#clock button')) e.stopPropagation(); }, true); // (the clock's day / night switch still answers)
    for (const ev of ['keydown', 'keyup']) m.addEventListener(ev, e => e.stopPropagation());
    this.tabs.forEach((b, i) => b.addEventListener('click', () => this.go(i)));
    m.querySelector('.x').addEventListener('click', () => this.close());
    this.track.addEventListener('scroll', () => { const i = Math.round(this.track.scrollLeft / Math.max(1, this.track.clientWidth)); if (i !== this.i) this.mark(i); }, { passive: true });
    addEventListener('resize', () => { if (this.on) this.go(this.i, true); });
  }
  toggle(i = 0) { this.on ? this.close() : this.open(i); }
  open(i = 0) {
    this.on = true; this.board = false; this.m.classList.add('on'); document.body.classList.add('menu');
    this.count.textContent = this.hud.fillPlaces(); this.go(i, true);
  }
  close() { if (!this.on) return; this.on = false; this.m.classList.remove('on'); document.body.classList.remove('menu'); this.hud.mapTo(null); }
  go(i, instant) { this.track.scrollTo({ left: i * this.track.clientWidth, behavior: instant ? 'instant' : 'smooth' }); this.mark(i); }
  mark(i) {
    this.i = i; this.tabs.forEach((b, j) => b.classList.toggle('on', j === i)); this.dots.forEach((d, j) => d.classList.toggle('on', j === i));
    this.hud.mapTo(i === 0 ? this.map : null); // the map is drawn only while its page shows
    if (TABS[i][0] === 'board' && !this.board && this.acc.on) { this.board = true; this.acc.loadBoard(); } // fetched once each time the menu opens
  }
}
