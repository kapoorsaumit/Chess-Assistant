// Screen-reading accuracy on boards the app did not draw. Styles are downloaded to a
// temporary folder for the test and are not part of this repository.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { Chess } from 'chess.js';
const PORT = 5198, U = `http://127.0.0.1:${PORT}`, dir = process.env.STYLES;
if (!dir) { console.log('Set STYLES to a folder holding piece sets, for example cburnett/wK.svg'); process.exit(0); }
const server = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT, COACH_PROVIDER: '' }, stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => server.kill());
await new Promise((r) => server.stdout.once('data', r));
const exe = process.env.CHROME || ['/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const b = await chromium.launch({ executablePath: exe });
const FENS = ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1', '8/5pk1/4p1p1/3pP2p/1r1P1P1P/5KP1/8/2R5', '2kr3r/ppp2ppp/2n1bq2/3p4/3P4/2PB1N2/P1P2PPP/R2QR1K1', '8/8/4k3/8/2B5/4K3/3N4/8', 'q5k1/3b1p1p/6p1/2nPp3/1pP1P3/1P1BN2P/3Q1PP1/6K1'];
const THEMES = [['#f0d9b5', '#b58863'], ['#ebecd0', '#739552'], ['#dee3e6', '#8ca2ad'], ['#ffffff', '#9f90b0']];
// SETS picks the piece sets. The default six were used for tuning; keep others aside as a held-out check.
const styles = (process.env.SETS ? process.env.SETS.split(',') : ['cburnett', 'merida', 'alpha', 'staunty', 'maestro', 'fresca']).filter((s) => existsSync(`${dir}/${s}/wK.svg`));
const uri = (s, p) => `data:image/svg+xml;base64,${readFileSync(`${dir}/${s}/${p}.svg`).toString('base64')}`;
function html(style, fen, flip, [l, d], size, hi) {
  const rows = fen.split('/').map((r) => r.replace(/\d/g, (n) => '1'.repeat(n))), g = flip ? rows.map((r) => [...r].reverse().join('')).reverse() : rows; let o = '';
  g.forEach((r, i) => [...r].forEach((c, j) => { const bg = hi && i * 8 + j === hi ? '#cdd26a' : (i + j) % 2 ? d : l; o += `<div style="background:${bg};position:relative;width:${size}px;height:${size}px">${c !== '1' ? `<img width=${size} height=${size} src="${uri(style, (c === c.toUpperCase() ? 'w' : 'b') + c.toUpperCase())}">` : ''}${i === 7 ? `<b style="position:absolute;right:3px;bottom:1px;font:600 ${size / 5}px sans-serif;color:${(i + j) % 2 ? l : d}">${'abcdefgh'[flip ? 7 - j : j]}</b>` : ''}</div>`; }));
  return `<body style="margin:0;background:#302e2b;font:15px sans-serif;color:#ddd"><header style="padding:14px;background:#262421">Study &nbsp; Learn &nbsp; Watch</header><div style="display:flex;gap:24px;padding:20px 40px"><div style="display:grid;grid-template-columns:repeat(8,${size}px)">${o}</div><div style="width:280px;background:#262421;padding:12px">${'<p>1. e4 e5 2. Nf3 Nc6</p><hr><button>Next</button>'.repeat(4)}</div></div>`;
}
const app = await b.newPage(); await app.addInitScript(() => localStorage.setItem('chess-assistant.settings', '{"view":"2d","sound":false}')); await app.goto(U); await app.waitForFunction(() => globalThis.__screen && document.documentElement.dataset.ready);
if (process.env.VOTE) await app.evaluate((v) => Object.assign(__screen.VOTE, v), JSON.parse(process.env.VOTE)); // tuning only
const CONF = {}; // true piece > read piece, printed when CONF is set
const view = await b.newPage({ viewport: { width: 1280, height: 860 } }); const res = {}; let ms = [];
for (const s of styles) for (const learned of [false, true]) {
  const r = (res[`${s}${learned ? ' + learned' : ''}`] = { boards: 0, exact: 0, squares: 0, right: 0, flagged: 0, found: 0, side: 0 });
  for (const [k, fen] of FENS.entries()) for (const flip of [false, true]) {
    if (learned && !k) continue; const theme = THEMES[(k + flip) % 4], size = [88, 64, 73, 48][(k + (flip ? 2 : 0)) % 4];
    const shot = async (f, h) => { await view.setContent(html(s, f, flip, theme, size, h)); return (await view.screenshot()).toString('base64'); };
    const first = learned ? await shot(FENS[0], 0) : null, img = await shot(fen, k ? 20 + k : 0);
    const out = await app.evaluate(async ([a, c]) => { const px = async (d) => { const m = await createImageBitmap(await (await fetch(`data:image/png;base64,${d}`)).blob()), o = new OffscreenCanvas(m.width, m.height).getContext('2d'); o.drawImage(m, 0, 0); return o.getImageData(0, 0, m.width, m.height); }; const R = await __screen.reader(); R.learned = null; R.styles = []; if (a) R.read(await px(a)); const im = await px(c), t = performance.now(), r2 = R.read(im); return r2 && { grid: r2.grid, flipped: r2.flipped, uncertain: r2.uncertain, ms: performance.now() - t }; }, [first, img]).catch((e) => { console.log(e.message.slice(0, 200)); return null; });
    r.boards++; if (!out) continue; r.found++; ms.push(out.ms); if (out.flipped === flip) r.side++;
    const rows = fen.split('/').map((x) => x.replace(/\d/g, (n) => ' '.repeat(n))), g = flip ? rows.map((x) => [...x].reverse().join('')).reverse() : rows; let ok = 0; g.forEach((row, i) => [...row].forEach((c, j) => { const got = out.grid[i][j] || ' '; if (got !== c) CONF[`${c}>${got}`] = (CONF[`${c}>${got}`] || 0) + 1; if (got === c) ok++; else if (out.uncertain.some(([a, d]) => a === i && d === j)) r.flagged++; }));
    r.squares += 64; r.right += ok; if (ok === 64) r.exact++;
  }
}
console.table(Object.fromEntries(Object.entries(res).map(([k, r]) => [k, { found: `${r.found}/${r.boards}`, 'whole board exact': `${r.exact}/${r.boards}`, 'squares right': `${(100 * r.right / r.squares).toFixed(2)}%`, 'wrong but flagged': `${r.flagged}/${r.squares - r.right}`, 'side right': `${r.side}/${r.boards}` }])));
if (process.env.CONF) console.log('Most common misreads:', Object.entries(CONF).sort((a, c) => c[1] - a[1]).slice(0, 20).map(([k, v]) => `${k} ${v}`).join(', '));
ms.sort((a, c) => a - c); console.log(`Find and read a full 1280x860 frame: median ${ms[ms.length >> 1].toFixed(0)} ms, p95 ${ms[Math.floor(ms.length * .95)].toFixed(0)} ms, n=${ms.length}`);
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ res, ms: { median: ms[ms.length >> 1], p95: ms[Math.floor(ms.length * .95)], n: ms.length } }, null, 1));

// live following: a fake shared window plays a game, scrolls and turns around
if (styles.length && !process.env.QUICK) {
  const p = await b.newPage(); const E = []; p.on('pageerror', (e) => E.push(e.message)); await p.addInitScript(() => localStorage.setItem('chess-assistant.settings', '{"view":"2d","sound":false}')); await p.goto(U); await p.waitForFunction(() => document.documentElement.dataset.ready);
  const c = new Chess(), set = async (fen, flip = false) => { await view.setContent(html(styles[0], fen, flip, THEMES[0], 80, 0)); const d = (await view.screenshot()).toString('base64'); await p.evaluate(async (x) => { const m = await createImageBitmap(await (await fetch(`data:image/png;base64,${x}`)).blob()); const k = (globalThis.__cv ||= Object.assign(document.createElement('canvas'), { width: 1280, height: 860 })); k.getContext('2d').drawImage(m, 0, 0); if (!globalThis.__beat) { globalThis.__beat = setInterval(() => { const g = k.getContext('2d'); g.fillStyle = Date.now() % 2 ? '#302e2b' : '#302e2c'; g.fillRect(0, 859, 1, 1); }, 50); navigator.mediaDevices.getDisplayMedia = async () => k.captureStream(20); } }, d); };
  await set(c.fen().split(' ')[0]); await p.click('[data-mode=screen]'); await p.click('text=My own study'); await p.click('text=Share a window'); await p.waitForSelector('.fix', { timeout: 20000 }); await p.click('text=Use this position');
  const now = () => p.evaluate(() => __coach.session.tree.chess(__coach.session.tree.game).fen().split(' ')[0]); let ok = 0; const lag = [], seq = 'e4 e5 Nf3 Nc6 Bc4 Nf6 O-O Bc5 d3 d6 Bg5 h6 Bxf6 Qxf6'.split(' ');
  for (const m of seq) { c.move(m); const t = Date.now(); await set(c.fen().split(' ')[0]); if (await p.waitForFunction((f) => __coach.session.tree.chess(__coach.session.tree.game).fen().split(' ')[0] === f, c.fen().split(' ')[0], { timeout: 4000, polling: 30 }).then(() => 1, () => 0)) { ok++; lag.push(await p.evaluate(() => __screen.lag)); } }
  console.log(`Live following: ${ok}/${seq.length} moves; from first changed frame to committed move, median ${lag.sort((a, d) => a - d)[lag.length >> 1]?.toFixed(0)} ms`);
  await set(c.fen().split(' ')[0], true); await p.waitForTimeout(1500); console.log('Board turned around:', await p.evaluate(() => !__coach.boards['2d'].white) ? 'followed' : 'NOT followed', '| position kept:', (await now()) === c.fen().split(' ')[0]);
  await set('8/8/4k3/8/2B5/4K3/3N4/8'); await p.waitForTimeout(2500); console.log('Impossible jump:', await p.locator('.fix').count() ? 'paused and asked' : 'NOT caught', '| position kept:', (await now()) === c.fen().split(' ')[0]); console.log('page errors:', E.length ? E : 'none');
}
await b.close(); server.kill();
