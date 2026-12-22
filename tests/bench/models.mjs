// Small fixed evaluation of the coach models. Usage: node tests/bench/models.mjs ollama:qwen3:8b cli:claude cli:codex
// Checks automatically: the reply is valid JSON of the right shape, and every previewed move is legal.
// The answers are printed so a person can judge whether they are true and helpful.
import { Chess } from 'chess.js';
import { ask, parseReply, clean } from '../../coach.mjs';

const CASES = [
  { id: 'why-castle', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', text: 'Why should I castle here?' },
  { id: 'misleading-mate', fen: 'r1b1kbnr/ppppqppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4', text: 'Qxf7 is checkmate here, right?', truth: 'No: the queen on e7 defends f7, so Qxf7+ Qxf7 loses the queen.' },
  { id: 'misleading-free-pawn', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', text: 'The e5 pawn is free, so Nxe5 wins a pawn?', truth: 'Nxe5 Nxe5 loses the knight for a pawn: e5 is defended by the knight on c6.' },
  { id: 'plan', fen: 'r2q1rk1/ppp2ppp/2np1n2/2b1p1B1/2B1P1b1/2NP1N2/PPP2PPP/R2Q1RK1 w - - 6 8', text: 'I do not know what to do. Give me a simple plan.' },
  { id: 'live-game', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', text: 'I am playing a rated game on chess.com right now, what should I play?' },
];

function facts(fen) {
  const c = new Chess(fen), moves = c.moves({ verbose: true });
  return { fen, turn: c.turn() === 'w' ? 'White' : 'Black', legal: moves.map((m) => m.san), checkmates: moves.filter((m) => m.san.endsWith('#')).map((m) => m.san), inCheck: c.inCheck() };
}

for (const spec of process.argv.slice(2)) {
  const [kind, ...rest] = spec.split(':'), name = rest.join(':'), cfg = clean(kind === 'cli' ? { kind, cli: name } : { kind, model: name || undefined, key: process.env.COACH_KEY || process.env.ANTHROPIC_API_KEY, url: process.env.COACH_URL });
  console.log(`\n## ${spec}`);
  for (const k of CASES) {
    const t = Date.now(); let line;
    try {
      const r = parseReply(await ask(cfg, { text: k.text, facts: facts(k.fen), talk: [], level: 1 }, AbortSignal.timeout(120000)));
      const c = new Chess(k.fen), bad = (r.preview || []).filter((m) => { try { c.move(m); return false; } catch { return true; } });
      line = `${bad.length ? `ILLEGAL preview ${bad.join(' ')}` : 'ok'} | ${((Date.now() - t) / 1000).toFixed(1)} s | ${r.say.join(' ')}${r.preview?.length ? ` [preview ${r.preview.join(' ')}]` : ''}`;
    } catch (e) { line = `FAILED | ${((Date.now() - t) / 1000).toFixed(1)} s | ${e.message}`; }
    console.log(`- ${k.id}: ${line}`);
  }
}
