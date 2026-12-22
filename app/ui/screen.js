// Bring in a board from a picture or a shared window. Pixels stay in memory on this device.
import { Chess } from 'chess.js';
import { Reader, VOTE, builtinShapes, explainChange, findBoard, placement } from '../vision.js';
import { Tree } from '../core/tree.js';

export function screenMode({ h, sheet, closeSheet, session, orient, notice, video, clearLog, go }) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
  let reader, stream, timer, box, last = '', steady = 0, lost = 0, found = null, paused = false, flipped = false;
  const api = { get active() { return !!stream; }, open, stop, readImage, lastRead: null, reader: () => ready().then(() => reader) };

  async function ready() {
    if (reader) return;
    const im = {}; await Promise.all([...'kqrbnp'].map((t) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = `/assets/pieces/b${t}.webp`; im[t] = i; })));
    let styles = []; try { styles = (JSON.parse(localStorage.getItem('chess-assistant.styles')) || []).map((s) => s.map((x) => ({ ...x, shape: Uint8Array.from(x.shape) }))); } catch { /* start fresh */ }
    reader = new Reader(await builtinShapes(im, document.createElement('canvas')), styles);
  }
  function open(message) {
    if (stream) return status();
    const kinds = { puzzle: 'A puzzle page', bot: 'Bot training', study: 'My own study, a PDF or a video', done: 'A finished game' };
    let ok = false; const share = h('button', { className: 'main', textContent: 'Share a window', disabled: true, onclick: start }), file = h('input', { type: 'file', accept: 'image/*', disabled: true, onchange: (e) => e.target.files[0] && fromFile(e.target.files[0]) });
    sheet('Read a board from your screen', message ? h('p', { className: 'err', textContent: message }) : null, h('p', { textContent: 'I look at the picture on this device only. Nothing is saved or uploaded, and I never click or move anything on the other page.' }), h('h3', { textContent: 'What are you looking at?' }),
      Object.entries(kinds).map(([k, t]) => h('label', { className: 'tick' }, h('input', { type: 'radio', name: 'what', value: k, onchange: () => { ok = true; share.disabled = !navigator.mediaDevices?.getDisplayMedia; file.disabled = !ok; } }), t)), h('p', { textContent: 'Not for live games against people. Outside help is cheating there. Bring the game here when it is over.' }),
      h('div', { className: 'row' }, share), navigator.mediaDevices?.getDisplayMedia ? null : h('p', { textContent: 'This browser cannot share a window, so use a screenshot.' }), h('label', {}, 'Or open a screenshot', file));
  }
  const pixels = (src, w, H) => { cv.width = w; cv.height = H; g.drawImage(src, 0, 0, w, H); return g.getImageData(0, 0, w, H); };
  async function fromFile(f) { await ready(); let bmp; try { bmp = await createImageBitmap(f); } catch { return open('That file is not a picture I can read.'); } const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)); readImage(pixels(bmp, Math.round(bmp.width * k), Math.round(bmp.height * k))); }

  async function readImage(img, area) {
    await ready(); reader.learned = null;
    found = reader.read(img, area); api.lastRead = found;
    if (!found) return crop(img, 'I could not find a board. Drag a box around it, corner to corner.');
    confirm(img); return found;
  }
  function crop(img, why) {
    const c = h('canvas', { id: 'crop', width: img.width, height: img.height }), x = c.getContext('2d'); let a = null; const draw = (b) => { x.putImageData(img, 0, 0); if (b) { x.strokeStyle = '#ff5a3c'; x.lineWidth = Math.max(2, img.width / 250); x.strokeRect(b.x, b.y, b.size, b.size); } }; draw(found?.board);
    const pt = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * img.width, (e.clientY - r.top) / r.height * img.height]; }, sq = (e) => { const p = pt(e), s = Math.max(Math.abs(p[0] - a[0]), Math.abs(p[1] - a[1])); return { x: p[0] < a[0] ? a[0] - s : a[0], y: p[1] < a[1] ? a[1] - s : a[1], size: s }; };
    c.onpointerdown = (e) => { a = pt(e); c.setPointerCapture(e.pointerId); }; c.onpointermove = (e) => a && draw(sq(e)); c.onpointerup = (e) => { const b = sq(e); a = null; if (b.size > 80) { box = b; readImage(img, b); } };
    sheet('Mark the board', h('p', { textContent: why }), c, h('div', { className: 'row' }, h('button', { textContent: 'Cancel', onclick: () => { stop(); closeSheet(); } })));
  }
  function confirm(img, note) {
    const grid = found.grid.map((r) => [...r]), bad = new Set(found.uncertain.map(String)); flipped = found.flipped; const err = h('p', { className: 'err' });
    const turn = h('select', {}, h('option', { value: 'w', textContent: 'White' }), h('option', { value: 'b', textContent: 'Black' })), side = h('select', { onchange: () => { flipped = side.value === 'b'; } }, h('option', { value: 'w', textContent: 'White', selected: !flipped }), h('option', { value: 'b', textContent: 'Black', selected: flipped })), rights = h('input', { type: 'checkbox', checked: found.start });
    const kinds = ['', 'P', 'N', 'B', 'R', 'Q', 'K', 'p', 'n', 'b', 'r', 'q', 'k'];
    const fix = h('div', { className: 'fix' }, grid.flatMap((row, r) => row.map((_, c) => { const b = h('button', { onclick: () => { grid[r][c] = kinds[(kinds.indexOf(grid[r][c]) + 1) % kinds.length]; bad.delete(`${r},${c}`); show(); } }), show = () => { const p = grid[r][c]; b.className = `${(r + c) % 2 ? '' : 'l'} ${bad.has(`${r},${c}`) ? 'u' : ''}`; b.style.backgroundImage = p ? `url(/assets/pieces/${p === p.toUpperCase() ? 'w' : 'b'}${p.toLowerCase()}.webp)` : ''; b.setAttribute('aria-label', `Row ${r + 1}, column ${c + 1}: ${p || 'empty'}`); }; show(); return b; })));
    const use = () => {
      const pl = placement(grid, flipped), at = (s) => pl.split('/')[8 - s[1]].replace(/\d/g, (n) => '1'.repeat(n))[s.charCodeAt(0) - 97]; let cr = '';
      if (rights.checked) { if (at('e1') === 'K') { if (at('h1') === 'R') cr += 'K'; if (at('a1') === 'R') cr += 'Q'; } if (at('e8') === 'k') { if (at('h8') === 'r') cr += 'k'; if (at('a8') === 'r') cr += 'q'; } }
      try { const tree = new Tree(`${pl} ${turn.value} ${cr || '-'} - 0 1`); const o = tree.chess(); if (o.isAttacked(o.findPiece({ type: 'k', color: turn.value === 'w' ? 'b' : 'w' })[0], turn.value)) throw new Error('the side that just moved is in check, so check whose turn it is'); if (found.cells && reader.remember(found.cells, grid)) try { localStorage.setItem('chess-assistant.styles', JSON.stringify(reader.styles.map((s) => s.map((x) => ({ ...x, shape: [...x.shape].join('') }))))); } catch { /* storage off */ }
        closeSheet(); clearLog(); orient(!flipped); session.startFree(tree, stream ? 'Got it. I am following this board. Ask me anything about it.' : 'Got it. Ask me anything about this position.'); if (stream) { box = found.board; last = signature(); lost = 0; paused = false; } } catch (e) { err.textContent = `That position is not possible: ${e.message.replace('Invalid FEN: ', '')}.`; }
    };
    sheet('Is this right?', note ? h('p', { textContent: note }) : null, h('p', { textContent: `${bad.size ? `I am unsure about the ${bad.size} outlined square${bad.size > 1 ? 's' : ''}. ` : ''}Tap a square to change it. This replaces the board you have now.` }), fix, h('label', {}, 'At the bottom', side), h('label', {}, 'Whose move is it?', turn), h('label', { className: 'tick' }, rights, 'Kings and rooks on their home squares have not moved'), h('p', { textContent: 'A picture cannot show whose turn it is or who may castle, so please check.' }), err, h('div', { className: 'row' }, h('button', { className: 'main', textContent: 'Use this position', onclick: use }), h('button', { textContent: 'Mark the board myself', onclick: () => crop(img, 'Drag a box around the board, corner to corner.') }), h('button', { textContent: 'Cancel', onclick: () => { if (stream) stop(); closeSheet(); } })));
  }

  async function start() {
    try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 10 }, audio: false }); } catch { return open('Sharing was not allowed. You can use a screenshot instead.'); }
    stream.getVideoTracks()[0].addEventListener('ended', () => { stop(); notice('Screen sharing stopped.'); });
    video.srcObject = stream; await video.play(); await ready(); await new Promise((r) => setTimeout(r, 300));
    paused = true; timer = setInterval(tick, 200); const img = frame(); if (img) readImage(img);
  }
  const frame = () => (video.videoWidth ? pixels(video, video.videoWidth, video.videoHeight) : null);
  function signature() { const img = frame(); if (!img || !box) return ''; let s = ''; for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) { const k = (Math.floor(box.y + (j + .5) / 24 * box.size) * img.width + Math.floor(box.x + (i + .5) / 24 * box.size)) * 4; s += String.fromCharCode(97 + ((img.data[k] + img.data[k + 1] + img.data[k + 2]) / 48 | 0)); } return s; }
  function tick() {
    if (paused || !box) return;
    const s = signature(); if (s === last) { steady++; } else { steady = 0; last = s; api.changedAt = performance.now(); }
    if (steady !== 1) return;
    const img = frame(), r = reader.read(img, box); api.lastRead = r;
    const target = r && placement(r.grid, flipped), chess = session.tree.chess(session.tree.game), moves = target && explainChange(chess, target);
    if (moves?.length === 0) { lost = 0; return; }
    if (moves) { lost = 0; api.lag = performance.now() - api.changedAt; session.tree.toGame(); for (const m of moves) session.tree.commit(m); session.begin('screen', moves.join(' ')); session.show(); return; }
    // maybe the window scrolled or the board was turned around
    const b = findBoard(img);
    if (b && Math.abs(b.x - box.x) + Math.abs(b.y - box.y) + Math.abs(b.size - box.size) > 6) { box = b; last = ''; return; }
    if (target && placement(r.grid, !flipped) === chess.fen().split(' ')[0]) { flipped = !flipped; orient(!flipped); return; }
    if (++lost >= 2) { paused = true; found = r || found; r ? confirm(img, 'The board changed in a way I cannot explain with a legal move, so I paused.') : crop(img, 'I lost the board. Drag a box around it.'); } else steady = 0;
  }
  function stop() { clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null; box = null; cv.width = cv.height = 1; }
  function status() { sheet('Reading your screen', h('p', {}, h('span', { className: 'live', textContent: 'Sharing' })), h('p', { textContent: 'I follow legal moves and pause when something does not fit.' }), h('div', { className: 'row' }, h('button', { className: 'main', textContent: 'Stop sharing', onclick: () => { stop(); closeSheet(); notice('Screen sharing stopped.'); } }), h('button', { textContent: 'Read the board again', onclick: () => { const i = frame(); paused = true; if (i) readImage(i); } }))); }
  api.VOTE = VOTE; globalThis.__screen = api;
  return api;
}
