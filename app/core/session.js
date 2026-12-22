// The coach. It has no DOM code: the page and the tests drive it the same way.
// Every input starts a new turn. Anything still running from an older turn is
// aborted, and its result is dropped even if the abort arrives too late.
import { Tree } from './tree.js';
import * as F from './facts.js';
import { matchMoves, parse } from './intent.js';
import { evalWords } from './engine.js';
import { GLOSSARY, LESSONS, PUZZLES } from './content.js';

const { NAMES, VALUE, colorName, list, other } = F;

export class Session {
  /** out: { board(state), say(segments, ids), silence(), status(s), chips(list), event(e) } */
  constructor({ engine = null, provider = null, out, progress = null, settings = {} }) {
    Object.assign(this, { engine, provider, out, progress });
    this.settings = { level: 1, coaching: 'normal', skill: 4, ...settings };
    this.turn = 0; this.abort = new AbortController();
    this.log = []; this.talk = []; this.last = [];
    this.mode = 'free'; this.side = 'w'; this.tree = new Tree(); this.quiz = null; this.pending = null; this.hints = 0;
  }

  // ---------- turns ----------
  begin(kind, detail = '') {
    this.abort.abort();
    this.abort = new AbortController();
    this.turn++;
    this.out.silence();
    this.#event(kind, detail);
    return { turn: this.turn, signal: this.abort.signal };
  }

  live(t) { return t.turn === this.turn && !t.signal.aborted; }

  #event(kind, detail = '') {
    const e = { at: Math.round(performance.now()), turn: this.turn, rev: this.tree.revision, branch: this.tree.current, kind, detail: String(detail) };
    this.log.push(e);
    if (this.log.length > 300) this.log.shift();
    this.out.event?.(e);
  }

  show(marks = []) {
    this.marks = marks;
    const n = this.tree.get();
    this.out.board({ fen: n.fen, last: n.parent ? { from: n.from, to: n.to } : null, marks, rev: this.tree.revision, preview: !this.tree.onGame(), tree: this.tree, quiz: !!this.quiz });
  }

  /** segments: strings or { text, marks }. A mark only ever appears with the position it was made for. */
  say(t, segments, chips) {
    if (!this.live(t)) { this.#event('dropped', 'late reply'); return false; }
    const rev = this.tree.revision;
    const segs = segments.filter(Boolean).map((s) => (typeof s === 'string' ? { text: s } : s)).map((s) => ({ ...s, speech: F.speakable(s.text), turn: t.turn, rev }));
    this.last = segs;
    this.talk.push({ who: 'coach', text: segs.map((s) => s.text).join(' ') });
    this.#event('say', segs.map((s) => s.text).join(' '));
    this.out.say(segs, { turn: t.turn, rev });
    this.out.status('ready');
    if (chips) this.out.chips(chips);
    const sq = segs.flatMap((s) => s.marks || []).map((m) => m.at || m.to).filter(Boolean);
    if (sq.length) this.context = { square: sq[sq.length - 1] };
    return true;
  }

  /** The page calls this when it is about to draw a mark for a spoken segment. */
  mark(seg) {
    if (seg.turn !== this.turn || seg.rev !== this.tree.revision) { this.#event('dropped', 'late mark'); return false; }
    if (seg.marks) { this.show(seg.marks); this.#event('mark', seg.marks.map((m) => m.at || `${m.from}-${m.to}`).join(' ')); }
    return true;
  }

  async think(t, fen, opts) {
    this.out.status('thinking');
    this.#event('search', fen.split(' ')[0]);
    const r = this.engine && !this.engine.failed ? await this.engine.search(fen, { signal: t.signal, ...opts }).catch(() => null) : null;
    if (!this.live(t)) { this.#event('dropped', 'late analysis'); return { stale: true }; }
    this.out.status('ready');
    this.#event('analysis', r ? `${r.move} depth ${r.depth}` : 'unavailable');
    return r || { none: true };
  }

  // ---------- starting points ----------
  #reset(kind, detail, tree, extra = {}) {
    const t = this.begin(kind, detail);
    Object.assign(this, { tree, quiz: null, pending: null, hints: 0, over: false, lesson: null, puzzle: null, review: null, context: {}, asked: 0, ...extra });
    this.home = tree.current;
    this.show();
    return t;
  }

  startPuzzle(id) {
    const p = PUZZLES[id];
    if (!p) return false;
    const tree = new Tree(p.fen);
    for (const m of (p.moves || '').split(' ').filter(Boolean)) tree.commit(m);
    const t = this.#reset('puzzle', id, tree, { mode: 'learn', side: p.side });
    this.puzzle = { id, ...p };
    this.progress?.start(id);
    if (p.attacker) this.#askTargets(t, p.attacker, [p.ask + ' Tap them.'], () => p.after);
    else this.say(t, [p.ask], id === 'castle-v1' ? ['Can I take on e5?', 'What if I castle?', 'Hint'] : ['Hint']);
    return true;
  }

  startLesson(id) {
    const l = LESSONS.find((x) => x.id === id);
    if (!l) return false;
    const t = this.#reset('lesson', id, new Tree(l.fen), { mode: 'learn', side: l.fen.split(' ')[1] });
    this.lesson = l;
    this.progress?.start(id);
    this.say(t, [l.ask], ['Hint', 'Show me']);
    return true;
  }

  startGame({ fen, side = 'w', tree } = {}) {
    const tr = tree || new Tree(fen);
    const t = this.#reset('game', side, tr, { mode: 'play', side });
    const end = F.ending(tr.chess());
    this.say(t, [end || `You play ${colorName(side)}. ${tr.get().fen.split(' ')[1] === side ? 'Your move.' : 'I start.'}`], ['Hint', 'What is attacked?', 'Undo']);
    if (!end && tr.get().fen.split(' ')[1] !== side) this.#bot(t);
  }

  startFree(tree = new Tree(), message = 'Free board. Move for both sides, or ask me anything about the position.') {
    const t = this.#reset('free', '', tree, { mode: 'free', side: this.side });
    this.say(t, [message], ['What is attacked?', 'Best move', 'Who is better?']);
  }

  // ---------- input ----------
  navigate(what) {
    const t = this.begin('navigate', what);
    this.quiz = null; this.pending = null;
    const T = this.tree;
    let ok;
    if (this.mode === 'play' && T.onGame() && (what === 'back' || what === 'undo')) {
      const mine = T.get().color === this.side;
      ok = T.undo(mine ? 1 : 2);
    } else if (what === 'redo') ok = this.mode === 'play' && T.onGame() ? T.redo() && (T.get().color === this.side ? T.redo() || true : true) : T.forward();
    else if (what === 'back') ok = T.back();
    else if (what === 'forward') ok = T.forward();
    else if (what === 'game') ok = T.toGame();
    else ok = T.goto(what);
    this.over = false;
    this.show();
    this.out.status('ready');
    this.#resume(t);
    return !!ok && this.live(t);
  }

  stop() { const t = this.begin('stop'); this.show(this.marks || []); this.out.status('ready'); this.#resume(t); }

  /** If it is the bot's turn in the real game, let it move. Any question asked meanwhile would otherwise strand it. */
  #resume(t) {
    if (this.mode !== 'play' || !this.live(t) || !this.tree.onGame() || this.over) return;
    const c = this.tree.chess();
    if (c.turn() !== this.side && !F.ending(c)) this.#bot(t);
  }

  /** Click, drag or keyboard. */
  async boardMove(from, to, promotion) {
    if (this.quiz) return this.tap(to);
    const t = this.begin('move', from + to);
    this.pending = null;
    const c = this.tree.chess();
    const mv = c.moves({ verbose: true }).find((m) => m.from === from && m.to === to && (m.promotion || '') === (promotion || (m.promotion ? 'q' : '')));
    if (!mv) { this.show(); this.say(t, [F.whyIllegal(c, from, to)]); return false; }
    await this.#play(t, mv);
    return true;
  }

  tap(square) {
    const q = this.quiz;
    if (!q) return false;
    const t = this.begin('tap', square);
    const c = this.tree.chess(), p = c.get(square), a = c.get(q.from);
    const shown = () => [...q.found].map((s) => ({ at: s, kind: 'threat' }));
    if (q.targets.some((x) => x.square === square)) {
      if (q.found.has(square)) { this.show(shown()); this.say(t, [`You already have ${square}. Find the other one.`]); return true; }
      q.found.add(square);
      if (q.found.size === q.targets.length) { this.#finishTargets(t, true); return true; }
      this.show(shown());
      this.say(t, [`Yes, the ${NAMES[p.type]} on ${square}. What else?`], ['Show me']);
      return true;
    }
    q.wrong++;
    this.show(shown());
    const hits = p && p.color !== a.color && c.attackers(square, a.color).includes(q.from);
    this.say(t, [!p ? `${square} is empty. Tap a piece that is under attack.` : p.color === a.color ? `That is ${colorName(p.color)}'s own piece.`
      : hits ? `The ${NAMES[a.type]} does reach ${square}, but it is defended. Look for a better target.` : `The ${NAMES[a.type]} on ${q.from} does not attack ${square}.`], ['Show me']);
    return true;
  }

  async ask(raw) {
    const text = raw.trim().slice(0, 400);
    if (!text) return;
    const t = this.begin('ask', text);
    await this.#answer(t, text);
    this.#resume(t);
  }

  async #answer(t, text) {
    this.talk.push({ who: 'learner', text });
    let c = this.tree.chess();
    const it = parse(text, c, { ...this.context, side: this.side });
    if (it.type === 'stop') { this.show(); this.out.status('ready'); return; }
    if (it.type === 'fairplay' && this.mode !== 'review') return void this.say(t, ['Then I will stay quiet. Outside help is not allowed in live games. Bring me the game when it is over and we will go through it.'], []);
    if (it.type === 'chat') return void this.say(t, [it.hello ? 'Hello. Try a move, or ask me what happens if you play it.' : 'Any time. What would you like to try next?']);
    if (it.type === 'wrongturn') return void this.say(t, [`It is ${colorName(c.turn())}'s move here. Try a move for ${colorName(c.turn())} first, then ask what ${it.color === 'w' || it.color === 'white' ? 'White' : 'Black'} can do.`]);
    if (it.type === 'resign' || it.type === 'draw') {
      if (this.mode !== 'play' || this.over || F.ending(c)) return void this.say(t, ['There is no game against the bot to end here.']);
      if (it.type === 'draw') return void this.say(t, [c.isDraw() ? F.ending(c) : 'I would rather play on. If a position repeats three times, you can claim a draw.']);
      this.over = true; this.tree.result = this.side === 'w' ? '0-1' : '1-0'; this.out.saved?.();
      return void this.say(t, ['You resigned. Shall we look at where it turned?'], ['Review this game', 'New game']);
    }
    if (it.type === 'about') return void this.#about(t, c, it);
    if (it.type === 'flip') { this.out.flip?.(); return void this.say(t, ['Flipped.']); }
    if (it.type === 'define') return void this.say(t, [GLOSSARY[it.term]]);
    if (it.type === 'back') { this.quiz = null; this.pending = null; this.mode === 'play' && this.tree.onGame() ? this.tree.undo(it.steps) : this.tree.back(it.steps); this.show(); return void this.say(t, [`Back ${it.steps === 1 ? 'one move' : `${it.steps} moves`}.`]); }

    // "what if I castle instead?" means: from the decision, not from this side line
    let found = it.avoid ? { moves: [], named: false } : matchMoves(text, c, this.context);
    if (it.avoid && !this.tree.onGame()) { this.quiz = null; this.pending = null; this.tree.goto(this.#decision()); c = this.tree.chess(); this.show(); }
    if (it.back || (this.quiz && found.named) || (!found.moves.length && found.named && !this.tree.onGame())) {
      const home = this.#decision();
      const alt = matchMoves(text, this.tree.chess(home), this.context);
      if (alt.moves.length || it.back) { this.quiz = null; this.pending = null; this.tree.goto(home); c = this.tree.chess(); found = alt; this.show(); }
    }
    if (found.moves.length > 1) {
      const kinds = [...new Set(found.moves.map((m) => `the ${NAMES[m.piece]} on ${m.from}`))];
      if (kinds.length === 1) return void this.say(t, [{ text: `${kinds[0][0].toUpperCase()}${kinds[0].slice(1)} can go to ${list([...new Set(found.moves.map((m) => m.to))])}.`, marks: [{ at: found.moves[0].from, kind: 'candidate' }] }], found.moves.slice(0, 4).map((m) => m.san));
      if (new Set(found.moves.map((m) => m.to)).size === 1 || !found.to) return void this.say(t, [found.moves.length > 5 ? 'Several moves fit that. Which square do you mean?' : `Which one: ${kinds.slice(0, -1).join(', ')} or ${kinds[kinds.length - 1]}?`], found.moves.slice(0, 4).map((m) => m.san));
    }
    if (found.moves.length) {
      const mv = found.moves[0];
      if (it.command && this.tree.onGame()) return this.#play(t, mv);
      return this.#whatIf(t, mv, it.asking);
    }
    if (found.castle) return void this.say(t, [F.whyNoCastle(c, found.castle) || 'Castling is not possible here.']);
    if (it.back) return void this.say(t, ['Back at the decision. What would you like to try?'], this.puzzle?.id === 'castle-v1' ? ['Can I take on e5?', 'What if I castle?'] : ['Hint', 'Best move']);
    if (found.named && found.to && it.otherwise === 'unknown' || (found.take && found.to)) {
      const who = found.mover ? `a ${NAMES[found.mover]}` : 'any piece';
      return void this.say(t, [found.take && !c.get(found.to) ? `There is nothing to take on ${found.to}.` : `I cannot find a legal way for ${who} to ${found.take ? 'take on' : 'reach'} ${found.to}.${c.isCheck() ? ' The king is in check.' : ''}`]);
    }
    return this.#topic(t, it.otherwise, text, c);
  }

  #about(t, c, it) {
    if (it.empty) return void this.say(t, [c.get(it.empty) ? `The piece on ${it.empty} is a ${NAMES[c.get(it.empty).type]}.` : `There is no ${it.kind || 'piece'} on ${it.empty}.`]);
    const one = (sq) => {
      const p = c.get(sq), foe = other(p.color), hit = c.attackers(sq, foe), help = c.attackers(sq, p.color), aims = F.targetsOf(c, sq);
      const safe = p.type === 'k' ? (hit.length ? 'is in check' : 'is not in check') : !hit.length ? 'is not attacked' : F.inDanger(c, p.color).some((x) => x.square === sq) ? help.length ? 'is attacked by something cheaper' : 'is attacked and has no defender' : `is attacked, but ${help.length === 1 ? 'one piece defends it' : `${help.length} pieces defend it`}`;
      return { text: `${colorName(p.color)}'s ${NAMES[p.type]} on ${sq} ${safe}.${aims.length ? ` It threatens the ${list(aims.map((x) => `${NAMES[x.type]} on ${x.square}`))}.` : ''}`, marks: [{ at: sq, kind: hit.length && !/defend/.test(safe) ? 'threat' : 'candidate' }, ...aims.map((x) => ({ from: sq, to: x.square, kind: 'threat' }))] };
    };
    return void this.say(t, (it.squares || [it.square]).slice(0, 3).map(one), ['What is attacked?', 'Best move']);
  }

  // ---------- behaviour ----------
  #decision() {
    if (this.mode === 'learn' || this.mode === 'review') return this.home;
    return this.tree.game;
  }

  async #play(t, mv) {
    const T = this.tree, before = T.chess();
    if (this.lesson) return this.#lessonMove(t, mv, before);
    if (this.review?.retry) return this.#retryMove(t, mv);
    if (this.puzzle?.accept) return this.#lessonMove(t, mv, before, this.puzzle);
    if (this.over) return void this.say(t, ['That game is over.'], ['New game', 'Review this game']);
    if (this.mode === 'play' && T.onGame()) {
      if (before.turn() !== this.side) return void this.say(t, ['Give me a second, it is my turn.']);
      T.commit(mv.san); this.show(); this.#event('commit', mv.san);
      const end = F.ending(T.chess());
      if (end) { this.show(); this.out.saved?.(); return void this.say(t, [end], ['New game', 'Review this game']); }
      return this.#bot(t);
    }
    if (this.mode === 'free' && T.onGame()) {
      T.commit(mv.san); this.show(); this.#event('commit', mv.san); this.out.saved?.();
      const f = F.moveFacts(before, T.chess(), mv);
      return void this.say(t, [F.ending(T.chess()) || this.#describe(mv, f)[0]], ['What is attacked?', 'Best move', 'Undo']);
    }
    return this.#whatIf(t, mv, false, true);
  }

  async #bot(t) {
    const c = this.tree.chess();
    const r = await this.think(t, c.fen(), { skill: this.settings.skill, depth: Math.max(2, Math.min(12, 2 + Math.round(this.settings.skill / 2))) });
    if (r.stale) return;
    const san = r.none ? this.#sample(c).san : c.move(r.move) && c.history().pop();
    this.tree.toGame();
    const n = this.tree.commit(san);
    if (!n) return;
    this.#event('bot', san);
    this.show(); this.out.saved?.();
    const now = this.tree.chess(), end = F.ending(now);
    if (end) return void this.say(t, [`${san}. ${end}`], ['New game', 'Review this game']);
    const danger = F.inDanger(now, this.side);
    const warn = this.settings.coaching === 'off' ? null : now.isCheck() ? 'You are in check.'
      : danger.length && this.settings.coaching === 'full' ? { text: `Careful: your ${NAMES[danger[0].type]} on ${danger[0].square} is attacked.`, marks: [{ at: danger[0].square, kind: 'threat' }] }
        : danger.length ? 'Something of yours is attacked. Can you see it?' : null;
    this.say(t, [r.none ? `I play ${san}. The engine is unavailable, so this is a simple reply.` : `I play ${san}.`, warn], ['Hint', 'What is attacked?', 'Undo']);
  }

  /** A legal reply for when the engine is missing: capture the most, or make threats. */
  #sample(c) {
    const score = (m) => { const d = new (c.constructor)(c.fen()); d.move(m.san); return (m.captured ? VALUE[m.captured] : 0) + (d.isCheckmate() ? 999 : 0) + F.targetsOf(d, m.to).length * 1.5 - (d.attackers(m.to, d.turn()).length ? VALUE[m.piece] : 0); };
    return c.moves({ verbose: true }).map((m) => [score(m), m]).sort((a, b) => b[0] - a[0])[0][1];
  }

  /** Previews a move on a side branch, then the most useful reply. */
  async #whatIf(t, mv, asking, played = false) {
    const T = this.tree;
    this.quiz = null; this.pending = null;
    const before = T.chess(), origin = T.current;
    const probe = new before.constructor(before.fen()); probe.move(mv.san);
    const f = F.moveFacts(before, probe, mv);
    if (f.castle || f.mate || f.stalemate) {
      T.preview(mv.san); this.show();
      this.#event('preview', mv.san);
      const segs = this.#describe(mv, f);
      if (asking && !f.mate) segs.unshift('Yes.');
      return void this.say(t, segs, this.#after());
    }
    if (!asking) { T.preview(mv.san); this.show(); this.#event('preview', mv.san); }
    const r = await this.think(t, probe.fen(), { depth: 14 });
    if (r.stale) return;
    const rp = r.none ? this.#sample(probe) : probe.moves({ verbose: true }).find((m) => m.from + m.to + (m.promotion || '') === r.move);
    const after = new before.constructor(probe.fen()); after.move(rp.san);
    const hits = F.targetsOf(after, rp.to);
    const double = hits.length > 1;
    if (asking) {
      this.pending = { origin, mv, rp, f, none: r.none, hits };
      const you = double ? `Before you do: what could Black's ${NAMES[rp.piece]} attack from ${rp.to}?`.replace('Black', colorName(rp.color))
        : rp.captured && rp.to === mv.to ? `But ${colorName(rp.color)} can take back with ${rp.san}. Is the trade good for you?` : `${colorName(rp.color)}'s likely reply is ${rp.san}. What does it change?`;
      return void this.say(t, [`${mv.san} is legal.`, you], ['Show me', 'What if I castle?'].filter((x) => x !== 'What if I castle?' || before.moves().includes('O-O')));
    }
    return this.#reply(t, { mv, rp, f, none: r.none, hits, line: r }, played);
  }

  #reply(t, { mv, rp, f, none, hits, line }, quiz) {
    const T = this.tree;
    T.preview(rp.san); this.show();
    this.#event('preview', rp.san);
    const foe = colorName(rp.color), sample = none ? `The engine is unavailable. One reply worth seeing is ${rp.san}.` : `${foe} can answer ${rp.san}.`;
    if (hits.length > 1) {
      if (quiz) return this.#askTargets(t, rp.to, [sample, `Which ${["", "", "two", "three", "four"][hits.length] || "of these"} pieces is the ${NAMES[rp.piece]} attacking? Tap them.`]);
      return void this.#revealTargets(t, rp.to, hits, [sample]);
    }
    const lead = this.#describe(mv, f)[0], now = T.chess();
    const lost = rp.captured ? `${rp.captured === mv.piece && rp.to === mv.to ? 'It takes the piece that just moved' : `It takes your ${NAMES[rp.captured]}`}.` : hits.length ? { text: `Now your ${NAMES[hits[0].type]} on ${hits[0].square} is attacked.`, marks: [{ from: rp.to, to: hits[0].square, kind: 'threat' }, { at: hits[0].square, kind: 'threat' }] } : null;
    this.say(t, [lead, sample, F.ending(now) || lost, none || !line ? null : `${evalWords(line, rp.color)}.`], this.#after());
  }

  #describe(mv, f) {
    const s = [], me = colorName(mv.color);
    if (f.mate) return [`${mv.san}. That is checkmate.`];
    if (f.stalemate) return [`${mv.san} is stalemate. No legal move and no check, so it is a draw.`];
    if (f.castle) {
      const r = mv.color === 'w' ? 1 : 8, [k, rk] = f.castle === 'k' ? [`g${r}`, `f${r}`] : [`c${r}`, `d${r}`];
      s.push({ text: `The king goes to ${k} and the rook to ${rk}, in one move.`, marks: [{ at: k, kind: 'safe' }, { at: rk, kind: 'safe' }] });
      s.push('That is allowed because neither has moved, the path is clear, and the king crosses no attacked square.');
      const g = f.newlyDefended.filter((p) => p.square !== rk);
      if (g.length) s.push({ text: `What changed: your ${NAMES[g[0].type]} on ${g[0].square} now has a defender.`, marks: [{ from: k, to: g[0].square, kind: 'safe' }, { at: g[0].square, kind: 'safe' }] });
      return s;
    }
    const bits = [];
    if (f.enPassant) bits.push('takes en passant'); else if (f.captured) bits.push(`takes a ${NAMES[f.captured]}`);
    if (f.promotion) bits.push(`becomes a ${NAMES[f.promotion]}`);
    if (f.check) bits.push('gives check');
    const hit = f.targets.filter((x) => x.type !== 'k');
    if (hit.length) bits.push(`attacks the ${list(hit.slice(0, 2).map((x) => `${NAMES[x.type]} on ${x.square}`))}`);
    s.push(bits.length ? `${mv.san} ${list(bits)}.` : `${me} plays ${mv.san}.`);
    return s;
  }

  #askTargets(t, from, lead, after) {
    const c = this.tree.chess();
    this.quiz = { from, targets: F.targetsOf(c, from), found: new Set(), wrong: 0, after };
    this.show();
    this.say(t, lead, ['Show me', 'Hint']);
  }

  #revealTargets(t, from, hits, lead = [], tail = []) {
    const c = this.tree.chess(), who = NAMES[c.get(from).type];
    const seg = hits.map((h, i) => ({
      text: `${i ? 'And' : `The ${who} attacks`} the ${NAMES[h.type]} on ${h.square}${h.type === 'k' ? '' : h.defenders.length ? '' : ', which has no defender'}.`,
      marks: hits.slice(0, i + 1).flatMap((x) => [{ from, to: x.square, kind: 'threat' }, { at: x.square, kind: 'threat' }]),
    }));
    this.say(t, [...lead, ...seg, ...tail], this.#after());
  }

  #finishTargets(t, solved) {
    const q = this.quiz; this.quiz = null;
    const clean = solved && !q.wrong && !this.hints;
    if (this.puzzle?.attacker || solved) this.progress?.finish(this.puzzle?.id || 'targets', { solved, clean, tag: 'forks' });
    this.done = solved;
    this.#revealTargets(t, q.from, q.targets, solved ? ['Exactly.'] : [], [q.after?.() || 'That is a double attack: one move, two threats.']);
  }

  #after() {
    if (this.puzzle?.id === 'castle-v1') {
      const castled = this.tree.path().some((n) => n.flags && /[kq]/.test(n.flags) && n.id !== this.tree.root.id);
      return castled ? ['Try a new position', 'Go back', 'Can I take on e5?', 'Why?'] : ['What if I castle instead?', 'Go back', 'Why?'];
    }
    if (this.puzzle) return ['Next puzzle', 'Challenge a friend', 'Go back'];
    return ['Go back', 'Best move', 'Why?'];
  }

  #lessonMove(t, mv, before, item = this.lesson) {
    if (item.accept.includes(mv.san)) {
      this.tree.preview(mv.san); this.show();
      this.progress?.finish(item.id, { solved: true, clean: !this.hints, tag: item.tag || 'mate' });
      return void this.say(t, [`${mv.san}. Correct.`, item.why || item.after], [item.group ? 'Next lesson' : 'Next puzzle', ...(item.group ? [] : ['Challenge a friend']), 'Go back']);
    }
    this.progress?.miss(item.id, item.tag || 'mate');
    const probe = new before.constructor(before.fen()); probe.move(mv.san);
    this.show();
    const f = F.moveFacts(before, probe, mv);
    this.say(t, [f.stalemate ? 'That would be stalemate, so only a draw.' : `${mv.san} is legal, but it is not the idea here.`, 'Try again.'], ['Hint', 'Show me']);
  }

  async #topic(t, topic, text, c) {
    const T = this.tree;
    if (topic === 'show') {
      if (this.quiz) { this.hints++; return this.#finishTargets(t, false); }
      const p = this.pending;
      if (p) { this.pending = null; T.goto(p.origin); T.preview(p.mv.san); return this.#reply(t, p, false); }
      const item = this.lesson || (this.puzzle?.accept && this.puzzle);
      if (item && T.current === this.home) { this.hints = 4; T.preview(item.accept[0]); this.show(); this.progress?.finish(item.id, { solved: false, tag: item.tag }); return void this.say(t, [`${item.accept[0]}.`, item.why || item.after], [item.group ? 'Next lesson' : 'Next puzzle', 'Go back']); }
      topic = 'best';
    }
    if (topic === 'next') {
      if (F.ending(c)) return void this.say(t, [F.ending(c)]);
      const r = await this.think(t, c.fen(), { depth: 14 });
      if (r.stale) return;
      if (r.none) return void this.say(t, ['The engine is unavailable, so I cannot continue the line.']);
      return this.#whatIf(t, c.moves({ verbose: true }).find((m) => m.from + m.to + (m.promotion || '') === r.move), false);
    }
    if (topic === 'repeat') return void this.say(t, this.last.map(({ text: x, marks }) => ({ text: x, marks })));
    if (topic === 'back') { this.quiz = null; T.goto(this.#decision()); this.show(); return void this.say(t, ['Back at the decision.']); }
    const over = F.ending(c);
    if (over && (c.isGameOver()) && topic !== 'unknown') return void this.say(t, [over]);
    if (topic === 'hint') return this.#hint(t, c);
    if (topic === 'threats') {
      const all = [...F.inDanger(c, 'w'), ...F.inDanger(c, 'b')].sort((a, b) => VALUE[b.type] - VALUE[a.type]).slice(0, 3);
      return void this.say(t, all.length ? all.map((p) => ({ text: `${colorName(p.color)}'s ${NAMES[p.type]} on ${p.square} is attacked${p.defenders.length ? ' by something cheaper' : ' and has no defender'}.`, marks: [{ from: p.attackers[0], to: p.square, kind: 'threat' }, { at: p.square, kind: 'threat' }] })) : ['Nothing is attacked for free right now. Every attacked piece is defended.']);
    }
    if (this.provider?.ready && ['unknown', 'why', 'recheck'].includes(topic) && await this.#model(t, text, c)) return;
    if (!this.live(t)) return;
    if (topic === 'unknown') return void this.say(t, ['I can answer chess questions about this board. Try “Can I take on e5?”, “What if I castle?”, “What is attacked?” or “Why?”'], ['What is attacked?', 'Best move', 'Hint']);
    const r = await this.think(t, c.fen(), { depth: topic === 'recheck' ? 17 : 14 });
    if (r.stale) return;
    if (r.none) return void this.say(t, ['The engine is unavailable, so I cannot judge that. You can keep playing, and I can still explain rules and threats.'], ['What is attacked?']);
    const line = new c.constructor(c.fen()), sans = [];
    for (const u of r.pv.slice(0, 3)) { try { sans.push(line.move(u).san); } catch { break; } }
    const words = `${evalWords(r, c.turn())} (Stockfish, depth ${r.depth})`;
    if (topic === 'eval') return void this.say(t, [`${words}.`, this.#materialWords(c)]);
    const u = r.move, best = { from: u.slice(0, 2), to: u.slice(2, 4), kind: 'candidate' };
    if (topic === 'recheck') return void this.say(t, [`I checked again. ${words}.`, { text: `The engine's line is ${sans.join(', ')}.`, marks: [best] }]);
    const probe = new c.constructor(c.fen()), mv = probe.move(u), f = F.moveFacts(c, probe, mv);
    if (topic === 'why') {
      const n = T.get(), prev = n.parent ? this.tree.chess(n.parent) : null;
      const lead = prev ? this.#describe({ san: n.san, color: n.color, flags: n.flags, piece: n.piece, captured: n.captured, promotion: n.promotion, to: n.to }, F.moveFacts(prev, c, { color: n.color, to: n.to, flags: n.flags, captured: n.captured, promotion: n.promotion })) : [];
      return void this.say(t, [...lead, `${words}. The main idea now is ${mv.san}.`]);
    }
    this.say(t, [{ text: `The engine prefers ${mv.san}.`, marks: [best] }, this.#describe(mv, f)[0], `${words}.`], [mv.san, 'Why?', 'Go back']);
  }

  #materialWords(c) {
    const m = F.material(c);
    return m ? `${m > 0 ? 'White' : 'Black'} is ahead by ${Math.abs(m)} point${Math.abs(m) === 1 ? '' : 's'} of material.` : 'Material is even.';
  }

  async #hint(t, c) {
    this.hints++;
    if (this.quiz) { const q = this.quiz, left = q.targets.find((x) => !q.found.has(x.square)); return void this.say(t, [this.hints === 1 ? `Follow every line from the ${NAMES[c.get(q.from).type]} on ${q.from} until it hits something.` : `One of them is a ${NAMES[left.type]}.`], ['Show me']); }
    const item = this.lesson;
    if (item && this.hints === 1) return void this.say(t, [item.hint], ['Hint', 'Show me']);
    let u, from, to, san;
    if (item || this.puzzle?.accept) { const m = new c.constructor(c.fen()); try { const x = m.move((item || this.puzzle).accept[0]); from = x.from; to = x.to; san = x.san; } catch { return void this.say(t, ['Go back to the start of the exercise first.'], ['Go back']); } } else {
      const r = await this.think(t, c.fen(), { depth: 13 });
      if (r.stale) return;
      if (r.none) return void this.say(t, ['The engine is unavailable. Check every capture, check and threat yourself first.']);
      u = r.move; from = u.slice(0, 2); to = u.slice(2, 4);
      const m = new c.constructor(c.fen()); san = m.move(u).san;
    }
    const step = Math.min(4, this.hints);
    if (step === 1) return void this.say(t, [c.isCheck() ? 'You are in check. Can you block, capture or step away?' : F.inDanger(c, other(c.turn())).length ? 'Something of theirs is loose. Can you find it?' : F.inDanger(c, c.turn()).length ? 'One of your pieces needs attention. Which one?' : 'Which of your pieces is doing the least?'], ['Hint']);
    if (step === 2) return void this.say(t, [{ text: `Look at the ${NAMES[c.get(from).type]} on ${from}.`, marks: [{ at: from, kind: 'candidate' }] }], ['Hint']);
    if (step === 3) return void this.say(t, [{ text: `Consider ${san}.`, marks: [{ from, to, kind: 'candidate' }] }], ['Hint', san]);
    return this.#whatIf(t, c.moves({ verbose: true }).find((m) => m.san === san), false);
  }

  /** Optional language model. Its reply is used only if every move in it checks out. */
  async #model(t, text, c) {
    this.out.status('thinking');
    const facts = { fen: c.fen(), legal: c.moves(), history: this.tree.path().slice(1).map((n) => n.san), danger: [...F.inDanger(c, 'w'), ...F.inDanger(c, 'b')].map((p) => `${colorName(p.color)} ${NAMES[p.type]} ${p.square}`), level: this.settings.level };
    const r = this.engine && !this.engine.failed ? await this.think(t, c.fen(), { depth: 13 }) : { none: true };
    if (r.stale) return true;
    if (!r.none) facts.engine = { evaluation: evalWords(r, c.turn()), depth: r.depth, pv: r.pv.slice(0, 5) };
    this.out.status('thinking');
    let a = null;
    try { a = await this.provider.ask({ text, facts, talk: this.talk.slice(-8) }, t.signal); } catch (e) { this.#event('model', `failed: ${e.message}`); }
    if (!this.live(t)) { this.#event('dropped', 'late model reply'); return true; }
    this.out.status('ready');
    const ok = a && checkModel(a, c, r.none ? null : r);
    this.#event('model', ok ? 'accepted' : 'rejected');
    if (!ok) return false;
    const T = this.tree;
    for (const san of ok.preview) T.preview(san);
    if (ok.preview.length) this.show();
    this.say(t, ok.say.map((s, i) => (i ? s : { text: s, marks: ok.squares.map((at) => ({ at, kind: 'candidate' })) })), this.#after());
    return true;
  }

  // ---------- review ----------
  async startReview(tree) {
    const line = tree.mainline();
    if (line.length < 5) { const t = this.begin('review', 'short'); this.say(t, ['That game is too short to review.']); return null; }
    const t = this.#reset('review', `${line.length - 1} moves`, tree, { mode: 'review' });
    this.say(t, ['Checking each move. This takes a moment.'], []);
    const evals = [];
    for (let i = 0; i < line.length; i++) {
      const c = tree.chess(line[i].id);
      if (c.isGameOver()) { evals.push({ cp: c.isCheckmate() ? (c.turn() === 'w' ? -10000 : 10000) : 0 }); continue; }
      const r = this.engine && !this.engine.failed ? await this.engine.search(line[i].fen, { depth: 10, signal: t.signal }) : null;
      if (!this.live(t)) return null;
      if (!r) { this.say(t, ['The engine is unavailable, so I cannot find turning points. You can still step through the game.']); return null; }
      const s = c.turn() === 'w' ? 1 : -1;
      evals.push({ cp: Math.max(-1000, Math.min(1000, r.mate !== undefined ? Math.sign(r.mate || -1) * 1000 : r.cp)) * s, best: r.move });
      this.out.reviewProgress?.(i / (line.length - 1));
    }
    const drops = line.slice(1).map((n, i) => ({ node: n.id, parent: n.parent, san: n.san, color: n.color, number: n.fen.split(' ')[5] - (n.color === 'b' ? 1 : 0), loss: (evals[i].cp - evals[i + 1].cp) * (n.color === 'w' ? 1 : -1), best: evals[i].best }))
      .filter((d) => d.loss >= 100).sort((a, b) => b.loss - a.loss).slice(0, 3)
      .sort((a, b) => tree.path(a.node).length - tree.path(b.node).length);
    for (const d of drops) {
      const p = tree.chess(d.parent), b = p.move(d.best); d.bestSan = b.san;
      const n = tree.get(d.node); n.comment ||= `Turning point. ${b.san} was stronger.`; if (!n.nags.length) n.nags.push(d.loss > 250 ? 4 : 2);
      tree.graft(d.parent, b.san);
    }
    this.review = { drops };
    this.show();
    this.say(t, [drops.length ? `I found ${drops.length} turning point${drops.length > 1 ? 's' : ''}. Pick one and try to do better.` : 'No big mistakes from either side. Well played.'], []);
    return drops;
  }

  retry(i) {
    const d = this.review?.drops[i];
    if (!d) return;
    const t = this.begin('retry', d.san);
    this.review.retry = d; this.quiz = this.pending = null; this.hints = 0; this.home = d.parent;
    this.tree.goto(d.parent); this.show();
    this.say(t, [`Move ${d.number}. ${colorName(d.color)} played ${d.san}. What would you play instead?`], ['Hint', 'Best move']);
  }

  async #retryMove(t, mv) {
    const d = this.review.retry, T = this.tree;
    if (T.current !== d.parent) return this.#whatIf(t, mv, false);
    const before = T.chess(), base = await this.think(t, before.fen(), { depth: 12 });
    if (base.stale) return;
    T.preview(mv.san); this.show();
    const c = T.chess();
    const r = c.isGameOver() ? { cp: c.isCheckmate() ? -10000 : 0 } : await this.think(t, c.fen(), { depth: 12 });
    if (r.stale) return;
    if (r.none || base.none) return void this.say(t, ['The engine is unavailable, so I cannot judge that move.']);
    const v = (x) => (x.mate !== undefined ? Math.sign(x.mate || -1) * 1000 : x.cp), loss = v(base) + v(r);
    const good = loss < 60 || mv.san === d.bestSan;
    const tag = F.targetsOf(this.tree.chess(d.node), T.get(d.node).to).length ? 'forks' : 'loose pieces';
    good ? this.progress?.finish(`review:${tag}`, { solved: true, clean: !this.hints, tag }) : this.progress?.miss(`review:${tag}`, tag);
    this.say(t, [good ? `${mv.san} works. ${evalWords(r, c.turn())}.` : `${mv.san} still gives something away. ${evalWords(r, c.turn())}.`, good ? 'Before each move, check what the other side attacks. That is the habit to practise.' : 'Go back and look at their strongest reply first.'], good ? ['Go back', 'Next lesson'] : ['Go back', 'Hint']);
  }
}

/** Accepts a model reply only if its line is legal and every move it names exists somewhere in that line. */
export function checkModel(a, c, engine = null) {
  if (!a || !Array.isArray(a.say) || !a.say.length || a.say.some((s) => typeof s !== 'string')) return null;
  const preview = Array.isArray(a.preview) ? a.preview.slice(0, 6) : [];
  const p = new c.constructor(c.fen()), legal = new Set(p.moves().map(strip)), done = [];
  for (const s of preview) { try { done.push(p.move(s).san); } catch { return null; } p.moves().forEach((m) => legal.add(strip(m))); }
  done.forEach((s) => legal.add(strip(s)));
  const played = new Set(c.history().map(strip));
  const text = a.say.join(' ');
  for (const m of text.match(/\b(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?)\b/g) || []) if (!legal.has(strip(m)) && !played.has(strip(m))) return null;
  // every position the reply can be talking about
  const seen = [c], walk = new c.constructor(c.fen());
  for (const s of done) { walk.move(s); seen.push(new c.constructor(walk.fen())); }
  const kind = (w) => Object.keys(NAMES).find((k) => NAMES[k] === w.toLowerCase());
  // "the knight on e5" must be there
  for (const [, w, sq] of text.matchAll(/\b(pawn|knight|bishop|rook|queen|king) (?:on|at) ([a-h][1-8])\b/gi)) if (!seen.some((p2) => p2.get(sq)?.type === kind(w))) return null;
  // "knight to e5", "bishop takes f7" must be possible, or already played
  for (const [, w, sq] of text.matchAll(/\b(pawn|knight|bishop|rook|queen|king) (?:to|takes|captures|x) ([a-h][1-8])\b/gi)) if (!seen.some((p2) => p2.moves({ verbose: true }).some((m) => m.to === sq && m.piece === kind(w))) && !c.history({ verbose: true }).some((m) => m.to === sq && m.piece === kind(w))) return null;
  if (/\bcastle (now|here|immediately|right away|next)\b/i.test(text) && !seen.some((p2) => p2.moves().some((m) => m.startsWith('O-O')))) return null;
  // evaluations and mates only when the engine says the same
  const mates = seen.some((p2) => p2.isCheckmate() || p2.moves().some((m) => m.endsWith('#')));
  if (/\b(mate in \w+|forced mate|forces? (check)?mate)\b/i.test(text) && engine?.mate === undefined) return null;
  if (/\b(is|it's|that's|gives|delivers) (check)?mate\b/i.test(text) && !/\bnot\b/i.test(text) && !mates) return null;
  if (/[+\-−]\d+(\.\d+)?\b/.test(text)) return null;
  const claim = text.match(/\b(white|black)\b[^.]*\b(winning|won|lost|losing|crushing|decisive)\b/i);
  if (claim) {
    if (!engine) return null;
    const good = /losing|lost/i.test(claim[2]) ? other(claim[1][0].toLowerCase()) : claim[1][0].toLowerCase(), v = engine.mate !== undefined ? Math.sign(engine.mate || -1) * 9999 : engine.cp;
    if (v * (c.turn() === good ? 1 : -1) < 150) return null;
  }
  // "hanging" or "undefended" must match the board
  for (const [, w, sq] of text.matchAll(/\b(pawn|knight|bishop|rook|queen) on ([a-h][1-8]) (?:is |was )?(?:hanging|undefended|unprotected|loose|free)\b/gi)) if (!seen.some((p2) => p2.get(sq)?.type === kind(w) && !p2.attackers(sq, p2.get(sq).color).length)) return null;
  const squares = (Array.isArray(a.squares) ? a.squares : []).filter((s) => /^[a-h][1-8]$/.test(s)).slice(0, 4);
  return { say: a.say.slice(0, 4).map((s) => s.slice(0, 300)), preview: done, squares };
}
const strip = (s) => s.replace(/[+#]/g, '');
