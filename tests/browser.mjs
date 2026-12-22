// End-to-end checks against the production build, in a real Chromium.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';

const PORT = 5199, URL_ = `http://127.0.0.1:${PORT}`, shots = process.env.SHOTS; if (shots) mkdirSync(shots, { recursive: true });
const server = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT, COACH_PROVIDER: '', ANTHROPIC_API_KEY: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
process.on('exit', () => server.kill());
await new Promise((ok) => server.stdout.once('data', ok));
const exe = process.env.CHROME || ['/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0; const only = process.argv[2];
async function check(name, fn, opts = {}) {
  if (only && !name.includes(only)) return;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !opts.noisy) errors.push(m.text()); });
  await page.addInitScript((v) => { if (!localStorage.getItem('chess-assistant.settings')) localStorage.setItem('chess-assistant.settings', JSON.stringify({ view: v, sound: false })); }, opts.view || '2d');
  try { await fn(page, ctx); assert.deepEqual(errors, [], 'page errors'); pass++; console.log(`ok   ${name}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${e.message.split('\n').slice(0, 6).join('\n     ')}`); if (shots) await page.screenshot({ path: `${shots}/fail-${fail}.png` }).catch(() => {}); }
  await ctx.close();
}
const go = async (p, path = '/try/castle') => { await p.goto(URL_ + path); await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 40000 }); };
const line = (p) => p.evaluate(() => { const t = __coach.session.tree; return t.path().slice(1).map((n) => n.san).join(' '); });
const game = (p) => p.evaluate(() => { const t = __coach.session.tree; return t.path(t.game).slice(1).map((n) => n.san).join(' '); });
const heard = (p, re) => p.waitForFunction((r) => new RegExp(r).test([...document.querySelectorAll('#log .coach')].at(-1)?.textContent || ''), re.source, { timeout: 20000 });
const ask = async (p, t) => { await p.fill('#text', t); await p.press('#text', 'Enter'); };
const square = async (p, s) => { const b = await p.locator('#b2').boundingBox(), white = await p.evaluate(() => __coach.boards['2d'].white), f = s.charCodeAt(0) - 97, r = +s[1]; return [b.x + ((white ? f : 7 - f) + .5) * b.width / 8, b.y + ((white ? 8 - r : r - 1) + .5) * b.height / 8]; };
const click = async (p, s) => p.mouse.click(...await square(p, s));
const SETUP = 'e4 e5 Nf3 Nc6 Bc4 Nd4';

for (const [name, opts, flip] of [['desktop', {}, false], ['phone, board flipped', { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, true]]) {
  await check(`castle lesson, ${name}`, async (p) => {
    await go(p); if (flip) await p.click('#flip');
    await heard(p, /Is the e5 pawn free/); if (shots) await p.screenshot({ path: `${shots}/${flip ? 'phone' : 'desk'}-1.png` });
    await click(p, 'f3'); await click(p, 'e5'); await heard(p, /Which two pieces/);
    await click(p, 'e5'); await click(p, 'g2'); await heard(p, /double attack/);
    if (shots) { await p.waitForTimeout(1800); await p.screenshot({ path: `${shots}/${flip ? 'phone' : 'desk'}-2.png` }); }
    await ask(p, 'Wait, what if I castle instead?'); await heard(p, /rook to f1.*g2 now has a defender/);
    assert.equal(await line(p), SETUP + ' O-O'); assert.equal(await game(p), SETUP);
    await p.click('#togame'); assert.equal(await line(p), SETUP);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling');
  }, opts);
}
await check('interrupting speech stops it at once and clears the marks', async (p) => {
  await go(p); await ask(p, 'show me the best move'); await ask(p, 'what if I take on e5?'); await heard(p, /attacks the knight on e5/);
  await ask(p, 'wait, castle instead'); await heard(p, /king goes to g1/);
  const r = await p.evaluate(() => ({ marks: __coach.session.marks.map((m) => m.at || m.to), old: document.querySelectorAll('rect.m-threat').length })); assert.equal(r.old, 0); assert.ok(!r.marks.includes('e5'));
});
await check('keyboard only, promotion chooser and drag', async (p) => {
  await go(p, '/learn/underpromote'); await p.focus('#board');
  await p.keyboard.press('ArrowUp'); // starts on e2
  for (const k of ['ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'Enter', 'ArrowUp', 'Enter']) await p.keyboard.press(k);
  await p.click('#promo button[aria-label=knight]'); await heard(p, /Correct/);
  await go(p, '/learn/rook'); const [a, b] = await square(p, 'e2'), [c, d] = await square(p, 'e5'); await p.mouse.move(a, b); await p.mouse.down(); await p.mouse.move((a + c) / 2, (b + d) / 2); await p.mouse.move(c, d); await p.mouse.up(); await heard(p, /Correct/);
});
await check('bot game, refresh, resume, undo', async (p) => {
  await go(p, '/practice'); await p.click('text=Play the bot'); await click(p, 'e2'); await click(p, 'e4'); await heard(p, /I play/);
  const g = await game(p); assert.equal(g.split(' ').length, 2); await go(p, '/practice'); await p.click('text=Continue saved game'); assert.equal(await game(p), g);
  await p.click('#chips >> text=Undo'); assert.equal(await game(p), '');
});
await check('import errors keep the current board; review works and exports', async (p) => {
  await go(p); await p.click('[data-mode=review]'); await p.fill('#pgn', '1. e4 e5 2. Ke3'); await p.click('text=Review game'); assert.match(await p.textContent('.err'), /not legal.*unchanged/); assert.equal(await game(p), SETUP);
  await p.click('text=Try a sample'); await p.waitForSelector('text=/Retry move/', { timeout: 60000 }); assert.ok(await p.locator('text=/Retry move/').count() <= 3);
  if (shots) await p.screenshot({ path: `${shots}/review.png` });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('text=Export annotated PGN')]); assert.match(readFileSync(await dl.path(), 'utf8'), /Turning point/);
  await p.click('[data-mode=practice]'); await p.fill('#fen', 'not a fen'); await p.click('text=Free board'); assert.match(await p.textContent('.err'), /does not work/);
});
await check('shared link opens a fresh puzzle in another browser', async (p, ctx) => {
  await go(p, '/p/fork-v1'); await click(p, 'e8'); await click(p, 'a8'); await heard(p, /knight checks the king/); await p.click('text=Challenge a friend'); const url = await p.inputValue('#sheet input'); assert.equal(url, URL_ + '/p/fork-v1');
  for (const k of ['question', 'answer']) { const [dl] = await Promise.all([p.waitForEvent('download'), p.click(`text=Download ${k} card`)]); if (shots) await dl.saveAs(`${shots}/card-${k}.png`); }
  const c2 = await browser.newContext(), q = await c2.newPage(); await q.goto(url); await q.waitForFunction(() => globalThis.__coach?.session.quiz); assert.equal(await q.evaluate(() => __coach.session.quiz.found.size), 0); assert.match(await q.title(), /One knight/); await c2.close();
});
await check('engine missing: play continues and the limit is stated', async (p) => { await p.route('**/engine/**', (r) => r.abort()); await go(p); await click(p, 'f3'); await click(p, 'e5'); await heard(p, /engine is unavailable/); await click(p, 'e5'); await click(p, 'g2'); await heard(p, /double attack/); }, { noisy: true });
await check('offline after loading', async (p, ctx) => { await go(p); await ask(p, 'best move'); await heard(p, /engine prefers/); await ctx.setOffline(true); await ask(p, 'what if I castle?'); await heard(p, /king goes to g1/); await ask(p, 'what if I play c3?'); await heard(p, /can answer/); await ctx.setOffline(false); }, { noisy: true });
await check('language model: good replies are shown, illegal ones are replaced', async (p) => {
  let reply = { say: ['Nf3 fights for the centre.'], preview: [], squares: ['d4'] }; await p.route('**/api/status', (r) => r.fulfill({ json: { coach: true, where: 'a test double' } })); await p.route('**/api/coach', (r) => r.fulfill({ json: reply }));
  await go(p, '/practice'); await p.click('text=Free board'); await ask(p, 'talk me through ideas here'); await heard(p, /fights for the centre/); reply = { say: ['Play Qxh7 now.'], preview: [] }; await ask(p, 'talk me through more ideas'); await heard(p, /I can answer chess questions/);
});
await check('microphone: denied, spoken question, echo ignored, barge-in', async (p) => {
  await p.addInitScript(() => { localStorage.setItem('chess-assistant.mic-ok', 'true'); globalThis.webkitSpeechRecognition = globalThis.SpeechRecognition = class { start() { globalThis.rec = this; if (globalThis.deny) setTimeout(() => { this.onerror({ error: 'not-allowed' }); this.onend(); }); } stop() { setTimeout(() => this.onend?.()); } }; globalThis.hear = (t, isFinal = true) => rec.onresult({ results: [Object.assign([{ transcript: t }], { isFinal })] }); });
  await go(p); await p.evaluate(() => { globalThis.deny = true; }); await p.click('#mic'); await heard(p, /microphone is blocked/);
  await p.evaluate(() => { globalThis.deny = false; }); await p.click('#mic'); await p.evaluate(() => hear('can I take on e five')); await heard(p, /Nxe5 is legal/);
  const r = await p.evaluate(() => { const v = __coach.voice; v.saying = 'the queen attacks the knight on e5'; const echo = v.isEcho('attacks the knight on e5'), real = v.isEcho('wait what if I castle'); return { echo, real }; }); assert.deepEqual(r, { echo: true, real: false });
});
await check('3D board: renders, moves by click, survives losing the graphics context', async (p) => {
  await go(p); assert.equal(await p.evaluate(() => document.documentElement.dataset.ready), '3d'); if (shots) { await p.waitForTimeout(700); await p.screenshot({ path: `${shots}/3d-1.png` }); }
  const at = (s) => p.evaluate((x) => __coach.boards['3d'].screen(x), s); for (const s of ['f3', 'e5']) { const { x, y } = await at(s); await p.mouse.click(x, y); } await heard(p, /Which two pieces/); for (const s of ['e5', 'g2']) { const { x, y } = await at(s); await p.mouse.click(x, y - 6); } await heard(p, /double attack/); await p.waitForTimeout(3500); if (shots) await p.screenshot({ path: `${shots}/3d-2.png` });
  await p.evaluate(() => __coach.boards['3d'].r.getContext().getExtension('WEBGL_lose_context').loseContext()); await p.waitForSelector('#b2:not([hidden])'); await click(p, 'a2');
}, { view: '3d', noisy: true });
await check('slow graphics choose the flat board', async (p) => { await go(p); assert.equal(await p.evaluate(() => document.documentElement.dataset.ready), '2d'); }, { view: 'auto', noisy: true });
await check('3D on a phone', async (p) => { await go(p); await p.waitForTimeout(700); if (shots) await p.screenshot({ path: `${shots}/3d-phone.png` }); }, { view: '3d', viewport: { width: 375, height: 740 }, isMobile: true, deviceScaleFactor: 2, noisy: true });

console.log(`\n${pass} passed, ${fail} failed`); await browser.close(); server.kill(); process.exitCode = fail ? 1 : 0;
