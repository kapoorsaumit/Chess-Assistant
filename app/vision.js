// Reads a chess board from pixels. Runs entirely in the browser; frames are never stored.
// 1. find the 8x8 grid from its repeating edges  2. separate pieces from squares
// 3. match silhouettes, learning the exact piece style when a starting position is seen.
const N = 32, S = 24;
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

export function findBoard(img) {
  const k = Math.max(1, Math.max(img.width, img.height) / 720), W = Math.floor(img.width / k), H = Math.floor(img.height / k);
  const px = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (Math.floor((y + .5) * k) * img.width + Math.floor((x + .5) * k)) * 4; for (let c = 0; c < 3; c++) px[(y * W + x) * 3 + c] = img.data[s + c]; }
  // integral images of horizontal and vertical change
  const IX = new Float64Array((W + 1) * (H + 1)), IY = new Float64Array((W + 1) * (H + 1)), w1 = W + 1;
  const d = (a, b) => Math.min(90, Math.abs(px[a] - px[b]) + Math.abs(px[a + 1] - px[b + 1]) + Math.abs(px[a + 2] - px[b + 2]));
  for (let y = 0; y < H; y++) { let rx = 0, ry = 0; for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; rx += x ? d(i, i - 3) : 0; ry += y ? d(i, i - W * 3) : 0; IX[(y + 1) * w1 + x + 1] = IX[y * w1 + x + 1] + rx; IY[(y + 1) * w1 + x + 1] = IY[y * w1 + x + 1] + ry; } }
  const box = (I, x0, y0, x1, y1) => { x0 = Math.max(0, Math.min(W, x0)); x1 = Math.max(0, Math.min(W, x1)); y0 = Math.max(0, Math.min(H, y0)); y1 = Math.max(0, Math.min(H, y1)); return I[y1 * w1 + x1] - I[y0 * w1 + x1] - I[y1 * w1 + x0] + I[y0 * w1 + x0]; };
  const comb = (P, a, s) => { let t = 0, low = Infinity; for (let i = 1; i < 8; i++) { const p = Math.round(a + i * s), v = Math.max(P[p] || 0, P[p - 1] || 0, P[p + 1] || 0); t += v; low = Math.min(low, v); } return t / 7 + low; };
  const cols = Float64Array.from({ length: W }, (_, x) => box(IX, x, 0, x + 1, H));
  const cand = [];
  for (let s = Math.max(9, Math.min(W, H) / 40); s <= Math.min(W, H) / 8 + .01; s += .25) for (let x = -1; x + 8 * s <= W + 1.5; x++) cand.push([comb(cols, x, s), x, s]);
  cand.sort((a, b) => b[0] - a[0]);
  const picked = [];
  for (const c of cand) { if (picked.length >= 60) break; if (!picked.some((p) => Math.abs(p[1] - c[1]) < 2 && Math.abs(p[2] - c[2]) < .6)) picked.push(c); }
  let best = null;
  for (const [, x, s] of picked) {
    const rows = Float64Array.from({ length: H }, (_, y) => box(IY, Math.round(x), y, Math.round(x + 8 * s), y + 1));
    const ys = [];
    for (let y = -1; y + 8 * s <= H + 1.5; y++) ys.push([comb(rows, y, s), y]);
    ys.sort((a, b) => b[0] - a[0]);
    for (const [e, y] of ys.slice(0, 4)) { const q = parity(px, W, H, x, y, s); if (q.fit >= .84 && q.gap > 14) { const v = q.fit * 2 + Math.min(1, e / (s * 8 * 90)) + Math.min(.5, s * 8 / Math.min(W, H) / 2); if (!best || v > best.v) best = { v, x, y, s, fit: q.fit }; } }
  }
  if (!best) return null;
  // refine
  let r = best, top = -1;
  for (let ds = -.5; ds <= .5; ds += .125) for (let dx = -2; dx <= 2; dx += .5) { const s = best.s + ds, x = best.x + dx; let t = 0; for (let i = 1; i < 8; i++) { const p = x + i * s, f = Math.floor(p); t += box(IX, f, Math.round(best.y), f + 1, Math.round(best.y + 8 * s)) * (1 - (p - f)) + box(IX, f + 1, Math.round(best.y), f + 2, Math.round(best.y + 8 * s)) * (p - f); } if (t > top) { top = t; r = { ...best, x, s }; } }
  top = -1; let ry = r.y;
  for (let dy = -2; dy <= 2; dy += .5) { let t = 0; for (let i = 1; i < 8; i++) { const p = best.y + dy + i * r.s, f = Math.floor(p); t += box(IY, Math.round(r.x), f, Math.round(r.x + 8 * r.s), f + 1) * (1 - (p - f)) + box(IY, Math.round(r.x), f + 1, Math.round(r.x + 8 * r.s), f + 2) * (p - f); } if (t > top) { top = t; ry = best.y + dy; } }
  return { x: r.x * k, y: ry * k, size: r.s * 8 * k, fit: best.fit };
}

function parity(px, W, H, x, y, s) {
  const v = [[], []];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const a = [];
    for (const [u, w] of [[.1, .5], [.9, .5], [.5, .07], [.1, .3], [.9, .7]]) { const X = Math.min(W - 1, Math.max(0, Math.round(x + (c + u) * s))), Y = Math.min(H - 1, Math.max(0, Math.round(y + (r + w) * s))), i = (Y * W + X) * 3; a.push([px[i], px[i + 1], px[i + 2]]); }
    v[(r + c) % 2].push([0, 1, 2].map((k) => a.map((p) => p[k]).sort((p, q) => p - q)[2]));
  }
  const mid = v.map((g) => [0, 1, 2].map((k) => g.map((p) => p[k]).sort((a, b) => a - b)[16]));
  const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), gap = D(mid[0], mid[1]);
  if (lum(...mid[0]) < lum(...mid[1])) return { fit: 0, gap };
  let ok = 0;
  v.forEach((g, i) => g.forEach((p) => { if (D(p, mid[i]) < D(p, mid[1 - i]) && D(p, mid[i]) < gap * .75 + 12) ok++; }));
  // highlighted squares may differ, so a few misses are fine
  return { fit: ok / 64, gap };
}

/** Cuts one square into a filled silhouette. */
export function cell(img, b, r, c) {
  const s = b.size / 8, rgb = new Float32Array(N * N * 3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let R = 0, G = 0, B = 0, n = 0;
    for (const [u, w] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) { const X = Math.max(0, Math.min(img.width - 1, Math.floor(b.x + (c + (i + u) / N) * s))), Y = Math.max(0, Math.min(img.height - 1, Math.floor(b.y + (r + (j + w) / N) * s))), k = (Y * img.width + X) * 4; R += img.data[k]; G += img.data[k + 1]; B += img.data[k + 2]; n++; }
    const o = (j * N + i) * 3; rgb[o] = R / n; rgb[o + 1] = G / n; rgb[o + 2] = B / n;
  }
  const edge = [];
  for (let i = 2; i < N - 2; i++) for (const [x, y] of [[2, i], [N - 3, i], [i, 2]]) edge.push((y * N + x) * 3);
  const bg = [0, 1, 2].map((k) => edge.map((o) => rgb[o + k]).sort((a, b2) => a - b2)[edge.length >> 1]);
  const m = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) { const o = i * 3; m[i] = Math.hypot(rgb[o] - bg[0], rgb[o + 1] - bg[1], rgb[o + 2] - bg[2]) > 34 ? 1 : 0; }
  for (let i = 0; i < N; i++) for (const o of [i, N + i, (N - 1) * N + i, i * N, i * N + 1, i * N + N - 1, i * N + N - 2]) m[o] = 0;
  // keep the biggest connected shape: drops coordinates printed in corners
  const lab = new Int16Array(N * N); let id = 0, big = 0, bigN = 0;
  for (let i = 0; i < N * N; i++) if (m[i] && !lab[i]) { id++; const st = [i]; lab[i] = id; let n = 0; while (st.length) { const p = st.pop(); n++; const x = p % N; for (const q of [p - N, p + N, x ? p - 1 : -1, x < N - 1 ? p + 1 : -1, x ? p - N - 1 : -1, x < N - 1 ? p + N + 1 : -1, x < N - 1 ? p - N + 1 : -1, x ? p + N - 1 : -1]) if (q >= 0 && q < N * N && m[q] && !lab[q]) { lab[q] = id; st.push(q); } } if (n > bigN) { bigN = n; big = id; } }
  let x0 = N, x1 = 0, y0 = N, y1 = 0;
  for (let i = 0; i < N * N; i++) { m[i] = m[i] && lab[i] === big ? 1 : 0; }
  // fill holes: whatever the outside cannot reach belongs to the piece
  const out = new Uint8Array(N * N), st = [0]; out[0] = 1;
  while (st.length) { const p = st.pop(), x = p % N; for (const q of [p - N, p + N, x ? p - 1 : -1, x < N - 1 ? p + 1 : -1]) if (q >= 0 && q < N * N && !m[q] && !out[q]) { out[q] = 1; st.push(q); } }
  let area = 0; const L = [];
  for (let i = 0; i < N * N; i++) { m[i] = out[i] ? 0 : 1; if (m[i]) { area++; const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); L.push(lum(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2])); } }
  const h = y1 - y0 + 1, w = x1 - x0 + 1;
  if (area < N * N * .07 || h < N * .34 || w < N * .16) return { empty: true, bg };
  // shade: the inside only, so dark outlines on white pieces do not count
  const inner = []; for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) { const i = y * N + x; if (m[i] && m[i - 1] && m[i + 1] && m[i - N] && m[i + N] && m[i - 2] && m[i + 2] && m[i - 2 * N] && m[i + 2 * N]) inner.push(lum(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2])); }
  const tone = inner.length > 20 ? inner : L, bright = tone.filter((v) => v > 128).length / tone.length;
  return { empty: false, light: tone.reduce((a, v) => a + v, 0) / tone.length * .5 + bright * 127, shape: norm(m, x0, y0, w, h), aspect: w / h, height: h / N, bg };
}

function norm(m, x0, y0, w, h) {
  const o = new Uint8Array(S * S), s = Math.max(w, h);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = Math.floor(x0 + w / 2 + (i + .5 - S / 2) / S * s), y = Math.floor(y0 + h - (S - j - .5) / S * s); o[j * S + i] = x >= x0 && x < x0 + w && y >= y0 && y < y0 + h && m[y * N + x] ? 1 : 0; }
  return o;
}

function alike(a, b) {
  let best = 0;
  for (const dx of [-1, 0, 1]) for (const dy of [0, 1]) { let i = 0, u = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const p = a.shape[y * S + x], q = y + dy < S && x + dx >= 0 && x + dx < S ? b.shape[(y + dy) * S + x + dx] : 0; i += p & q; u += p | q; } best = Math.max(best, i / u); }
  return best - Math.abs(a.aspect - b.aspect) * .35 - Math.abs(a.height - b.height) * (b.scaled ? .35 : 0);
}

// How many of each piece one side normally has. Promotions can break this, so it is a cost, not a rule.
const CAP = { k: 1, q: 1, r: 2, b: 2, n: 2, p: 8 };

/** Unseen style: identical pieces look identical, so group them, let each group vote as one,
 *  and charge for impossible counts (ten rooks are really pawns). Biggest groups choose first. */
function vote(got, cells) {
  const groups = [];
  for (const p of got.flat().filter(Boolean)) {
    const x = cells[p.r][p.c], g = groups.find((g) => alike(x, g.rep) > VOTE.join);
    if (g) g.m.push(p); else groups.push({ rep: x, m: [p] });
  }
  const used = { true: {}, false: {} };
  for (const g of groups.sort((a, b) => b.m.length - a.m.length)) {
    const n = { true: g.m.filter((p) => p.w).length, false: g.m.filter((p) => !p.w).length }, sc = {};
    for (const t of Object.keys(CAP)) {
      const over = [true, false].reduce((s, w) => s + Math.max(0, (used[w][t] || 0) + n[w] - CAP[t]), 0);
      sc[t] = g.m.reduce((s, p) => s + (p.sc[t] ?? -1), 0) / g.m.length - over * VOTE.cap;
    }
    if (g.m.some((p) => p.r === 0 || p.r === 7)) sc.p = -9;
    const o = Object.entries(sc).sort((a, b) => b[1] - a[1]);
    for (const w of [true, false]) used[w][o[0][0]] = (used[w][o[0][0]] || 0) + n[w];
    for (const p of g.m) { p.t = o[0][0]; p.sc = { ...p.sc, ...sc }; p.sure = o[0][1] - o[1][1]; p.score = o[0][1]; }
  }
}
export const VOTE = { join: .86, cap: .15 };

const START = ['rnbqkbnr', 'pppppppp', '', '', '', '', 'PPPPPPPP', 'RNBQKBNR'];

export class Reader {
  constructor(builtin = [], styles = []) { this.builtin = builtin; this.learned = null; this.styles = styles; }

  /** Remembers a piece style from a board the learner has confirmed. Needs all twelve pieces. */
  remember(cells, grid) {
    const a = [];
    cells.forEach((row, r) => row.forEach((x, c) => { const p = grid[r][c]; if (!x.empty && p) a.push({ shape: x.shape, aspect: x.aspect, height: x.height, light: x.light, t: p.toLowerCase(), w: p !== p.toLowerCase(), scaled: true }); }));
    if (new Set(a.map((x) => x.t + x.w)).size < 12) return false;
    this.learned = a; this.styles = [a, ...this.styles].slice(0, 6); return true;
  }

  /** img: ImageData. Returns { board, grid, uncertain, flipped, learned } or null. */
  read(img, board = findBoard(img)) {
    if (!board) return null;
    const cells = Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => cell(img, board, r, c)));
    const full = cells.map((row) => row.filter((x) => !x.empty).length);
    const lights = cells.flat().filter((x) => !x.empty).map((x) => x.light).sort((a, b) => a - b);
    let cut = 128, gap = 0;
    for (let i = 1; i < lights.length; i++) { const mid = (lights[i] + lights[i - 1]) / 2; if (mid > 55 && mid < 215 && lights[i] - lights[i - 1] > gap) { gap = lights[i] - lights[i - 1]; cut = mid; } }
    const white = (x) => x.light > cut;
    // the pawns are the plainest shapes, so they decide the colours of a starting position
    const isStart = full.join() === '8,8,0,0,0,0,8,8' && new Set(cells[1].map(white)).size === 1 && new Set(cells[6].map(white)).size === 1 && white(cells[1][0]) !== white(cells[6][0]);
    let flipped = null;
    if (isStart) {
      flipped = !white(cells[6][0]);
      const learned = [];
      cells.forEach((row, r) => row.forEach((x, c) => { if (!x.empty) learned.push({ ...x, t: START[r][flipped ? 7 - c : c].toLowerCase(), scaled: true, w: (r > 3) !== flipped }); }));
      this.learned = learned;
    }
    if (!isStart && !this.learned) {
      const some = cells.flat().filter((x) => !x.empty), fit = (st) => some.reduce((s, x) => s + Math.max(...st.map((t) => alike(x, t))), 0) / (some.length || 1);
      const top = this.styles.map((st) => [fit(st), st]).sort((a, b) => b[0] - a[0])[0];
      if (top && top[0] > .93) this.learned = top[1];
    }
    const known = this.learned && Object.fromEntries([...'kqrbnp'].map((t) => { const v = (w) => { const a = this.learned.filter((x) => x.t === t && x.w === w).map((x) => x.light); return a.reduce((p, q) => p + q, 0) / a.length; }; return [t, (v(true) + v(false)) / 2]; }));
    const T = this.learned || this.builtin, uncertain = [];
    const got = cells.map((row, r) => row.map((x, c) => {
      if (x.empty) return null;
      const sc = {};
      for (const t of T) sc[t.t] = Math.max(sc[t.t] ?? -1, alike(x, t));
      if (r === 0 || r === 7) sc.p = -1;
      const o = Object.entries(sc).sort((a, b) => b[1] - a[1]);
      return { r, c, w: known ? x.light > known[o[0][0]] : white(x), sc, t: o[0][0], sure: o[0][1] - (o[1]?.[1] ?? 0), score: o[0][1] };
    }));
    if (!this.learned) vote(got, cells);
    // exactly one king each
    for (const w of [true, false]) {
      const mine = got.flat().filter((p) => p && p.w === w), kings = mine.filter((p) => p.t === 'k').sort((a, b) => b.sc.k - a.sc.k);
      if (!kings.length && mine.length) { const k = mine.sort((a, b) => (b.sc.k - b.score) - (a.sc.k - a.score))[0]; k.t = 'k'; k.sure = 0; }
      for (const p of kings.slice(1)) { const o = Object.entries(p.sc).filter((e) => e[0] !== 'k').sort((a, b) => b[1] - a[1]); p.t = o[0][0]; p.sure = 0; }
    }
    if (flipped === null) {
      const mean = (w) => { const a = got.flat().filter((p) => p && p.w === w); return a.reduce((s, p) => s + p.r * (p.t === 'k' ? 3 : 1), 0) / (a.reduce((s, p) => s + (p.t === 'k' ? 3 : 1), 0) || 1); };
      flipped = mean(true) < mean(false);
    }
    const grid = got.map((row) => row.map((p) => (p ? (p.w ? p.t.toUpperCase() : p.t) : '')));
    got.flat().forEach((p) => { if (p && (p.sure < .035 || p.score < .45)) uncertain.push([p.r, p.c]); });
    return { board, cells, grid, uncertain, flipped, learned: !!this.learned, start: isStart };
  }
}

/** Screen grid to FEN placement, White's view. */
export function placement(grid, flipped) {
  const g = flipped ? grid.map((r) => [...r].reverse()).reverse() : grid;
  return g.map((r) => r.map((x) => x || '1').join('').replace(/1+/g, (m) => m.length)).join('/');
}

/** Finds one or two legal moves that explain what changed on screen. */
export function explainChange(chess, target) {
  const at = (c) => c.fen().split(' ')[0];
  if (at(chess) === target) return [];
  const C = chess.constructor, one = chess.moves();
  for (const m of one) { const c = new C(chess.fen()); c.move(m); if (at(c) === target) return [m]; }
  for (const m of one) { const c = new C(chess.fen()); c.move(m); for (const n of c.moves()) { const e = new C(c.fen()); e.move(n); if (at(e) === target) return [m, n]; } }
  return null;
}

/** Built-in silhouettes: our own pictures plus the system's chess characters. */
export async function builtinShapes(images, canvas) {
  const out = [], g = canvas.getContext('2d', { willReadFrequently: true });
  canvas.width = canvas.height = 128;
  const add = (t, draw) => { g.fillStyle = '#7fa650'; g.fillRect(0, 0, 128, 128); draw(); const x = cell(g.getImageData(0, 0, 128, 128), { x: 0, y: 0, size: 1024 }, 0, 0); if (!x.empty) out.push({ ...x, t }); };
  for (const [t, im] of Object.entries(images)) add(t, () => g.drawImage(im, 0, 0, 128, 128));
  for (const [t, ch] of Object.entries({ k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' })) add(t, () => { g.fillStyle = '#111'; g.font = '104px "DejaVu Sans","Segoe UI Symbol","Apple Symbols",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch + '\uFE0E', 64, 68); });
  return out;
}
