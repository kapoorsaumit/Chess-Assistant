// Everything the coach says about a position is computed here, from the position.
export const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const other = (c) => (c === 'w' ? 'b' : 'w');
export const colorName = (c) => (c === 'w' ? 'White' : 'Black');
export const SQUARES = Array.from({ length: 64 }, (_, i) => 'abcdefgh'[i % 8] + (8 - (i >> 3)));

export function pieces(chess) {
  return chess.board().flat().filter(Boolean);
}

/** Enemy pieces that the piece on `sq` attacks and could win: undefended, or worth more. */
export function targetsOf(chess, sq) {
  const p = chess.get(sq);
  if (!p) return [];
  return pieces(chess)
    .filter((t) => t.color !== p.color && chess.attackers(t.square, p.color).includes(sq))
    .map((t) => ({ ...t, defenders: chess.attackers(t.square, t.color) }))
    .filter((t) => t.type === 'k' || !t.defenders.length || VALUE[t.type] > VALUE[p.type]);
}

/** Pieces of `color` that are attacked and either undefended or attacked by something cheaper. */
export function inDanger(chess, color) {
  return pieces(chess)
    .filter((p) => p.color === color && p.type !== 'k')
    .map((p) => ({ ...p, attackers: chess.attackers(p.square, other(color)), defenders: chess.attackers(p.square, color) }))
    .filter((p) => p.attackers.length && (!p.defenders.length || p.attackers.some((a) => VALUE[chess.get(a).type] < VALUE[p.type])));
}

export function material(chess) {
  return pieces(chess).reduce((s, p) => s + (p.type === 'k' ? 0 : VALUE[p.type] * (p.color === 'w' ? 1 : -1)), 0);
}

export const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

/** Every spoken move also exists as words: Nxe5 becomes "knight takes e5". */
export function speakable(text) {
  return text.replace(/\bO-O-O\b[+#]?/g, 'castles queenside').replace(/\bO-O\b[+#]?/g, 'castles kingside')
    .replace(/\b([KQRBN])?([a-h]?[1-8]?)(x?)([a-h][1-8])(?:=([QRBN]))?([+#]?)(?![\w])/g, (all, p, from, x, to, promo, chk) => {
      if (!p && !x && !promo && !chk && !from) return to;
      const who = p ? NAMES[p.toLowerCase()] : x ? (from ? `${from} pawn` : 'pawn') : '';
      const mid = p && from ? ` on ${from}` : '';
      return `${who}${mid} ${x ? 'takes' : who ? 'to' : ''} ${to}${promo ? `, promotes to ${NAMES[promo.toLowerCase()]}` : ''}${chk === '#' ? ', checkmate' : chk ? ', check' : ''}`.replace(/\s+/g, ' ').trim();
    });
}

/** What a player should know about a legal move, computed by comparing before and after. */
export function moveFacts(before, after, move) {
  const me = move.color, you = other(me);
  const safeBefore = new Set(inDanger(before, me).map((p) => p.square));
  const gained = pieces(after).filter((p) => p.color === me && p.type !== 'k' && before.get(p.square)
    && !before.attackers(p.square, me).length && after.attackers(p.square, me).length);
  return {
    castle: move.flags.includes('k') ? 'k' : move.flags.includes('q') ? 'q' : null,
    captured: move.captured, enPassant: move.flags.includes('e'), promotion: move.promotion,
    check: after.isCheck(), mate: after.isCheckmate(), stalemate: after.isStalemate(),
    targets: targetsOf(after, move.to),
    newlyDefended: gained,
    left: inDanger(after, me),
    rescued: [...safeBefore].filter((s) => after.get(s)?.color === me && !inDanger(after, me).some((p) => p.square === s)),
    material: (material(after) - material(before)) * (me === 'w' ? 1 : -1), you,
  };
}

export function ending(chess) {
  if (chess.isCheckmate()) return `Checkmate. ${colorName(other(chess.turn()))} wins.`;
  if (chess.isStalemate()) return `Stalemate. ${colorName(chess.turn())} has no legal move and is not in check, so it is a draw.`;
  if (chess.isInsufficientMaterial()) return 'Draw. Neither side has enough pieces left to checkmate.';
  if (chess.isThreefoldRepetition()) return 'This position has appeared three times, so either player can claim a draw.';
  if (chess.isDrawByFiftyMoves()) return 'Fifty moves each without a capture or pawn move, so a draw can be claimed.';
  return null;
}

/** Explains why a try is illegal, and which rule it breaks. */
export function whyIllegal(chess, from, to) {
  const p = chess.get(from);
  if (!p) return `There is no piece on ${from}.`;
  if (p.color !== chess.turn()) return `It is ${colorName(chess.turn())}'s turn, and that is a ${colorName(p.color)} piece.`;
  if (chess.get(to)?.color === p.color) return `Your own ${NAMES[chess.get(to).type]} is on ${to}.`;
  const df = Math.abs(from.charCodeAt(0) - to.charCodeAt(0)), dr = Math.abs(from[1] - to[1]);
  if (p.type === 'k' && df === 2 && dr === 0) return whyNoCastle(chess, to[0] === 'g' ? 'k' : 'q');
  const reach = p.type === 'p' ? df === 1 && dr === 1 ? !!chess.get(to) && chess.attackers(to, p.color).includes(from) : false : chess.attackers(to, p.color).includes(from);
  if (reach) return p.type === 'k' ? `The king cannot step onto ${to}, because it is attacked.`
    : chess.isCheck() ? 'Your king is in check, and that move does not stop it.' : `That would leave your king in check.`;
  const shape = { n: (df === 1 && dr === 2) || (df === 2 && dr === 1), b: df === dr, r: !df || !dr, q: df === dr || !df || !dr, k: df < 2 && dr < 2, p: df === 0 }[p.type];
  if (shape && 'brq'.includes(p.type)) return `Another piece is in the way. Only knights can jump.`;
  return { n: 'A knight moves in an L: two squares one way, then one to the side.', b: 'A bishop moves diagonally, any distance.', r: 'A rook moves in straight lines, any distance.', q: 'A queen moves in a straight line or diagonally.', k: 'A king moves one square at a time.', p: 'A pawn moves straight ahead one square, or two from its first row, and captures diagonally.' }[p.type];
}

export function whyNoCastle(chess, side = 'k') {
  const c = chess.turn(), r = c === 'w' ? 1 : 8, foe = other(c);
  const rights = chess.getCastlingRights(c);
  const word = side === 'k' ? 'kingside' : 'queenside';
  const home = chess.get(`e${r}`)?.type === 'k' && chess.get(`${side === 'k' ? 'h' : 'a'}${r}`)?.type === 'r';
  if (!rights[side] && home) return `This position no longer allows castling ${word}. The king or that rook must have already moved earlier in the game.`;
  if (!rights[side]) return `You cannot castle ${word}, because the king or that rook has already moved.`;
  if (chess.isCheck()) return 'You cannot castle while your king is in check.';
  const between = side === 'k' ? ['f', 'g'] : ['b', 'c', 'd'];
  const block = between.map((f) => f + r).find((s) => chess.get(s));
  if (block) return `The ${NAMES[chess.get(block).type]} on ${block} is in the way.`;
  const hit = (side === 'k' ? ['f', 'g'] : ['d', 'c']).map((f) => f + r).find((s) => chess.isAttacked(s, foe));
  if (hit) return `The king cannot cross or land on ${hit}, because it is attacked.`;
  return null;
}
