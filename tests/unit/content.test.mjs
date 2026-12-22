import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { LESSONS, PUZZLES } from '../../app/core/content.js';
import { targetsOf } from '../../app/core/facts.js';

test('every lesson position is valid and every accepted answer is a legal move', () => {
  for (const l of LESSONS) {
    const legal = new Chess(l.fen).moves();
    for (const a of l.accept) assert.ok(legal.includes(a), `${l.id}: ${a} not in ${legal.join(' ')}`);
  }
});
test('answers written with # are checkmate, and the stalemate warning is true', () => {
  for (const l of LESSONS) for (const a of l.accept.filter((x) => x.endsWith('#'))) { const c = new Chess(l.fen); c.move(a); assert.ok(c.isCheckmate(), l.id); }
  const c = new Chess(LESSONS.find((l) => l.id === 'stalemate').fen); c.move('Qf7'); assert.ok(c.isStalemate());
});
test('puzzles replay and have exactly the advertised targets', () => {
  for (const [id, p] of Object.entries(PUZZLES)) {
    const c = new Chess(p.fen); (p.moves || '').split(' ').filter(Boolean).forEach((m) => c.move(m));
    if (p.attacker) assert.deepEqual(targetsOf(c, p.attacker).map((t) => t.square).sort(), ['a8', 'e8'], id);
    for (const a of p.accept || []) assert.ok(c.moves().includes(a), id);
  }
  const f = new Chess(); PUZZLES['fork-v1'].moves.split(' ').forEach((m) => f.move(m)); f.move('Qxc7'); assert.ok(f.moves().includes('Bxc7'));
});
