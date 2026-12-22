// Reads real public Lichess and Chess.com pages (analysis, puzzle, study) and scores the app's screen reader.
// The truth comes from the page's own HTML (which piece sits on which square), never from the reader.
// No login, no moves, no live games. Screenshots go to SHOTS (default: the system temp folder) and are not committed.
// Usage: node tests/realsites.mjs   (set CHROME if needed; ONLY=lichess or chesscom to run one site)
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PORT = 5197, U = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS || path.join(tmpdir(), 'chess-realsites'); mkdirSync(SHOTS, { recursive: true });
const FEN = 'r1bq1rk1/pp2bppp/2n1pn2/2pp4/3P1B2/2P1PN2/PP1NBPPP/R2QK2R w KQ - 2 8', E = encodeURIComponent;
const exe = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(existsSync);
const server = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT, COACH_PROVIDER: '' }, stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => server.kill());
await new Promise((r) => server.stdout.once('data', r));
const b = await chromium.launch({ executablePath: exe, args: ['--disable-blink-features=AutomationControlled'] });

// What the page shows, as an 8x8 grid in screen order (row 0 at the top), read from the site's HTML.
const TRUTH = {
  lichess: () => {
    const board = document.querySelector('cg-board'); if (!board) return null;
    const r = board.getBoundingClientRect(), s = r.width / 8, g = Array.from({ length: 8 }, () => Array(8).fill(''));
    for (const p of board.querySelectorAll('piece')) {
      if (p.classList.contains('ghost') || p.classList.contains('fading') || p.classList.contains('dragging')) continue;
      const q = p.getBoundingClientRect(), c = Math.round((q.left - r.left) / s), w = Math.round((q.top - r.top) / s);
      const t = { king: 'k', queen: 'q', rook: 'r', bishop: 'b', knight: 'n', pawn: 'p' }[[...p.classList].find((x) => ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'].includes(x))];
      if (t && c >= 0 && c < 8 && w >= 0 && w < 8) g[w][c] = p.classList.contains('white') ? t.toUpperCase() : t;
    }
    return { grid: g, flipped: !!document.querySelector('.cg-wrap.orientation-black'), box: { x: r.left, y: r.top, size: r.width } };
  },
  chesscom: () => {
    const board = document.querySelector('wc-chess-board, chess-board, .board'); if (!board) return null;
    const r = board.getBoundingClientRect(), flipped = board.classList.contains('flipped'), g = Array.from({ length: 8 }, () => Array(8).fill(''));
    for (const p of board.querySelectorAll('.piece')) {
      const cls = [...p.classList], t = cls.find((x) => /^[wb][kqrbnp]$/.test(x)), sq = cls.find((x) => /^square-\d\d$/.test(x)); if (!t || !sq) continue;
      const f = +sq[7] - 1, k = +sq[8] - 1, c = flipped ? 7 - f : f, w = flipped ? k : 7 - k;
      g[w][c] = t[0] === 'w' ? t[1].toUpperCase() : t[1];
    }
    return { grid: g, flipped, box: { x: r.left, y: r.top, size: r.width } };
  },
};

const TARGETS = [
  { site: 'lichess', kind: 'analysis', url: `https://lichess.org/analysis/standard/${FEN.replace(/ /g, '_')}` },
  { site: 'lichess', kind: 'analysis, black at the bottom', url: `https://lichess.org/analysis/standard/${FEN.replace(/ /g, '_')}?color=black` },
  { site: 'lichess', kind: 'puzzle', url: 'https://lichess.org/training', wait: 4000 },
  { site: 'lichess', kind: 'study', url: 'study' },
  { site: 'chesscom', kind: 'analysis', url: `https://www.chess.com/analysis?fen=${E(FEN)}` },
  { site: 'chesscom', kind: 'analysis, black at the bottom', url: `https://www.chess.com/analysis?fen=${E(FEN)}&flip=true` },
  { site: 'chesscom', kind: 'daily puzzle', url: 'https://www.chess.com/daily-chess-puzzle', wait: 4000 },
].filter((t) => !process.env.ONLY || t.site === process.env.ONLY);
const SIZES = [[1280, 860], [900, 700]];

const app = await b.newPage(); await app.addInitScript(() => localStorage.setItem('chess-assistant.settings', '{"view":"2d","sound":false}'));
await app.goto(U); await app.waitForFunction(() => globalThis.__screen && document.documentElement.dataset.ready);
const ctx = await b.newContext({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', locale: 'en-US' });
// LICHESS_SET=merida (for example) asks Lichess to show another piece set, the way its settings menu does for visitors
if (process.env.LICHESS_SET) { const s = await ctx.newPage(); await s.goto('https://lichess.org/', { waitUntil: 'domcontentloaded' }); console.log('Lichess piece set', process.env.LICHESS_SET, await s.evaluate((v) => fetch('/pref/pieceSet', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-requested-with': 'XMLHttpRequest' }, body: `pieceSet=${v}` }).then((r) => r.status), process.env.LICHESS_SET)); await s.close(); }
const rows = [];
for (const t of TARGETS) for (const [w, h] of SIZES) {
  const page = await ctx.newPage(); await page.setViewportSize({ width: w, height: h });
  const row = { site: t.site, page: t.kind, size: `${w}x${h}` };
  try {
    let url = t.url;
    if (url === 'study') { await page.goto('https://lichess.org/study/all/hot', { waitUntil: 'domcontentloaded' }); url = new URL(await page.locator('a.overlay').first().getAttribute('href'), 'https://lichess.org').href; }
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(t.wait || 2500);
    // the test (not the app) dismisses cookie and welcome overlays; it never touches the board
    for (const sel of ['button:has-text("Accept")', 'button:has-text("I agree")', 'button:text-is("Ok")', '[aria-label="Close"]']) await page.locator(sel).first().click({ timeout: 800 }).catch(() => {});
    if (process.env.ZOOM) { await page.evaluate((z) => { document.documentElement.style.zoom = z; }, process.env.ZOOM); await page.waitForTimeout(800); } // like browser zoom
    await page.waitForTimeout(800); await page.mouse.move(2, 2);
    const truth = await page.evaluate(TRUTH[t.site]);
    if (!truth) throw new Error('no board in the page HTML (blocked or changed layout)');
    const png = await page.screenshot(); writeFileSync(path.join(SHOTS, `${t.site}-${t.kind.replace(/\W+/g, '-')}-${w}.png`), png);
    const out = await app.evaluate(async (d) => { const m = await createImageBitmap(await (await fetch(`data:image/png;base64,${d}`)).blob()), c = new OffscreenCanvas(m.width, m.height).getContext('2d'); c.drawImage(m, 0, 0); const R = await __screen.reader(); R.learned = null; R.styles = []; const t0 = performance.now(), r = R.read(c.getImageData(0, 0, m.width, m.height)); return r && { grid: r.grid, flipped: r.flipped, uncertain: r.uncertain, board: r.board, ms: performance.now() - t0 }; }, png.toString('base64'));
    if (!out) { Object.assign(row, { found: 'no' }); rows.push(row); continue; }
    let right = 0, wrong = 0, flagged = 0, extra = 0; const miss = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const a = truth.grid[i][j], g = out.grid[i][j], f = out.uncertain.some(([x, y]) => x === i && y === j); if (a === g) { right++; if (f) extra++; } else { wrong++; if (f) flagged++; miss.push(`${a || '.'}>${g || '.'}`); } }
    const dx = Math.abs(out.board.x - truth.box.x) + Math.abs(out.board.y - truth.box.y) + Math.abs(out.board.size - truth.box.size);
    Object.assign(row, { found: dx < 12 ? 'yes' : `off by ${dx.toFixed(0)} px`, 'squares right': `${right}/64`, 'wrong flagged': `${flagged}/${wrong}`, 'right but flagged': extra, side: out.flipped === truth.flipped ? 'right' : 'WRONG', ms: Math.round(out.ms), misreads: miss.join(' ') });
  } catch (e) { row.found = `error: ${e.message.split('\n')[0].slice(0, 80)}`; }
  rows.push(row); await page.close();
}
console.table(rows);
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(rows, null, 1));
console.log(`Screenshots kept only in ${SHOTS}`);
// The goal from NEXT-PROMPT phase 2: each board read exactly, or every wrong square flagged.
const bad = rows.filter((r) => r.found !== 'yes' || (r['squares right'] !== '64/64' && r['wrong flagged'].split('/')[0] !== r['wrong flagged'].split('/')[1]));
console.log(bad.length ? `NOT MET on ${bad.length} of ${rows.length} pages` : `Met on all ${rows.length} pages`);
await b.close(); server.kill(); process.exitCode = bad.length ? 1 : 0;
