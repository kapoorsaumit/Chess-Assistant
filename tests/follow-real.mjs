// Follows a real Lichess analysis board through a shared window for 24 plies: en passant, promotion, both castlings,
// plus scrolling, resizing and turning the board around. The test steps the Lichess board with the arrow keys on
// its own analysis page (no game, no opponent); the app only ever sees pixels.
// Usage: node tests/follow-real.mjs
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { Chess } from 'chess.js';

const PORT = 5195, U = `http://127.0.0.1:${PORT}`;
const MOVES = 'e4 d5 e5 f5 exf6 e6 fxg7 Bd6 gxh8=Q Nc6 Nf3 Bd7 Be2 Qe7 O-O O-O-O d3 Nf6 Qxh7 Rh8 Qg6 Rg8 Qh6 Rh8'.split(' ');
// at these plies the window changes before the next move is shown
const EVENTS = { 6: 'scroll', 11: 'resize', 16: 'flip', 20: 'resize-back' };
const exe = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(existsSync);
const server = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT, COACH_PROVIDER: '' }, stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => server.kill());
await new Promise((r) => server.stdout.once('data', r));
const b = await chromium.launch({ executablePath: exe, args: ['--disable-blink-features=AutomationControlled'] });

const site = await (await b.newContext({ viewport: { width: 1280, height: 860 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36' })).newPage();
await site.goto(`https://lichess.org/analysis/pgn/${MOVES.join('_')}`, { waitUntil: 'domcontentloaded' });
await site.waitForSelector('cg-board piece'); await site.waitForTimeout(1500);
await site.keyboard.press('Home'); await site.waitForTimeout(600); await site.mouse.move(2, 2);

const app = await b.newPage({ viewport: { width: 1280, height: 860 } }); const errors = [];
app.on('pageerror', (e) => errors.push(e.message));
await app.addInitScript(() => localStorage.setItem('chess-assistant.settings', '{"view":"2d","sound":false}'));
await app.goto(U); await app.waitForFunction(() => document.documentElement.dataset.ready);
// the shared window: each Lichess screenshot is drawn into a canvas whose stream the app receives
const show = async () => { const d = (await site.screenshot()).toString('base64'); await app.evaluate(async (x) => { const m = await createImageBitmap(await (await fetch(`data:image/png;base64,${x}`)).blob()); const k = (globalThis.__cv ||= Object.assign(document.createElement('canvas'), { width: 1280, height: 860 })); const g = k.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, k.width, k.height); g.drawImage(m, 0, 0); if (!globalThis.__beat) { globalThis.__beat = setInterval(() => { g.fillStyle = Date.now() % 2 ? '#000' : '#010101'; g.fillRect(0, 859, 1, 1); }, 50); navigator.mediaDevices.getDisplayMedia = async () => k.captureStream(20); } }, d); };
await show();
await app.click('[data-mode=screen]'); await app.click('text=My own study'); await app.click('text=Share a window');
await app.waitForSelector('.fix', { timeout: 20000 }); await app.click('text=Use this position');

const fen = () => app.evaluate(() => __coach.session.tree.chess(__coach.session.tree.game).fen().split(' ')[0]);
const c = new Chess(); let ok = 0, wrongCommit = 0; const lag = [], log = [], seen = new Set([c.fen().split(' ')[0]]);
for (const [i, m] of MOVES.entries()) {
  const ev = EVENTS[i];
  if (ev === 'scroll') { await site.mouse.wheel(0, 120); await site.waitForTimeout(400); await site.mouse.move(2, 2); }
  if (ev === 'resize') await site.setViewportSize({ width: 1100, height: 760 });
  if (ev === 'resize-back') await site.setViewportSize({ width: 1280, height: 860 });
  if (ev === 'flip') await site.keyboard.press('f');
  if (ev) { await site.waitForTimeout(500); await show(); await app.waitForTimeout(1500); }
  c.move(m); await site.keyboard.press('ArrowRight'); await site.waitForTimeout(350); await site.mouse.move(2, 2); await show();
  const want = c.fen().split(' ')[0]; seen.add(want);
  const got = await app.waitForFunction((f) => __coach.session.tree.chess(__coach.session.tree.game).fen().split(' ')[0] === f, want, { timeout: 5000, polling: 30 }).then(() => 1, () => 0);
  if (got) { ok++; lag.push(await app.evaluate(() => __screen.lag)); log.push(`${m}${ev ? ` (after ${ev})` : ''}: ok`); }
  else {
    const now = await fen(), paused = await app.locator('.fix').count();
    if (!seen.has(now)) wrongCommit++; // the app holds a position the real game never reached
    log.push(`${m}${ev ? ` (after ${ev})` : ''}: MISSED${paused ? ', paused and asked' : ''}`);
    if (paused) { await app.click('text=Use this position').catch(() => {}); await app.waitForTimeout(800); }
  }
}
lag.sort((a, d) => a - d);
console.log(log.join('\n'));
console.log(`\nFollowed ${ok}/${MOVES.length} moves; wrong commits: ${wrongCommit}; lag median ${lag[lag.length >> 1]?.toFixed(0)} ms, p95 ${lag[Math.floor(lag.length * .95)]?.toFixed(0)} ms (n=${lag.length})`);
console.log('page errors:', errors.length ? errors : 'none');
await b.close(); server.kill(); process.exitCode = ok === MOVES.length && !wrongCommit ? 0 : 1;
