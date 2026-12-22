// The single source of truth for the game: a variation tree with a committed
// "game" line and any number of preview branches beside it.
import { Chess, DEFAULT_POSITION } from 'chess.js';

export const START = DEFAULT_POSITION;

/** Checks what the rules library does not: the side that just moved cannot be in check. */
function validate(fen) {
  const c = new Chess(fen), king = c.findPiece({ type: 'k', color: c.turn() === 'w' ? 'b' : 'w' })[0];
  if (king && c.isAttacked(king, c.turn())) throw new Error('the side that just moved is still in check, so check whose turn it is');
}

export class Tree {
  constructor(fen = START, headers = {}) {
    validate(fen); // throws on an impossible position
    this.nodes = new Map();
    this.headers = headers;
    this.nextId = 0;
    this.revision = 0;
    this.root = this.#node({ parent: null, fen });
    this.game = this.root.id; // tip of the committed game
    this.current = this.root.id; // what the board shows
    this.result = '*';
  }

  #node(data) {
    const n = { id: `n${this.nextId++}`, children: [], comment: '', nags: [], ...data };
    this.nodes.set(n.id, n);
    return n;
  }

  get(id = this.current) { return this.nodes.get(id); }

  path(id = this.current) {
    const out = [];
    for (let n = this.get(id); n; n = this.nodes.get(n.parent)) out.unshift(n);
    return out;
  }

  /** Replays from the root, so repetition history is always kept. */
  chess(id = this.current) {
    const c = new Chess(this.root.fen);
    for (const n of this.path(id).slice(1)) c.move(n.san);
    return c;
  }

  #add(parentId, move) {
    const c = this.chess(parentId);
    let m;
    try { m = c.move(move); } catch { return null; }
    const parent = this.get(parentId);
    const uci = m.from + m.to + (m.promotion || '');
    const known = parent.children.map((id) => this.get(id)).find((n) => n.uci === uci);
    if (known) return known;
    const n = this.#node({ parent: parentId, san: m.san, uci, from: m.from, to: m.to, color: m.color, piece: m.piece, captured: m.captured, flags: m.flags, promotion: m.promotion, fen: c.fen() });
    parent.children.push(n.id);
    return n;
  }

  /** Adds without moving the board. Used by import. */
  graft(parentId, move) { return this.#add(parentId, move); }

  /** Shows a move on a side branch. The committed game is untouched. */
  preview(move) {
    const n = this.#add(this.current, move);
    if (n) this.goto(n.id);
    return n;
  }

  /** Plays a move in the game itself. Only valid from the game position. */
  commit(move) {
    if (this.current !== this.game) return null;
    const n = this.#add(this.game, move);
    if (!n) return null;
    const siblings = this.get(n.parent).children;
    siblings.splice(siblings.indexOf(n.id), 1);
    siblings.unshift(n.id);
    this.game = n.id;
    this.goto(n.id);
    return n;
  }

  goto(id) {
    if (!this.nodes.has(id)) return false;
    this.current = id;
    for (const n of this.path(id)) if (n.parent) this.get(n.parent).last = n.id;
    this.revision++;
    return true;
  }

  back(steps = 1) {
    let n = this.get();
    while (steps-- > 0 && n.parent) n = this.get(n.parent);
    return n.id !== this.current && this.goto(n.id);
  }

  forward() {
    const n = this.get();
    const next = n.last ?? n.children[0];
    return next ? this.goto(next) : false;
  }

  /** Takes back committed moves; they stay in the tree as a branch. */
  undo(steps = 1) {
    let n = this.get(this.game);
    while (steps-- > 0 && n.parent) n = this.get(n.parent);
    this.game = n.id;
    return this.goto(n.id);
  }

  redo() {
    const n = this.get(this.game);
    const next = n.last ?? n.children[0];
    if (!next) return false;
    this.game = next;
    return this.goto(next);
  }

  toGame() { return this.goto(this.game); }
  onGame() { return this.current === this.game; }

  mainline() {
    const out = [];
    for (let n = this.root; n; n = this.nodes.get(n.children[0])) out.push(n);
    return out;
  }

  // ---------- PGN ----------
  pgn() {
    const h = { Event: '?', Site: '?', Date: '????.??.??', Round: '?', White: '?', Black: '?', ...this.headers, Result: this.result };
    if (this.root.fen !== START) Object.assign(h, { SetUp: '1', FEN: this.root.fen });
    const head = Object.entries(h).map(([k, v]) => `[${k} "${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`).join('\n');
    const note = (n) => n.nags.map((g) => ` $${g}`).join('') + (n.comment ? ` {${n.comment.replace(/[{}]/g, '')}}` : '');
    const num = (n, force) => {
      const [, turn, , , , full] = this.get(n.parent).fen.split(' ');
      return turn === 'w' ? `${full}. ` : force ? `${full}... ` : '';
    };
    const walk = (node, force) => {
      if (!node.children.length) return '';
      const [first, ...rest] = node.children.map((id) => this.get(id));
      let s = num(first, force) + first.san + note(first);
      for (const v of rest) s += ` (${(num(v, true) + v.san + note(v) + ' ' + walk(v, !!note(v))).trim()})`;
      const more = walk(first, rest.length > 0 || !!note(first));
      return more ? `${s} ${more}` : s;
    };
    const lead = this.root.comment ? `{${this.root.comment}} ` : '';
    return `${head}\n\n${lead}${walk(this.root, true)} ${this.result}`.replace(/ +/g, ' ') + '\n';
  }

  static fromPgn(text) {
    const headers = {};
    // one game only: stop where a second set of headers begins
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => !l.startsWith('%'));
    let started = false, depth = 0, end = lines.length;
    for (const [i, l] of lines.entries()) {
      if (!depth && /^\s*\[\w+\s+"/.test(l)) { if (started) { end = i; break; } continue; }
      if (l.trim()) started = true;
      for (const ch of l) { if (ch === '{') depth = 1; else if (ch === '}') depth = 0; }
    }
    let body = lines.slice(0, end).join('\n').replace(/^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm, (_, k, v) => { headers[k] = v.replace(/\\(.)/g, '$1'); return ''; });
    const { FEN, SetUp, Result, ...rest } = headers;
    if (rest.Variant && !/^(standard|from position)$/i.test(rest.Variant)) throw new Error(`This is a ${rest.Variant} game. Only standard chess is supported.`);
    const tree = new Tree(FEN || START, rest);
    const re = /\{([^}]*)\}|;([^\n]*)|\$(\d+)|([()])|(1-0|0-1|1\/2-1\/2|\*)|(\d+\.(?:\.\.)?|\.\.\.)|([^\s(){};$]+)/g;
    let at = tree.root;
    const stack = [];
    let m, moves = 0;
    if ((body.match(/\{/g) || []).length !== (body.match(/\}/g) || []).length) throw new Error('A comment in this PGN is never closed.');
    while ((m = re.exec(body))) {
      if (m[1] !== undefined || m[2] !== undefined) at.comment = [at.comment, (m[1] ?? m[2]).trim().replace(/\s+/g, ' ')].filter(Boolean).join(' ');
      else if (m[3]) at.nags.push(+m[3]);
      else if (m[4] === '(') {
        if (!at.parent) throw new Error('This PGN has a variation before its first move.');
        stack.push(at); at = tree.get(at.parent);
      } else if (m[4] === ')') {
        if (!stack.length) throw new Error('This PGN has a closing bracket with no variation.');
        at = stack.pop();
      } else if (m[5]) { if (!stack.length) { tree.result = m[5]; break; } }
      else if (m[7]) {
        const san = m[7].replace(/^\d+\.+/, '').replace(/[!?]+$/, '').replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O');
        if (!san || san === 'e.p.') continue;
        const next = tree.graft(at.id, san);
        if (!next) {
          const f = at.fen.split(' ');
          throw new Error(`Move ${f[5]}${f[1] === 'w' ? '.' : '...'} ${m[7]} is not legal in that position.`);
        }
        at = next; moves++;
      }
    }
    if (stack.length) throw new Error('A variation in this PGN is never closed.');
    if (!moves && !FEN) throw new Error('I could not find any moves in that text.');
    const line = tree.mainline();
    tree.game = tree.current = line[line.length - 1].id;
    if (Result && tree.result === '*') tree.result = Result;
    return tree;
  }

  toJSON() {
    return { v: 1, pgn: this.pgn(), game: this.path(this.game).slice(1).map((n) => n.san) };
  }

  static fromJSON(d) {
    const t = d.game.length || /\[FEN/.test(d.pgn) ? Tree.fromPgn(d.pgn) : new Tree();
    let at = t.root;
    for (const san of d.game) at = t.graft(at.id, san);
    t.game = t.current = at.id;
    return t;
  }
}
