import { Session } from './core/session.js';
import { Tree } from './core/tree.js';
import { Engine, workerPort } from './core/engine.js';
import { Progress } from './core/progress.js';
import { LESSONS, PUZZLES } from './core/content.js';
import { NAMES, colorName, ending } from './core/facts.js';
import { Voice } from './voice.js';
import { Board2D } from './ui/board2d.js';
import { screenMode } from './ui/screen.js';
import { shareCards } from './ui/cards.js';

const $ = (id) => document.getElementById(id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(`chess-assistant.${k}`)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(`chess-assistant.${k}`, JSON.stringify(v)); } catch { /* storage off */ } } };
export const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const [k, v] of Object.entries(props.attrs || {})) e.setAttribute(k, v); e.append(...kids.flat().filter((x) => x != null)); return e; };
const settings = { level: 1, coaching: 'normal', skill: 4, sound: true, view: 'auto', handsFree: false, ...store.get('settings', {}) };
const saveSettings = () => store.set('settings', settings);

// ---------- boards ----------
const boards = { '2d': new Board2D($('b2')) };
let view = '2d', white = true, state = null, sel = null, cursor = null, legal = [];
const board = () => boards[view];

function setView(v) {
  view = boards[v] ? v : '2d';
  $('b2').hidden = view !== '2d'; $('b3').hidden = view !== '3d';
  $('view').textContent = view === '3d' ? '3D' : '2D'; $('view').setAttribute('aria-pressed', view === '3d'); $('view').setAttribute('aria-label', `Board view: ${view}. Switch`);
  board().orient(white); if (state) board().update(state); pick(null);
}
async function load3d() {
  if (boards['3d']) return true;
  try {
    const { Board3D } = await import('./ui/board3d.js');
    boards['3d'] = await Board3D.create($('b3'));
    boards['3d'].onlost = () => { delete boards['3d']; $('b3').replaceChildren(); setView('2d'); notice('3D stopped working, so this is the flat board.'); };
    return true;
  } catch (e) { console.warn('3D unavailable:', e.message); $('b3').replaceChildren(); return false; }
}
const orient = (w) => { white = w; board().orient(w); };

function pick(sq) { sel = sq; board().select(sq, sq ? legal.filter((m) => m.from === sq).map((m) => m.to) : []); }

async function tryMove(from, to) {
  const promo = legal.filter((m) => m.from === from && m.to === to && m.promotion);
  pick(null);
  let piece;
  if (promo.length) { piece = await choosePromotion(promo[0].color); if (!piece) return; }
  moveAt = performance.now();
  await session.boardMove(from, to, piece);
}
function choosePromotion(color) {
  return new Promise((ok) => {
    const box = $('promo'), done = (p) => { box.hidden = true; box.replaceChildren(); removeEventListener('keydown', esc, true); $('board').focus(); ok(p); }, esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
    box.replaceChildren(...['q', 'r', 'b', 'n'].map((p) => h('button', { onclick: (e) => { e.stopPropagation(); done(p); }, attrs: { 'aria-label': NAMES[p] } }, h('img', { src: `/assets/pieces/${color}${p}.webp`, alt: '' }))));
    box.hidden = false; box.firstChild.focus(); addEventListener('keydown', esc, true);
  });
}
function squareUsed(sq) {
  if (!sq) return pick(null);
  if (session.quiz) { session.tap(sq); return; }
  const p = state && legalPiece(sq);
  if (sel && sel !== sq && !p) return void tryMove(sel, sq);
  pick(sel === sq || !p ? null : sq);
}
const legalPiece = (sq) => { const c = session.tree.chess(), p = c.get(sq); return p && p.color === c.turn(); };

let down = null;
$('board').addEventListener('pointerdown', (e) => {
  if (e.target.closest('#promo') || e.button) return;
  const sq = board().at(e.clientX, e.clientY);
  down = { sq, x: e.clientX, y: e.clientY, was: sel, moved: false }; cursor = null; board().cursor(null);
  $('board').setPointerCapture(e.pointerId);
  if (sq && !session.quiz && legalPiece(sq) && sel !== sq) { pick(sq); down.fresh = true; }
});
$('board').addEventListener('pointermove', (e) => { if (!down?.sq || session.quiz) return; if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7) return; if (sel === down.sq) { down.moved = true; board().drag(down.sq, e.clientX, e.clientY); } });
$('board').addEventListener('pointerup', (e) => {
  if (!down) return; const d = down; down = null;
  if (d.moved) { const to = board().at(e.clientX, e.clientY); board().drop(d.sq); if (to && to !== d.sq) tryMove(d.sq, to); return; }
  if (!d.fresh) squareUsed(d.sq);
});
$('board').addEventListener('pointercancel', () => { if (down?.sq) board().drop(down.sq); down = null; });
$('board').addEventListener('keydown', (e) => {
  if (e.target !== $('board')) return;
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (step) {
    e.preventDefault(); const s = white ? 1 : -1, [f, r] = cursor ? [cursor.charCodeAt(0) - 97, +cursor[1]] : [4, white ? 2 : 7];
    cursor = 'abcdefgh'[Math.max(0, Math.min(7, f + step[0] * s * (cursor ? 1 : 0)))] + Math.max(1, Math.min(8, r + step[1] * s * (cursor ? 1 : 0)));
    board().cursor(cursor); const p = session.tree.chess().get(cursor); $('status').textContent = `${cursor}, ${p ? `${colorName(p.color)} ${NAMES[p.type]}` : 'empty'}`;
  } else if ((e.key === 'Enter' || e.key === ' ') && cursor) { e.preventDefault(); squareUsed(cursor); if (sel) $('status').textContent = `${sel} picked up. ${legal.filter((m) => m.from === sel).length} moves.`; } else if (e.key === 'Escape') pick(null);
});

// ---------- coach ----------
let moveAt = 0; const timings = { move: [], silence: [], mark: [] };
const setState = (s) => { $('state').dataset.s = s; $('state').textContent = { ready: listening ? 'Listening' : 'Ready', thinking: 'Thinking', speaking: 'Speaking', listening: 'Listening' }[s]; if (s === 'ready' && listening) $('state').dataset.s = 'listening'; $('stop').hidden = s === 'ready' || s === 'listening'; $('send').hidden = !$('stop').hidden; };
let listening = false, spans = [];

const voice = new Voice({
  onState: (s) => setState(s),
  onSegment: (seg) => {
    if (!session.mark(seg)) return false;
    seg.span?.classList.remove('wait'); return true;
  },
});
voice.muted = !settings.sound;

const out = {
  board(s) {
    state = s; legal = s.tree.chess().moves({ verbose: true });
    if (sel) pick(null);
    board().update(s);
    if (moveAt) { const t = moveAt; moveAt = 0; requestAnimationFrame(() => timings.move.push(performance.now() - t)); }
    $('togame').hidden = !s.preview;
    const c = s.tree.chess(), n = s.tree.get();
    $('status').textContent = `${s.preview ? 'Trying a line. ' : ''}${n.san ? `${colorName(n.color)} played ${n.san}. ` : ''}${ending(c) || `${colorName(c.turn())} to move`}`;
    renderReview(); book(s);
  },
  say(segs, id) {
    $('log').querySelectorAll('.coach').forEach((e) => { e.classList.add('old'); e.querySelectorAll('.wait').forEach((x) => x.classList.remove('wait')); });
    segs.forEach((s) => { s.span = h('span', { className: 'wait', textContent: s.text }); });
    addLine(h('p', { className: 'coach' }, segs.flatMap((s, i) => (i ? [' ', s.span] : [s.span]))));
    voice.speak(segs);
  },
  silence() { const was = voice.saying, t = performance.now(); voice.silence(); if (was) timings.silence.push(performance.now() - t); },
  status: (s) => { if (s === 'thinking') setState('thinking'); else if (!voice.saying) setState('ready'); },
  chips(list) { $('chips').replaceChildren(...list.map((c) => h('button', { textContent: c, onclick: () => chip(c) }))); $('log').scrollTop = $('log').scrollHeight; },
  event(e) { if (!$('trace').hidden) trace(); },
  flip: () => orient(!white),
  saved: () => { if (['play', 'free'].includes(session.mode)) store.set('session', { mode: session.mode, side: session.side, tree: session.tree.toJSON() }); },
  reviewProgress: (p) => { $('state').textContent = `Checking the game, ${Math.round(p * 100)}%`; $('state').dataset.s = 'thinking'; },
};
function addLine(el) { const l = $('log'); l.append(el); while (l.children.length > 40) l.firstChild.remove(); l.scrollTop = l.scrollHeight; }
export function notice(text) { addLine(h('p', { className: 'coach old', textContent: text })); }

const provider = { ready: false, async ask(body, signal) { const r = await fetch('/api/coach', { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error((await r.json()).error); return r.json(); } };
const api = async (url, body) => { const r = await fetch(url, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `error ${r.status}`); return j; };
let status = {};
const refresh = () => api('/api/status').then((s) => { status = s; provider.ready = s.coach; provider.where = s.where; $('model').textContent = s.coach ? `Coach: ${s.where}` : 'Coach: board only'; }).catch(() => { $('model').hidden = true; });
refresh(); $('model').onclick = () => modelSheet();

// ---------- master games (Lichess opening explorer) ----------
let bookFor = '', bookTimer = 0;
function book(s) {
  const el = $('book'), fen = s.tree.get().fen, show = ['free', 'review'].includes(session.mode) && !globalThis.__screen?.active && settings.book !== false;
  if (!show) { el.hidden = true; bookFor = ''; return; }
  if (fen === bookFor) return; bookFor = fen; clearTimeout(bookTimer);
  bookTimer = setTimeout(async () => {
    let d; try { d = await api(`/api/explorer?fen=${encodeURIComponent(fen)}`); } catch { el.hidden = true; return; }
    if (bookFor !== fen) return;
    const total = (m) => m.white + m.draws + m.black, pct = (n, t) => `${Math.round(100 * n / t)}%`, all = total(d);
    if (!all) { el.replaceChildren(h('p', { textContent: `No ${d.label} games reach this position.` })); el.hidden = false; return; }
    el.replaceChildren(h('p', { textContent: `${all.toLocaleString()} ${d.label} games${d.opening ? ` · ${d.opening.eco} ${d.opening.name}` : ''}` }),
      h('div', { className: 'moves' }, d.moves.slice(0, 5).map((m) => { const t = total(m); return h('button', { title: `White wins ${pct(m.white, t)}, draws ${pct(m.draws, t)}, Black wins ${pct(m.black, t)}`, onclick: () => ask(`What if ${m.san}?`) }, h('b', { textContent: m.san }), ` ${pct(t, all)}`, h('span', { className: 'wdl', attrs: { style: `--w:${pct(m.white, t)};--d:${pct(m.draws, t)}` } })); })));
    el.hidden = false;
  }, 250);
}

// ---------- coach model ----------
function modelSheet() {
  const note = h('p', { className: 'err' }), ok = h('p');
  const cur = status, saveIt = async (c) => { note.textContent = ''; ok.textContent = 'Saving and testing...'; try { await api('/api/config', c); await refresh(); const r = await api('/api/coach/test', {}); ok.textContent = `Working. ${status.where} said: "${r.say?.[0] || ''}"`; } catch (e) { ok.textContent = ''; note.textContent = `Not working yet: ${e.message}`; } };
  const field = (label, attrs) => { const i = h('input', attrs); return [h('label', {}, label, i), i]; };
  const [mLbl, model] = field('Model', { value: cur.model || '', placeholder: 'leave empty for the default' });
  const [uLbl, url] = field('Server address', { value: cur.url || '', placeholder: 'https://api.openai.com/v1' });
  const [kLbl, key] = field('API key', { type: 'password', placeholder: cur.hasKey ? 'saved; leave empty to keep it' : 'paste your key', autocomplete: 'off' });
  const kind = h('select', {}, [['off', 'Board only (free, no model)'], ['ollama', 'Ollama on this computer (free)'], ['cli', 'Claude Code, Codex or OpenCode'], ['anthropic', 'Anthropic API key'], ['openai', 'OpenAI-compatible API key']].map(([v, t]) => h('option', { value: v, textContent: t, selected: (cur.kind || 'off') === v })));
  const cli = h('select', {}, Object.entries(cur.clis || {}).map(([v, has]) => h('option', { value: v, textContent: `${{ claude: 'Claude Code (about 5 s)', codex: 'Codex (about 15 s)', opencode: 'OpenCode (1 to 3 min, not recommended)' }[v]}${has ? '' : ' (not found)'}`, disabled: !has, selected: cur.cli === v })));
  const extra = h('div');
  const draw = () => {
    const k = kind.value, o = status.ollama || {};
    extra.replaceChildren(...{
      off: [h('p', { textContent: 'Board questions are still answered on this computer by Stockfish and the rules of chess.' })],
      ollama: o.running ? [h('label', {}, 'Model', h('select', { onchange: (e) => { model.value = e.target.value; } }, [h('option', { textContent: o.models.length ? 'pick one' : 'none installed yet', value: '' }), ...o.models.map((m) => h('option', { value: m, textContent: m, selected: m === cur.model }))])), h('p', { textContent: 'Get a small free model (about 2 GB, one time):' }), h('div', { className: 'row' }, ['llama3.2:3b', 'qwen3:1.7b', 'gemma3:4b'].map((m) => h('button', { textContent: `Download ${m}`, onclick: (e) => pull(m, e.target) })))] : [h('p', { textContent: 'Ollama is not running. Install it from ollama.com (free), open it, then reopen this panel.' }), h('a', { href: 'https://ollama.com/download', target: '_blank', rel: 'noopener', textContent: 'Download Ollama' })],
      cli: [h('label', {}, 'Program', cli), mLbl, h('p', { textContent: 'Uses your existing login and plan for that program. Answers take a few seconds. Claude Code and Codex run in an empty folder with changes switched off. OpenCode uses its own permission settings.' })],
      anthropic: [kLbl, mLbl, h('p', { textContent: 'Paid per use by Anthropic. The key stays on this computer.' })],
      openai: [uLbl, kLbl, mLbl, h('p', { textContent: 'Works with OpenAI, OpenRouter, Groq, LM Studio or any OpenAI-compatible server. The key stays on this computer.' })],
    }[k]);
  };
  async function pull(m, btn) {
    btn.disabled = true;
    try {
      const r = await fetch('/api/ollama/pull', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: m }) }), rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `error ${r.status}`);
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true }); const lines = buf.split('\n'); buf = lines.pop();
        for (const l of lines) { let j; try { j = JSON.parse(l); } catch { continue; } if (j.error) throw new Error(j.error); btn.textContent = j.total ? `${m}: ${Math.round(100 * (j.completed || 0) / j.total)}%` : `${m}: ${j.status}`; }
      }
      model.value = m; await refresh(); btn.textContent = `${m} ready`; draw();
    } catch (e) { btn.disabled = false; note.textContent = `Download failed: ${e.message}`; }
  }
  kind.onchange = draw; draw();
  sheet('Coach model', h('p', { textContent: 'Optional. A model answers open questions in plain words; every chess fact it states is still checked against the board. Only your question, the position and the recent conversation are sent to it.' }),
    h('label', {}, 'Answer with', kind), extra, note, ok,
    h('div', { className: 'row' }, h('button', { className: 'main', textContent: 'Save and test', onclick: () => saveIt({ kind: kind.value, model: model.value.trim() || undefined, url: url.value.trim() || undefined, key: key.value.trim() || undefined, cli: cli.value || undefined }) }), h('button', { textContent: 'Close', onclick: closeSheet })),
    h('h3', { textContent: 'Master games' }), h('label', { className: 'tick' }, h('input', { type: 'checkbox', checked: settings.book !== false, onchange: (e) => { settings.book = e.target.checked; saveSettings(); bookFor = ''; book(state); } }), 'Show what masters played, on the free board and in review'),
    h('p', { textContent: 'From the free Lichess opening explorer. Never shown in lessons, puzzles or while following a shared screen.' }));
}

let engine = null;
function startEngine() { try { const port = workerPort('/engine/stockfish.js'); engine = new Engine(port); port.onerror = () => engine.fail('worker error'); session.engine = engine; } catch { session.engine = null; } }
const progress = new Progress();
export const session = new Session({ out, provider, progress, settings });
startEngine();
Object.assign(globalThis, { __coach: { session, timings, boards, voice, get engine() { return engine; } } }); // for tests and "Inspect the build"

export function ask(text) {
  closeSheet();
  addLine(h('p', { className: 'learner', textContent: text }));
  return session.ask(text);
}
function chip(c) {
  const lesson = session.lesson, puzzle = session.puzzle;
  if (c === 'Next lesson') { const i = LESSONS.indexOf(lesson); return i < 0 || !LESSONS[i + 1] ? open('learn') : lessonAt(LESSONS[i + 1].id); }
  if (c === 'Next puzzle' || c === 'Try a new position') return puzzleAt(puzzle?.next || 'fork-v1');
  if (c === 'Challenge a friend') return open('share');
  if (c === 'New game') return open('practice');
  if (c === 'Review this game') return review(session.tree);
  if (c === 'Undo') return void session.navigate('undo');
  if (c === 'Go back') { if (session.mode === 'play' && session.tree.onGame()) return void session.navigate('undo'); return ask('Go back'); }
  return ask(c);
}

$('ask').onsubmit = (e) => { e.preventDefault(); const v = $('text').value.trim(); if (!v) return; $('text').value = ''; if (listening && !settings.handsFree) stopMic(); ask(v); };
$('stop').onclick = () => session.stop();
$('flip').onclick = () => orient(!white);
$('view').onclick = async () => { const to = view === '3d' ? '2d' : '3d'; if (to === '3d' && !(await load3d())) return notice('3D is not available on this device, so this is the flat board.'); settings.view = to; saveSettings(); setView(to); };
document.querySelectorAll('[data-nav]').forEach((b) => { b.onclick = () => session.navigate(b.dataset.nav); });
const showSound = () => { $('sound').textContent = settings.sound ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', settings.sound); };
$('sound').onclick = () => { settings.sound = !settings.sound; voice.muted = !settings.sound; if (voice.muted) session.stop(); saveSettings(); showSound(); };
showSound();
const trace = () => { $('trace').textContent = session.log.slice(-40).map((e) => `${String(e.at).padStart(7)} ms  turn ${e.turn}  rev ${e.rev}  ${e.kind.padEnd(9)} ${e.detail.slice(0, 80)}`).join('\n'); $('trace').scrollTop = 1e6; };
$('inspect').onclick = () => { const s = $('trace').hidden; $('trace').hidden = !s; $('inspect').setAttribute('aria-expanded', s); if (s) trace(); };

// ---------- microphone ----------
function stopMic() { listening = false; voice.stopListening(); $('mic').setAttribute('aria-pressed', false); setState('ready'); }
function startMic() {
  listening = true; session.stop(); $('mic').setAttribute('aria-pressed', true); setState('listening');
  voice.listen({
    handsFree: settings.handsFree, onBarge: () => session.stop(), onPartial: (t) => { $('text').value = t; }, onFinal: (t) => { $('text').value = ''; ask(t); if (!settings.handsFree) stopMic(); },
    onEnd: () => { if (listening && !settings.handsFree) stopMic(); },
    onError: (e) => { stopMic(); notice({ 'not-allowed': 'The microphone is blocked. You can type instead, or allow it in your browser settings.', 'audio-capture': 'I cannot find a microphone. You can type instead.', network: 'Speech recognition could not connect. You can type instead.', 'no-speech': 'I did not hear anything.' }[e] || 'Speech recognition stopped. You can type instead.'); },
  });
}
$('mic').onclick = () => {
  if (listening) return stopMic();
  if (!voice.canListen) return notice('This browser cannot turn speech into text. Typing works everywhere, and Chrome or Edge support speech.');
  if (store.get('mic-ok')) return startMic();
  sheet('Before you speak', h('p', { textContent: 'Your browser turns speech into text. Some browsers, including Chrome, send the audio to their own servers to do that. Chess Assistant never records or stores it.' }), h('label', { className: 'tick' }, h('input', { type: 'checkbox', checked: settings.handsFree, onchange: (e) => { settings.handsFree = e.target.checked; saveSettings(); } }), 'Keep listening, so I can interrupt by talking (best with headphones)'), h('div', { className: 'row' }, h('button', { className: 'main', textContent: 'Turn on microphone', onclick: () => { store.set('mic-ok', true); closeSheet(); startMic(); } }), h('button', { textContent: 'Not now', onclick: closeSheet })));
};
addEventListener('visibilitychange', () => { if (document.hidden && !globalThis.documentPictureInPicture?.window && !screen?.active) { if (listening) stopMic(); session.stop(); } });

// ---------- sheets ----------
let returnTo = null;
export function sheet(title, ...kids) { returnTo ??= document.activeElement; $('sheet').replaceChildren(h('h2', { textContent: title, tabIndex: -1 }), ...kids.flat()); $('sheet').hidden = false; $('sheet').scrollTop = 0; $('sheet').firstChild.focus({ preventScroll: true }); }
export function closeSheet() { if ($('sheet').hidden) return; $('sheet').hidden = true; document.querySelectorAll('nav button').forEach((b) => b.removeAttribute('aria-current')); if (document.contains(returnTo)) returnTo.focus({ preventScroll: true }); returnTo = null; }
$('sheet').addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
const go = (path) => { if (location.pathname !== path) history.pushState({}, '', path); };

function puzzleAt(id, push = true) { closeSheet(); if (!PUZZLES[id]) return false; orient(PUZZLES[id].side === 'w'); clearLog(); if (push) go(id === 'castle-v1' ? '/try/castle' : `/p/${id}`); return session.startPuzzle(id); }
function lessonAt(id) { closeSheet(); clearLog(); go(`/learn/${id}`); const l = LESSONS.find((x) => x.id === id); orient(!l || l.fen.split(' ')[1] === 'w'); return session.startLesson(id); }
const clearLog = () => { $('log').replaceChildren(); };
const LEVELS = ['', 'Beginner', 'Improving', 'Advanced'];
const pickOne = (label, value, opts, set) => { const s = h('select', { onchange: () => { set(s.value); saveSettings(); Object.assign(session.settings, settings); } }, Object.entries(opts).map(([v, t]) => h('option', { value: v, textContent: t, selected: String(value) === v }))); return h('label', {}, label, s); };

const pages = {
  learn() {
    const weak = progress.weakest(), next = weak && LESSONS.find((l) => l.tag === weak), groups = [...new Set(LESSONS.map((l) => l.group))], done = (id) => { const i = progress.data.items[id]; return i?.alone ? 'Solved alone' : i?.solved ? 'Solved' : ''; };
    const item = (id, title, fn, extra) => h('button', { onclick: fn }, title, h('small', { textContent: done(id) || extra || '' }));
    sheet('Learn', next ? [h('h3', { textContent: 'Practise next' }), h('p', { textContent: `You miss ${weak} most often.` }), h('div', { className: 'items' }, item(next.id, next.title, () => lessonAt(next.id)))] : [], h('h3', { textContent: 'Puzzles' }), h('div', { className: 'items' }, Object.entries(PUZZLES).map(([id, p]) => item(id, p.title, () => puzzleAt(id)))),
      groups.map((g) => [h('h3', { textContent: g }), h('div', { className: 'items' }, LESSONS.filter((l) => l.group === g).map((l) => item(l.id, l.title, () => lessonAt(l.id), LEVELS[l.level])))]),
      h('h3', { textContent: 'Your progress' }), h('p', { textContent: 'Saved only in this browser.' }), h('div', { className: 'row' }, h('button', { textContent: 'Export', onclick: () => download('chess-progress.json', JSON.stringify(progress.data, null, 2), 'application/json') }), h('button', { textContent: 'Delete progress', onclick: (e) => { if (e.target.dataset.sure) { progress.clear(); pages.learn(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Delete for good?'; } } })));
  },
  practice() {
    const saved = store.get('session'), fen = h('input', { placeholder: 'Paste a FEN, or leave empty for a new game', id: 'fen' }), err = h('p', { className: 'err' }); let side = 'w';
    const start = (kind) => { err.textContent = ''; try { const f = fen.value.trim(); const tree = new Tree(f || undefined); closeSheet(); clearLog(); go('/practice'); if (kind === 'free') session.startFree(tree, f ? 'Position set. A FEN does not say what happened before, so I cannot see earlier repetitions.' : undefined); else { const s = side === 'r' ? 'wb'[Math.random() * 2 | 0] : side; orient(s === 'w'); session.startGame({ tree, side: s }); } out.saved(); } catch (e) { err.textContent = `That position does not work: ${e.message.replace(/^Invalid FEN: /, '')}.`; } };
    const lbl = h('span', { textContent: settings.skill }), range = h('input', { type: 'range', min: 0, max: 20, value: settings.skill, oninput: () => { settings.skill = +range.value; lbl.textContent = range.value; session.settings.skill = settings.skill; saveSettings(); } });
    sheet('Practice', saved ? h('div', { className: 'row' }, h('button', { className: 'main', textContent: 'Continue saved game', onclick: () => { try { const t = Tree.fromJSON(saved.tree); closeSheet(); clearLog(); go('/practice'); orient(saved.side === 'w'); saved.mode === 'free' ? session.startFree(t) : session.startGame({ tree: t, side: saved.side }); } catch { store.set('session', null); err.textContent = 'The saved game could not be read.'; } } })) : null,
      pickOne('You play', side, { w: 'White', b: 'Black', r: 'Random' }, (v) => { side = v; }), h('label', {}, 'Bot strength: ', lbl, ' of 20', range), pickOne('Coaching', settings.coaching, { off: 'Off', normal: 'Hints as questions', full: 'Point out dangers' }, (v) => { settings.coaching = v; }), pickOne('Your level', settings.level, { 1: 'Beginner', 2: 'Improving', 3: 'Advanced' }, (v) => { settings.level = +v; }), h('label', {}, 'Position', fen), err,
      h('div', { className: 'row' }, h('button', { className: 'main', textContent: 'Play the bot', onclick: () => start('bot') }), h('button', { textContent: 'Free board', onclick: () => start('free') }), h('button', { textContent: 'Copy current FEN', onclick: (e) => { navigator.clipboard?.writeText(session.tree.get().fen).then(() => { e.target.textContent = 'Copied'; }, () => { fen.value = session.tree.get().fen; fen.select(); }); } })),
      h('p', { textContent: provider.ready ? `Open questions are answered by ${provider.where}. Your question and the position are sent there.` : 'Coaching runs on this computer. It answers questions about the board, not open conversation. docs/START.md explains how to add a language model.' }),
      h('button', { textContent: 'Choose a coach model', onclick: modelSheet }));
  },
  review() {
    const box = h('textarea', { placeholder: '1. e4 e5 2. Nf3 Nc6 ...', id: 'pgn' }), err = h('p', { className: 'err' });
    const load = (t) => { err.textContent = ''; try { review(Tree.fromPgn(t)); } catch (e) { err.textContent = `${e.message} Your current board is unchanged.`; } };
    sheet('Review a finished game', h('p', { textContent: 'Paste a PGN. I look for up to three moments worth replaying.' }), h('label', {}, 'PGN', box), err, h('label', {}, 'Or open a .pgn file', h('input', { type: 'file', accept: '.pgn,text/plain', onchange: async (e) => { const f = e.target.files[0]; if (f) { box.value = (await f.text()).slice(0, 200000); } } })), h('div', { className: 'row' }, h('button', { className: 'main', textContent: 'Review game', onclick: () => load(box.value) }), h('button', { textContent: 'Try a sample', onclick: () => { box.value = '[White "Learner"]\n[Black "Friend"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1'; load(box.value); } })));
  },
  share() {
    const id = PUZZLES[session.puzzle?.id] ? session.puzzle.id : 'castle-v1', url = `${location.origin}${id === 'castle-v1' ? '/try/castle' : `/p/${id}`}`, box = h('input', { value: url, readOnly: true }), note = h('p');
    const text = `${PUZZLES[id].title}`;
    sheet('Challenge a friend', h('p', { textContent: 'They get this link and nothing else: no name, no result, no answer.' }), box, h('div', { className: 'row' }, h('button', { className: 'main', textContent: 'Copy link', onclick: async () => { try { await navigator.clipboard.writeText(url); note.textContent = 'Copied.'; } catch { box.select(); note.textContent = 'Press Ctrl+C or Cmd+C to copy the selected link.'; } } }), navigator.share ? h('button', { textContent: 'Share', onclick: () => navigator.share({ title: text, url }).catch(() => {}) }) : null, h('button', { textContent: 'Close', onclick: closeSheet })), note, location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? h('p', { textContent: 'This copy runs only on your computer, so the link works here until the app is hosted.' }) : null, h('h3', { textContent: 'Cards' }), h('div', { className: 'row' }, ['question', 'answer'].map((k) => h('button', { textContent: `Download ${k} card`, onclick: async () => downloadBlob(`${id}-${k}.png`, await shareCards(id, k)) }))));
  },
  screen: () => screen.open(),
};
export function open(name) { session.stop(); document.querySelectorAll('nav button').forEach((b) => (b.dataset.mode === name ? b.setAttribute('aria-current', true) : b.removeAttribute('aria-current'))); pages[name](); }
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => (b.getAttribute('aria-current') ? closeSheet() : open(b.dataset.mode)); });
function downloadBlob(name, blob) { const u = URL.createObjectURL(blob); h('a', { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
const download = (n, t, type) => downloadBlob(n, new Blob([t], { type }));

// ---------- review ----------
async function review(tree) { closeSheet(); clearLog(); go('/review'); await session.startReview(tree); renderReview(); setState(voice.saying ? 'speaking' : 'ready'); }
function renderReview() {
  const el = $('review'); if (session.mode !== 'review') { el.hidden = true; return; }
  const T = session.tree, item = (n) => h('button', { textContent: n.san, onclick: () => session.navigate(n.id), attrs: n.id === T.current ? { 'aria-current': 'true' } : {} });
  const moves = []; const walk = (node, first) => { const kids = node.children.map((i) => T.get(i)); if (!kids.length) return; const [m, ...alt] = kids, f = node.fen.split(' '); if (f[1] === 'w' || first) moves.push(h('i', { textContent: ` ${f[5]}${f[1] === 'w' ? '.' : '...'} ` })); moves.push(item(m)); for (const a of alt) { moves.push(h('i', { textContent: ' (' }), item(a)); let x = a; while (x.children.length) { x = T.get(x.children[0]); moves.push(item(x)); } moves.push(h('i', { textContent: ') ' })); } walk(m, alt.length > 0); }; walk(T.root, true);
  el.replaceChildren(h('h2', { textContent: 'Your game' }), h('div', { className: 'row' }, (session.review?.drops || []).map((d, i) => h('button', { textContent: `Retry move ${d.number}: ${d.san}`, onclick: () => session.retry(i) }))), h('div', { className: 'moves' }, moves), h('div', { className: 'row' }, h('button', { textContent: 'Export annotated PGN', onclick: () => download('reviewed-game.pgn', T.pgn(), 'application/x-chess-pgn') })));
  el.hidden = false;
}

// ---------- screen reading ----------
const screen = screenMode({ h, sheet, closeSheet, session, orient, notice, video: $('cam'), clearLog, go });

// ---------- floating window ----------
if (globalThis.documentPictureInPicture) {
  $('pop').hidden = false;
  $('pop').onclick = async () => { const w = await documentPictureInPicture.requestWindow({ width: 380, height: 460 }); const css = h('link', { rel: 'stylesheet', href: `${location.origin}/style.css` }); w.document.head.append(css); w.document.body.className = 'floating'; const p = $('panel'), home = p.parentNode; $('pop').hidden = true; w.document.body.append(p); w.addEventListener('pagehide', () => { home.append(p); $('pop').hidden = false; }); };
  // the panel's elements move between documents, so look in both
  const get = document.getElementById.bind(document); document.getElementById = (id) => get(id) || documentPictureInPicture.window?.document.getElementById(id);
}

// ---------- start ----------
function route() {
  const p = location.pathname, id = p.match(/^\/p\/([\w-]+)$/)?.[1], l = p.match(/^\/learn\/([\w-]+)$/)?.[1];
  if (id && puzzleAt(id, false)) return; if (l && LESSONS.some((x) => x.id === l)) return void lessonAt(l);
  puzzleAt('castle-v1', false);
  if (id) notice('That puzzle link is not known here, so this is the first lesson.');
  if (p === '/practice') open('practice'); else if (p === '/review') open('review'); else if (p === '/learn') open('learn');
}
addEventListener('popstate', route);
voice.synth?.getVoices(); // starts loading voices
setView('2d'); route();
if (settings.view !== '2d') load3d().then((ok) => {
  if (ok) setView('3d');
  // without a graphics card 3D would lag, so stay flat unless the learner asked for 3D
  if (ok && settings.view === 'auto' && boards['3d'].cost() > 60) { setView('2d'); }
  document.documentElement.dataset.ready = view;
}); else document.documentElement.dataset.ready = '2d';
