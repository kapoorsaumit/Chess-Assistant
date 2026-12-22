// Turns typed or spoken words into one validated intent. No chess is decided here:
// moves are always matched against the legal moves of the current position.
import { NAMES } from './facts.js';

const WORDS = { one: 1, two: 2, to: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, ate: 8 };
const LETTER = Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [v, k]));

export function normalise(text) {
  return ` ${text} `.toLowerCase()
    .replace(/[“”"’]/g, (c) => (c === '’' ? "'" : ''))
    .replace(/\bnight\b/g, 'knight').replace(/\b(rock|brook)\b/g, 'rook').replace(/\bporn\b/g, 'pawn')
    .replace(/\b(captures?|capturing|grab|taking|takes|eat)\b/g, 'take')
    .replace(/\b([a-h]) ?-? ?(one|two|three|four|five|six|seven|eight|ate)\b/g, (_, f, n) => f + WORDS[n])
    .replace(/\b([b-h]) ([1-8])\b/g, '$1$2')
    .replace(/\s+/g, ' ');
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
  const take = /\btake\b/.test(t);
  const squares = [...t.matchAll(/\b([a-h][1-8])\b/g)].map((m) => m[1]);
  const kinds = [...t.matchAll(/\b(pawn|knight|bishop|rook|queen|king)\b/g)].map((m) => ({ k: LETTER[m[1]], i: m.index }));
  const promo = t.match(/\b(?:promot\w*|becomes?|underpromot\w*)\D*?\b(knight|bishop|rook|queen)\b/);
  let to = squares[squares.length - 1], from = squares.length > 1 ? squares[0] : null;
  const verb = t.search(/\b(take|to|on|goes|move)\b/);
  const mover = kinds.find((x) => verb < 0 || x.i < verb)?.k;
  const victim = take ? kinds.find((x) => x.i > t.indexOf('take'))?.k : null;
  if (!to && take && /\b(it|that|this|the pawn|the knight|the bishop|the rook|the queen)\b/.test(t) && context.square) to = context.square;
  if (!to && !take && !(mover && /\bmove\b/.test(t))) return { moves: [], named: false };
  let out = legal.filter((m) => (!to || m.to === to) && (!from || from === to || m.from === from)
    && (!mover || m.piece === mover) && (!victim || m.captured === victim) && (!take || m.captured));
  if (promo) out = out.filter((m) => m.promotion === LETTER[promo[1]]);
  else if (out.length && out.every((m) => m.promotion) && new Set(out.map((m) => m.from + m.to)).size === 1) out = out.filter((m) => m.promotion === 'q');
  return { moves: out, to, mover, take, named: !!(to || take) };
}

const NUM = { a: 1, one: 1, two: 2, twice: 2, three: 3, four: 4, five: 5 };

export function parse(raw, chess, context = {}) {
  const t = normalise(raw);
  const back = has(t, /\b(go back|back up|rewind|undo|take (that|it) back|step back|instead|back to|return|start over|reset)\b/);
  const steps = t.match(/\b(\d|one|two|three|four|five) moves?\b/)?.[1] ?? (/\btwice\b/.test(t) ? 'twice' : null);
  if (has(t, /^\s*(stop|quiet|shush|be quiet|silence|pause|hush|shut up)\b/)) return { type: 'stop' };
  if (has(t, /\b(tournament|rated game|live game|real opponent|playing (someone|a person) (right )?now)\b/)) return { type: 'fairplay' };
  if (has(t, /\b(flip|turn) the board\b|\bflip\b/)) return { type: 'flip' };
  if (steps && back) return { type: 'back', steps: NUM[steps] ?? +steps };
  const what = has(t, /\b(what is|what's|what does|explain|define|tell me about)\b.*\b(fork|double attack|pin|skewer|discovered|stalemate|checkmate|en passant|castling|promotion|development|opposition|loose)\b/);
  if (what && !has(t, /\bif\b/)) return { type: 'define', term: t.match(/\b(fork|double attack|pin|skewer|discovered|stalemate|checkmate|en passant|castling|promotion|development|opposition|loose)\b/)[1] };
  if (has(t, /\bhow (does|do|can)\b.*\b(pawn|knight|bishop|rook|queen|king)s?\b.*\bmoves?\b/)) return { type: 'define', term: t.match(/\b(pawn|knight|bishop|rook|queen|king)/)[1] };
  const asking = has(t, /\b(can|could|may|should|is it (ok|safe|legal)|is the|would)\b/) && !has(t, /\bwhat if\b/);
  return { type: 'move', asking, back, command: has(t, /^\s*(play|commit|i play|make the move)\b/), raw, norm: t, ...simple(t) };
}

/** Requests without a move in them, used when no move matched. */
function simple(t) {
  const is = (re) => re.test(t);
  if (is(/\b(best|strongest|what should (i|black|white)|engine)\b/)) return { otherwise: 'best' };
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
