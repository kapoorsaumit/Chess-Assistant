// Turns typed or spoken words into one validated intent. No chess is decided here:
// moves are always matched against the legal moves of the current position.
import { NAMES } from './facts.js';

const WORDS = { one: 1, two: 2, to: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, ate: 8 };
const LETTER = Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [v, k]));

export function normalise(text) {
  return ` ${text} `.toLowerCase()
    .replace(/[“”"’']/g, '')
    .replace(/\bnight\b/g, 'knight').replace(/\b(rock|brook)\b/g, 'rook').replace(/\bporn\b/g, 'pawn')
    .replace(/\b(captures?|capturing|grab|taking|takes|eat)\b/g, 'take')
    .replace(/\b([a-h]) ?-? ?(one|two|three|four|five|six|seven|eight|ate)\b/g, (_, f, n) => f + WORDS[n])
    .replace(/\b([b-h]) ([1-8])\b/g, '$1$2')
    .replace(/\bdo not\b/g, 'dont').replace(/\s+/g, ' ');
}

const has = (t, re) => re.test(t);

/** Moves in this position that fit the words. */
export function matchMoves(raw, chess, context = {}) {
  const legal = chess.moves({ verbose: true });
  const tidy = (s) => s.replace(/[+#!?]/g, '');
  for (const w of raw.split(/[\s,?.!]+/)) {
    const san = w.replace(/0/g, 'O').replace(/[!?]/g, '');
    const hit = legal.filter((m) => tidy(m.san) === tidy(san) || m.from + m.to + (m.promotion || '') === w.toLowerCase());
    if (hit.length && (san.length > 2 || !/\b(on|at|to|from|takes?|capture|the|k?night|bishop|rook|queen|king)\s+[a-h][1-8]\b/i.test(raw))) return { moves: hit.slice(0, 1), named: true };
  }
  const t = normalise(raw);
  if (/castl/.test(t)) {
    const side = /queen ?side|long|left/.test(t) ? 'q' : /king ?side|short|right/.test(t) ? 'k' : null;
    const all = legal.filter((m) => /[kq]/.test(m.flags) && (!side || m.flags.includes(side)));
    const k = all.filter((m) => m.flags.includes('k'));
    return { castle: side || 'k', moves: side || !k.length ? all : k, named: true };
  }
  const free = /\b(free|hanging|for free|up for grabs)\b/.test(t) && /\b[a-h][1-8]\b/.test(t);
  const take = free || /\btake\b/.test(t);
  const squares = [...t.matchAll(/\b([a-h][1-8])\b/g)].map((m) => m[1]);
  const kinds = [...t.matchAll(/\b(pawn|knight|bishop|rook|queen|king)\b/g)].map((m) => ({ k: LETTER[m[1]], i: m.index }));
  const promo = t.match(/\b(?:promot\w*|becomes?|underpromot\w*)\D*?\b(knight|bishop|rook|queen)\b/);
  let to = squares[squares.length - 1], from = squares.length > 1 ? squares[0] : null;
  const using = t.match(/\bwith (?:the|my|a) (pawn|knight|bishop|rook|queen|king)\b/);
  const verb = t.search(/\b(take|to|on|goes|move)\b/);
  const others = promo ? kinds.filter((x) => t.slice(x.i).split(' ')[0] !== promo[1]) : kinds;
  const push = /\b(push|advance)\b/.test(t) || !!promo || /\bpromote\b/.test(t);
  let mover = free ? null : using ? LETTER[using[1]] : others.find((x) => verb < 0 || x.i < verb)?.k || (push ? 'p' : null);
  const victim = take && !free && !using ? others.find((x) => x.i > t.indexOf('take'))?.k : null;
  if (!to && take && !using && /\b(it|that|this|the pawn|the knight|the bishop|the rook|the queen)\b/.test(t) && context.square) to = context.square;
  if (!to && !take && !push && !(mover && /\bmove\b/.test(t))) return { moves: [], named: false };
  // a bare square means a pawn move when there is one: "what if d4"
  if (to && !take && !mover && !from && legal.some((m) => m.piece === 'p' && m.to === to)) mover = 'p';
  let out = legal.filter((m) => (!to || m.to === to) && (!from || from === to || m.from === from)
    && (!mover || m.piece === mover) && (!victim || m.captured === victim) && (!take || m.captured));
  if (/\bpromote\b/.test(t) && !promo) out = out.filter((m) => m.promotion);
  if (promo) out = out.filter((m) => m.promotion === LETTER[promo[1]]);
  else if (out.length && out.every((m) => m.promotion) && new Set(out.map((m) => m.from + m.to)).size === 1) out = out.filter((m) => m.promotion === 'q');
  return { moves: out, to, mover, take, push, named: !!(to || take || push) };
}

const NUM = { a: 1, one: 1, two: 2, twice: 2, three: 3, four: 4, five: 5 };

export function parse(raw, chess, context = {}) {
  const t = normalise(raw);
  const back = has(t, /\b(go back|back up|rewind|undo|take (that|it) back|step back|instead|back to|return|start over|reset)\b/);
  const steps = t.match(/\b(\d|one|two|three|four|five) moves?\b/)?.[1] ?? (/\btwice\b/.test(t) ? 'twice' : null);
  if (has(t, /^\s*(stop|quiet|shush|be quiet|silence|pause|hush|shut up)\b/)) return { type: 'stop' };
  if (isLive(t)) return { type: 'fairplay' };
  if (has(t, /^\s*(thanks?|thank you|cheers|great|nice|cool|got it|hello|hi|hey)\b[ !.]*$/)) return { type: 'chat', hello: /\b(hello|hi|hey)\b/.test(t) };
  if (has(t, /\b(i )?resign\b/)) return { type: 'resign' };
  if (has(t, /\b(offer|agree|claim|want)\b.*\bdraw\b/)) return { type: 'draw' };
  if (has(t, /\b(flip|turn) the board\b|\bflip\b/)) return { type: 'flip' };
  if (steps && back) return { type: 'back', steps: NUM[steps] ?? +steps };
  // "I dont want to castle" must never castle
  const refusal = /\b(dont|not|without|rather not|never)\b/.test(t) && !/\b(why|can|could|cant|cannot|allowed)\b/.test(t);
  if (refusal) return { type: 'move', avoid: true, asking: false, back: false, command: false, raw, norm: t, otherwise: 'best' };
  const turnWord = t.match(/\b(?:if|can|could|does|should) (white|black)\b/)?.[1];
  if (turnWord && turnWord[0] !== chess.turn() && !/\b(winning|better|castled|attack|threat)/.test(t)) return { type: 'wrongturn', color: turnWord };
  const about = aboutPiece(t, chess, context);
  if (about) return { type: 'about', ...about };
  const what = has(t, /\b(what is|whats|what does|explain|define|tell me about)\b.*\b(fork|double attack|pin|skewer|discovered|stalemate|checkmate|en passant|castling|promotion|development|opposition|loose)\b/);
  if (what && !has(t, /\bif\b/)) return { type: 'define', term: t.match(/\b(fork|double attack|pin|skewer|discovered|stalemate|checkmate|en passant|castling|promotion|development|opposition|loose)\b/)[1] };
  if (has(t, /\bhow (does|do|can)\b.*\b(pawn|knight|bishop|rook|queen|king)s?\b.*\bmoves?\b/)) return { type: 'define', term: t.match(/\b(pawn|knight|bishop|rook|queen|king)/)[1] };
  const asking = has(t, /\b(can|could|may|should|is it (ok|safe|legal)|is the|would)\b/) && !has(t, /\bwhat if\b/);
  return { type: 'move', asking, back, command: has(t, /^\s*(play|commit|i play|make the move)\b/), raw, norm: t, ...simple(t) };
}

/** Is the learner in a live game against a person? Bots, puzzles and finished games are fine. */
export function isLive(t) {
  if (/\b(bot|computer|engine|finished|over|yesterday|last|earlier|already|lost|won|was playing|puzzle)\b/.test(t)) return false;
  return /\b(tournament|rated game|live game|real opponent)\b/.test(t)
    || /\b(blitz|bullet|rapid|ranked|online) (game|match)\b/.test(t)
    || (/\b(playing|in a game|in a match|up against)\b/.test(t) && /\b(right now|now|friend|someone|somebody|opponent|person|human|lichess|chess ?\.? ?com|online)\b/.test(t));
}

/** "Is my bishop safe?", "What does the knight on d4 attack?", "that knight": finds the piece meant. */
function aboutPiece(t, chess, context) {
  const kind = t.match(/\b(pawn|knight|bishop|rook|queen|king)\b/)?.[1], sq = t.match(/\b([a-h][1-8])\b/)?.[1];
  const asks = /\b(safe|defended|protected|in danger|what does .* (attack|do|defend|protect|see)|attacked|what about (that|this|the|my))\b/.test(t) || /^\s*(that|this) \w+\s*\??\s*$/.test(t);
  if (!asks || (!kind && !sq) || /\b(take|castl|if)\b/.test(t)) return null;
  const want = kind && LETTER[kind], all = chess.board().flat().filter(Boolean);
  if (sq) { const p = chess.get(sq); return p && (!want || p.type === want) ? { square: sq } : { empty: sq, kind }; }
  const side = /\b(your|their|his|her|enemy|opponents?)\b/.test(t) ? 'other' : /\bmy\b/.test(t) ? 'mine' : null;
  let fit = all.filter((p) => p.type === want);
  if (side) fit = fit.filter((p) => (p.color === (context.side || chess.turn())) === (side === 'mine'));
  const near = fit.find((p) => p.square === context.square);
  return near && !side ? { square: near.square } : fit.length ? { squares: fit.map((p) => p.square) } : null;
}

/** Requests without a move in them, used when no move matched. */
function simple(t) {
  const is = (re) => re.test(t);
  if (is(/\b(and then|then what|what next|what happens next|continue|keep going)\b/)) return { otherwise: 'next' };
  if (is(/\b(best|strongest|what should (i|black|white)|engine|plan|idea|what else|other move|alternatives?)\b/)) return { otherwise: 'best' };
  if (is(/\b(hint|help|clue|stuck)\b/)) return { otherwise: 'hint' };
  if (is(/\b(show me|show it|demonstrate|yes|yeah|ok|okay|sure|go on|answer|tell me)\b/)) return { otherwise: 'show' };
  if (is(/\b(wrong|not right|disagree|are you sure|mistake)\b/)) return { otherwise: 'recheck' };
  if (is(/\b(why|explain|what happened|what changed|how come|reason)\b/)) return { otherwise: 'why' };
  if (is(/\b(threat\w*|attack\w*|danger|safe|defend\w*|hanging|loose|protect\w*)\b/)) return { otherwise: 'threats' };
  if (is(/\b(winning|evaluat\w*|score|better|who is ahead|losing)\b/)) return { otherwise: 'eval' };
  if (is(/\b(back|undo|rewind|instead|return|reset|start over)\b/)) return { otherwise: 'back' };
  if (is(/\b(repeat|again|say that)\b/)) return { otherwise: 'repeat' };
  return { otherwise: 'unknown' };
}
