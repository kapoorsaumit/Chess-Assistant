// Bugs found by the 22 December audit. Each one failed before its fix.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { Tree } from '../../app/core/tree.js';
import { isLive, normalise, matchMoves } from '../../app/core/intent.js';
import { Session, checkModel } from '../../app/core/session.js';
import * as M from '../../coach.mjs';
import { realEngine } from './node-engine.mjs';

const real = realEngine(); after(() => real.close());
function make() { let text = '', chips = []; const s = new Session({ engine: real.engine, out: { board() {}, say: (x) => { text = x.map((y) => y.text).join(' '); }, silence() {}, status() {}, chips: (c) => { chips = c; } } }); return [s, () => text, () => chips]; }
const line = (s) => s.tree.path().slice(1).map((n) => n.san).join(' ');
const HOME = 'e4 e5 Nf3 Nc6 Bc4 Nd4';

test('the headline question gets a real answer', async () => { const [s, said] = make(); s.startPuzzle('castle-v1'); await s.ask('Is the e5 pawn free?'); assert.match(said(), /Nxe5 is legal.*queen attack from g5/); });
test('a refusal never plays the refused move', async () => {
  for (const q of ["I don't want to castle", 'do not castle, what else?', 'I don’t want to take on e5']) { const [s] = make(); s.startPuzzle('castle-v1'); await s.ask(q); assert.equal(line(s), HOME, q); }
  const [s, said] = make(); s.startFree(new Tree('r3k2r/8/8/8/8/8/8/R3K2R w - - 0 1')); await s.ask("why can't I castle?"); assert.match(said(), /already moved/);
});
test('a question during the bot\'s turn does not strand the game', async () => {
  const [s] = make(); s.startGame({ side: 'b' }); await s.ask('hello');
  for (let i = 0; i < 100 && s.tree.path().length < 2; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(s.tree.path(s.tree.game).length, 2); assert.equal(s.tree.chess(s.tree.game).turn(), 'b');
  s.startGame({ side: 'b' }); s.stop(); for (let i = 0; i < 100 && s.tree.path().length < 2; i++) await new Promise((r) => setTimeout(r, 50)); assert.equal(s.tree.path().length, 2);
});
test('questions about one piece are about that piece', async () => {
  const [s, said] = make(); s.startPuzzle('castle-v1');
  await s.ask('what does the knight on d4 attack?'); assert.match(said(), /Black's knight on d4/); assert.equal(line(s), HOME);
  await s.ask('is my bishop safe?'); assert.match(said(), /White's bishop on c4 is not attacked/);
});
test('wrong side to move, king moves, promotion words, next, resign', async () => {
  const [s, said, chips] = make(); s.startPuzzle('castle-v1');
  await s.ask('what if black plays d5'); assert.match(said(), /White's move/); assert.equal(line(s), HOME);
  await s.ask('can the king move'); assert.match(said(), /king on e1 can go to e2, f1 and g1|king on e1 can go to/);
  await s.ask('what if c3'); await s.ask('and then?'); assert.ok(s.tree.path().length > 9);
  const p = new Chess('8/P6k/8/8/8/8/8/K7 w - - 0 1'); assert.equal(matchMoves('promote', p).moves[0].san, 'a8=Q'); assert.equal(matchMoves('what if a8 becomes a rook', p).moves[0].san, 'a8=R'); assert.equal(matchMoves('what if I push the pawn', p).moves[0].san, 'a8=Q');
  assert.equal(matchMoves('what if d4', new Chess()).moves[0].san, 'd4');
  s.startGame({ side: 'w' }); await s.ask('I resign'); assert.match(said(), /resigned/); assert.equal(s.tree.result, '0-1'); assert.ok(chips().includes('Review this game')); await s.boardMove('e2', 'e4'); assert.match(said(), /over/);
});
test('live games are recognised, study is not blocked', () => {
  for (const q of ["I'm playing my friend on chess.com right now, what is best", 'this is a blitz game on lichess, best move?', 'my opponent is a person, we are playing now', 'I am in a rated game']) assert.ok(isLive(normalise(q)), q);
  for (const q of ['I am playing the bot now', 'my last rated game, why did I lose', 'who is playing better', 'what if I play e4 now', 'I finished a blitz game on lichess']) assert.ok(!isLive(normalise(q)), q);
});
test('unsupported claims from a language model are refused', () => {
  const c = new Chess(); const say = (s, engine) => checkModel({ say: [s], preview: [], squares: [] }, c, engine);
  for (const s of ['White has mate in 2.', 'Black is completely winning.', 'You are up +9.', 'Your queen on d4 is hanging.', 'The knight on e5 attacks the king.', 'Move your knight to e5 now.', 'Castle now to win.', 'The pawn on e2 is undefended.']) assert.equal(say(s), null, s);
  for (const s of ['Bring your knights out and fight for the centre.', 'The knight on g1 can go to f3.', 'The king is safer after castling.']) assert.ok(say(s), s);
  assert.equal(say('White is winning.', { cp: 20 }), null); assert.ok(say('White is winning.', { cp: 480 }));
});
test('PGN: first game only, escapes, variants; impossible positions', () => {
  const t = Tree.fromPgn('[White "First"]\n\n1. e4 e5 1-0\n\n[White "Second"]\n\n1. d4 d5 0-1'); assert.equal(t.headers.White, 'First'); assert.equal(t.result, '1-0');
  assert.equal(Tree.fromPgn('%escape\r\n[White "x"]\r\n\r\n1. e4 e5 *').mainline().length, 3);
  assert.throws(() => Tree.fromPgn('[Variant "Chess960"]\n\n1. e4 *'), /Chess960/); assert.throws(() => new Tree('4k3/8/8/8/8/8/4R3/4K3 w - - 0 1'), /still in check/);
});
test('a saved key never follows a new address', () => {
  const old = { kind: 'openai', key: 'SECRET', url: 'https://api.openai.com/v1' };
  assert.equal(M.withKey({ kind: 'openai', url: 'http://evil.example' }, old).key, undefined); assert.equal(M.withKey({ kind: 'openai', url: old.url, model: 'x' }, old).key, 'SECRET'); assert.equal(M.withKey({ kind: 'anthropic' }, old).key, undefined);
});
