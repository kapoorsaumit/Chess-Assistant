import { diff, parseFen } from './diff.js';
const NS = 'http://www.w3.org/2000/svg';
export class Board2D {
  constructor(el) {
    this.el = el; this.live = new Map(); this.white = true;
    el.innerHTML = '<div class="b2-squares"></div><svg class="b2-marks" viewBox="0 0 8 8" aria-hidden="true"></svg><div class="b2-pieces"></div>';
    [this.squares, this.svg, this.layer] = el.children;
    for (let i = 0; i < 64; i++) { const d = document.createElement('i'); d.className = ((i >> 3) + i) % 2 ? 'dark' : 'light'; this.squares.append(d); }
  }
  xy(s) { const f = s.charCodeAt(0) - 97, r = 8 - s[1]; return this.white ? [f, r] : [7 - f, 7 - r]; }
  at(x, y) { const b = this.el.getBoundingClientRect(), f = Math.floor((x - b.left) / b.width * 8), r = Math.floor((y - b.top) / b.height * 8); if (f < 0 || r < 0 || f > 7 || r > 7) return null; return this.white ? 'abcdefgh'[f] + (8 - r) : 'abcdefgh'[7 - f] + (r + 1); }
  place(p, s) { const [x, y] = this.xy(s); p.el.style.transform = `translate(${x * 100}%, ${y * 100}%)`; }
  orient(white) { this.white = white; this.live.forEach((p, s) => this.place(p, s)); this.coords(); this.draw(); }
  coords() { [...this.squares.children].forEach((d, i) => { const f = i % 8, r = i >> 3, file = 'abcdefgh'[this.white ? f : 7 - f], rank = this.white ? 8 - r : r + 1; d.dataset.f = r === 7 ? file : ''; d.dataset.r = f === 0 ? rank : ''; }); }
  update(state) {
    this.state = state;
    const next = parseFen(state.fen), d = diff(this.live, next);
    for (const s of d.gone) { const p = this.live.get(s); this.live.delete(s); p.el.classList.add('gone'); setTimeout(() => p.el.remove(), 180); }
    const moving = d.slide.map(([a, b]) => [b, this.live.get(a), this.live.delete(a)]);
    for (const [b, p] of moving) { this.live.set(b, p); this.place(p, b); }
    for (const [s, kind] of d.add) { const el = document.createElement('div'); el.className = 'b2-piece'; el.style.backgroundImage = `url(/assets/pieces/${kind}.webp)`; const p = { kind, el }; this.live.set(s, p); this.place(p, s); this.layer.append(el); }
    this.draw();
  }
  select(square, dests = []) { this.sel = square; this.dests = dests; this.draw(); }
  cursor(s) { this.cur = s; this.draw(); }
  drag(square, x, y) { const p = this.live.get(square); if (!p) return; const b = this.el.getBoundingClientRect(), c = b.width / 8; p.el.classList.add('dragging'); p.el.style.transform = `translate(${x - b.left - c / 2}px, ${y - b.top - c * .7}px)`; }
  drop(square) { const p = this.live.get(square); if (p) { p.el.classList.remove('dragging'); this.place(p, square); } }
  draw() {
    const s = this.state; this.svg.replaceChildren();
    const add = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); this.svg.append(e); return e; };
    const sq = (n, cls, pad = 0) => { const [x, y] = this.xy(n); return add('rect', { x: x + pad, y: y + pad, width: 1 - pad * 2, height: 1 - pad * 2, class: cls }); };
    if (s?.last) { sq(s.last.from, 'm-last'); sq(s.last.to, 'm-last'); }
    if (this.sel) sq(this.sel, 'm-sel');
    for (const d of this.dests || []) { const [x, y] = this.xy(d); add('circle', { cx: x + .5, cy: y + .5, r: this.live.has(d) ? .44 : .15, class: this.live.has(d) ? 'm-ring' : 'm-dot' }); }
    for (const m of s?.marks || []) {
      if (m.at) { if (m.kind === 'candidate') { const [x, y] = this.xy(m.at); add('circle', { cx: x + .5, cy: y + .5, r: .44, class: 'm-candidate' }); } else sq(m.at, `m-${m.kind}`, .05); continue; }
      const [a, b] = this.xy(m.from), [c, d] = this.xy(m.to), L = Math.hypot(c - a, d - b), u = (c - a) / L, v = (d - b) / L, e = m.kind === 'candidate' ? .12 : .5;
      const X = c + .5 - u * e, Y = d + .5 - v * e;
      add('line', { x1: a + .5 + u * .35, y1: b + .5 + v * .35, x2: X - u * .22, y2: Y - v * .22, class: `m-line m-${m.kind}` });
      add('path', { d: `M${X} ${Y}L${X - u * .3 - v * .16} ${Y - v * .3 + u * .16}L${X - u * .3 + v * .16} ${Y - v * .3 - u * .16}Z`, class: `m-head m-${m.kind}` });
    }
    if (this.cur) sq(this.cur, 'm-cursor', .03);
  }
}
