import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { Tree } from '../../app/core/tree.js';
import * as F from '../../app/core/facts.js';
import { matchMoves } from '../../app/core/intent.js';
import { Session, checkModel } from '../../app/core/session.js';
import { realEngine } from './node-engine.mjs';

const real = realEngine();
after(() => real.close());
function make(engine = real.engine, extra = {}) {
  const seen = { say: [], boards: [], chips: [] };
  const s = new Session({ engine, ...extra, out: { board: (b) => seen.boards.push(b), say: (x) => seen.say.push(x), silence: () => { seen.silences = (seen.silences || 0) + 1; }, status() {}, chips: (c) => { seen.chips = c; } } });
  seen.text = () => (seen.say.at(-1) || []).map((x) => x.text).join(' ');
  return [s, seen];
}
const sans = (s, id) => s.tree.path(id).slice(1).map((n) => n.san).join(' ');
const SETUP = 'e4 e5 Nf3 Nc6 Bc4 Nd4';

for (const [ask, castle] of [['Can I take the pawn on e5?', 'Wait, what if I castle instead?'], ['is it safe to capture on e five', 'hold on, go back. how about castling kingside']]) {
  test(`castle lesson: "${ask}" then "${castle}"`, async () => {
    const [s, seen] = make();
    s.startPuzzle('castle-v1');
    await s.ask(ask);
    assert.match(seen.text(), /Nxe5 is legal.*queen attack from g5/);
    assert.equal(sans(s), SETUP, 'asking does not move anything');
    await s.ask('show me');
    assert.equal(sans(s), SETUP + ' Nxe5 Qg5');
    assert.match(seen.text(), /knight on e5.*pawn on g2/);
    await s.ask(castle);
    assert.equal(sans(s), SETUP + ' O-O');
    assert.match(seen.text(), /king goes to g1 and the rook to f1.*pawn on g2 now has a defender/);
    assert.equal(sans(s, s.tree.game), SETUP, 'the game itself never changed');
    assert.equal(s.tree.get(s.home).children.length, 2, 'both branches are kept');
  });
}
test('playing Nxe5 on the board asks for both targets, and rejects a defended one', async () => {
  const [s, seen] = make();
  s.startPuzzle('castle-v1');
  await s.boardMove('f3', 'e5');
  assert.deepEqual(s.quiz.targets.map((x) => x.square).sort(), ['e5', 'g2']);
  s.tap('d2'); assert.match(seen.text(), /defended/);
  s.tap('g2'); s.tap('e5'); assert.match(seen.text(), /Exactly.*double attack/);
});
test('an unseen position uses the same code', async () => {
  const [s, seen] = make();
  s.startFree(new Tree('r3k2r/ppp2ppp/8/8/8/8/PPP2PPP/R3K2R w KQkq - 0 1'));
  await s.ask('what if I castle queenside?');
  assert.match(seen.text(), /king goes to c1 and the rook to d1/);
  await s.ask('go back'); await s.ask('what is attacked?');
  assert.match(seen.text(), /rook on h8|Nothing is attacked/);
});
test('special rules', () => {
  const no = new Chess('4k3/8/8/8/8/5r2/8/4K2R w K - 0 1');
  assert.ok(!no.moves().includes('O-O')); assert.match(F.whyNoCastle(no, 'k'), /f1, because it is attacked/);
  const ep = new Chess('8/8/8/K2pP2r/8/8/8/7k w - d6 0 2');
  assert.ok(!ep.moves().includes('exd6'), 'en passant would expose the king');
  assert.match(F.whyIllegal(ep, 'e5', 'd6'), /pawn|check/);
  const t = new Tree();
  for (const m of 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8'.split(' ')) t.commit(m);
  assert.match(F.ending(t.chess()), /three times/);
  assert.match(F.ending(Tree.fromPgn(t.pgn()).chess()), /three times/);
  assert.match(F.ending(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')), /Stalemate/);
  assert.match(F.ending(new Chess('R5k1/5ppp/8/8/8/8/8/K7 b - - 0 1')), /Checkmate/);
});
test('ambiguous and spoken moves', async () => {
  const c = new Chess('4k3/8/8/3p4/8/2N1N3/8/4K3 w - - 0 1');
  assert.equal(matchMoves('knight takes d five', c).moves.length, 2);
  const [s, seen] = make(); s.startFree(new Tree(c.fen())); await s.ask('what if my knight takes d5');
  assert.match(seen.text(), /Which one: the knight on (c3|e3) or/); assert.ok(s.tree.onGame());
  const p = new Chess('8/2P1k3/1q6/8/8/8/8/7K w - - 0 1');
  assert.equal(matchMoves('c8 promote to a knight', p).moves[0].san, 'c8=N+');
  assert.equal(matchMoves('push to c8', p).moves[0].san, 'c8=Q');
  assert.equal(matchMoves('night f3', new Chess()).moves[0].san, 'Nf3');
  assert.equal(F.speakable('Try Nxe5, then O-O and Qg5+.'), 'Try knight takes e5, then castles kingside and queen to g5, check.');
});
test('PGN round trip keeps variations, comments and annotations', () => {
  const src = '[White "A \\"B\\" C"]\n\n1. e4 {best by test} e5 (1... c5 2. Nf3 (2. c3 d5) 2... d6) 2. Nf3 $1 Nc6 3. Bb5 a6 1/2-1/2';
  const a = Tree.fromPgn(src), b = Tree.fromPgn(a.pgn());
  const shape = (t, id = t.root.id) => { const n = t.get(id); return [n.san, n.comment, n.nags, n.children.map((c) => shape(t, c))]; };
  assert.deepEqual(shape(b), shape(a)); assert.equal(b.headers.White, 'A "B" C'); assert.equal(b.result, '1/2-1/2'); assert.equal(a.nodes.size, 12);
  for (const bad of ['1. e4 e5 2. Ke3', 'hello', '1. e4 (1. d4', '1. e4 {oops', '1. e4 ) e5']) assert.throws(() => Tree.fromPgn(bad), Error, bad);
});
test('late results never reach the board', async () => {
  const waiting = [];
  const slow = { failed: false, search: (fen) => new Promise((ok) => waiting.push({ fen, ok })) }; // ignores cancellation on purpose
  const [s, seen] = make(slow);
  s.startPuzzle('castle-v1');
  const first = s.ask('what if I take on e5?');
  await s.ask('wait, what if I castle instead?');
  const said = seen.say.length, boards = seen.boards.length, before = sans(s);
  waiting[0].ok({ move: 'd8g5', depth: 12, cp: 40, pv: ['d8g5'] });
  await first;
  assert.equal(seen.say.length, said); assert.equal(seen.boards.length, boards); assert.equal(sans(s), before);
  assert.ok(s.log.some((e) => e.kind === 'dropped'));
  const seg = seen.say.at(-1)[0]; s.navigate('back'); assert.equal(s.mark(seg), false, 'a late highlight is refused');
});
test('200 random interruptions: no illegal commits and no stale actions', async () => {
  let x = 7; const rnd = (n) => (x = (x * 1103515245 + 12345) & 0x7fffffff) % n;
  const jobs = [];
  const jittery = { failed: false, search: (fen) => new Promise((ok) => setTimeout(() => { const m = new Chess(fen).moves({ verbose: true }); const k = m[rnd(m.length)]; ok({ move: k.from + k.to + (k.promotion || ''), depth: 5, cp: 0, pv: [k.from + k.to + (k.promotion || '')] }); }, rnd(6))) };
  const [s, seen] = make(jittery);
  s.startGame({ side: 'w' });
  const words = ['what if I castle', 'hint', 'best move', 'undo', 'go back two moves', 'why', 'show me', 'stop', 'can I take on e5', 'what is attacked', 'play e4', 'play knight f3'];
  let stale = 0;
  const say = s.out.say; s.out.say = (segs, id) => { if (id.turn !== s.turn || id.rev !== s.tree.revision) stale++; say(segs, id); };
  for (let i = 0; i < 200; i++) {
    const k = rnd(5);
    if (k === 0) jobs.push(s.ask(words[rnd(words.length)]));
    else if (k === 1) s.navigate(['back', 'forward', 'game', 'undo', 'redo'][rnd(5)]);
    else { const m = s.tree.chess().moves({ verbose: true }); if (m.length) { const q = m[rnd(m.length)]; jobs.push(s.boardMove(q.from, q.to, q.promotion)); } }
    if (rnd(3) === 0) await new Promise((r) => setTimeout(r, rnd(5)));
  }
  await Promise.all(jobs);
  assert.equal(stale, 0);
  s.tree.chess(s.tree.game); // replays the committed game; throws if any move is illegal
  for (const b of seen.boards) new Chess(b.fen);
});
test('works without an engine, and says so', async () => {
  const [s, seen] = make(null);
  s.startPuzzle('castle-v1'); await s.boardMove('f3', 'e5'); assert.match(seen.text(), /engine is unavailable/i);
  s.startGame({ side: 'w' }); await s.boardMove('e2', 'e4'); assert.equal(s.tree.path().length, 3);
  await s.ask('best move'); assert.match(seen.text(), /unavailable/);
});
test('fair play and refusals', async () => {
  const [s, seen] = make(); s.startFree();
  await s.ask('I am in a rated game, what should I play?'); assert.match(seen.text(), /stay quiet/); 
});
test('language model replies are checked, and corrected facts win', async () => {
  const c = new Chess();
  assert.ok(checkModel({ say: ['Nf3 develops.'], preview: ['Nf3', 'Nc6'], squares: ['f3', 'zz'] }, c));
  assert.equal(checkModel({ say: ['Qxf7 wins.'], preview: [] }, c), null);
  assert.equal(checkModel({ say: ['Look.'], preview: ['Ke3'] }, c), null);
  const [s, seen] = make(real.engine, { provider: { ready: true, ask: async () => ({ say: ['Qh8 is mate.'], preview: [] }) } });
  s.startFree(); await s.ask('tell a story about this position please, the middle'); assert.doesNotMatch(seen.text(), /Qh8/);
});
test('review finds the blunder and accepts a better move', { timeout: 60000 }, async () => {
  const [s, seen] = make();
  const drops = await s.startReview(Tree.fromPgn('1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1'));
  assert.ok(drops.length && drops.length <= 3); assert.ok(drops.some((d) => ['Nxf7', 'Nxe5', 'Be2'].includes(d.san)), JSON.stringify(drops));
  s.retry(0); const b = s.tree.chess().move(drops[0].bestSan); await s.boardMove(b.from, b.to, b.promotion); assert.match(seen.text(), /works/);
  Tree.fromPgn(s.tree.pgn());
});
