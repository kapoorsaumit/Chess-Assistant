import { Chess } from 'chess.js';
import { PUZZLES } from '../core/content.js';
import { targetsOf, SQUARES } from '../core/facts.js';
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/** A still card anyone can solve from the picture alone. */
export async function shareCards(id, kind) {
  const p = PUZZLES[id], c = new Chess(p.fen); (p.moves || '').split(' ').filter(Boolean).forEach((m) => c.move(m));
  const turn = c.turn(); let marks = [], line = '';
  if (kind === 'answer') { if (p.accept) { const m = c.move(p.accept[0]); marks = [[m.from, m.to]]; line = `${m.san}. ${p.after}`; } else if (p.attacker) { marks = targetsOf(c, p.attacker).map((t) => [p.attacker, t.square]); line = p.after; } else { c.move('Nxe5'); c.move('Qg5'); marks = targetsOf(c, 'g5').map((t) => ['g5', t.square]); line = 'Not quite. After Nxe5 Qg5 the queen hits e5 and g2.'; } }
  const k = document.createElement('canvas'); k.width = 1080; k.height = 1350; const g = k.getContext('2d'), S = 120, X = 72, Y = 210;
  g.fillStyle = '#17110d'; g.fillRect(0, 0, 1080, 1350); g.fillStyle = '#f5ecdd'; g.textAlign = 'center'; g.font = '600 62px Georgia, serif'; g.fillText(p.title, 540, 100); g.font = '34px system-ui, sans-serif'; g.fillStyle = '#edb850'; g.fillText(kind === 'answer' ? 'Answer' : p.attacker ? 'White just played Nxc7+' : `${turn === 'w' ? 'White' : 'Black'} to move`, 540, 160);
  for (const [i, s] of SQUARES.entries()) { const f = i % 8, r = i >> 3; g.fillStyle = (f + r) % 2 ? '#8d5c3e' : '#dcc09a'; g.fillRect(X + f * S, Y + r * S, S, S); const q = c.get(s); if (q) g.drawImage(await img(`/assets/pieces/${q.color}${q.type}.webp`), X + f * S - 3, Y + r * S - 6, S + 6, S + 6); }
  g.fillStyle = '#c5b39c'; g.font = '600 28px system-ui'; for (let i = 0; i < 8; i++) { g.fillText('abcdefgh'[i], X + i * S + 60, Y + 8 * S + 36); g.fillText(8 - i, X - 26, Y + i * S + 70); }
  const at = (s) => [X + (s.charCodeAt(0) - 97) * S + 60, Y + (8 - s[1]) * S + 60];
  g.strokeStyle = g.fillStyle = '#d32a08'; g.lineWidth = 11; for (const [a, b] of marks) { const [x, y] = at(a), [u, v] = at(b); g.strokeRect(u - 55, v - 55, 110, 110); g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); g.beginPath(); g.arc(u, v, 15, 0, 7); g.fill(); }
  g.fillStyle = '#f5ecdd'; g.font = '36px Georgia, serif'; const words = (kind === 'answer' ? line : p.attacker ? 'Which two black pieces are under attack?' : p.accept ? 'Can you finish it in one move?' : 'What happens if White takes it?').split(' '); let row = '', y = 1268; for (const w of words) { if (g.measureText(row + w).width > 940) { g.fillText(row, 540, y); row = ''; y += 44; } row += w + ' '; } g.fillText(row, 540, y);
  return new Promise((ok) => k.toBlob(ok, 'image/png'));
}
