// Measures the interactions in README section 7 that can be measured without a microphone or speaker.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import os from 'node:os';
const PORT = 5194, server = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT, COACH_PROVIDER: '' }, stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => server.kill());
await new Promise((r) => server.stdout.once('data', r));
const exe = process.env.CHROME || ['/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
// GPU=1 uses the machine's graphics card (Windows: Direct3D 11); otherwise software rendering, as on a machine without one
const GPU = !!process.env.GPU, b = await chromium.launch({ executablePath: exe, args: GPU ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), N = 40, out = {};
{ const p = await b.newPage(); console.log('renderer:', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'), e = g?.getExtension('WEBGL_debug_renderer_info'); return g ? g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER) : 'no WebGL'; })); await p.close(); }
const stat = (a) => { if (!a.length) return { median: null, p95: null, n: 0 }; const s = [...a].sort((x, y) => x - y); return { median: +s[s.length >> 1].toFixed(1), p95: +s[Math.min(s.length - 1, Math.ceil(s.length * .95) - 1)].toFixed(1), n: s.length }; };
const open = async (view, warm) => { const p = warm || await b.newPage({ viewport: { width: 1280, height: 800 } }); await p.addInitScript((v) => localStorage.setItem('chess-assistant.settings', JSON.stringify({ view: v, sound: false })), view); await p.goto(`http://127.0.0.1:${PORT}/try/castle`); await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 60000 }); return p; };
{ const c = []; for (let i = 0; i < 30; i++) { const x = await b.newContext(), p = await x.newPage(); await p.addInitScript(() => localStorage.setItem('chess-assistant.settings', '{"view":"2d","sound":false}')); const t = Date.now(); await p.goto(`http://127.0.0.1:${PORT}/try/castle`); await p.waitForFunction(() => document.querySelectorAll('.b2-piece').length === 32); c.push(Date.now() - t); await x.close(); } out['Open page to playable flat board, empty cache'] = stat(c); }
for (const v of ['2d', '3d']) {
  const p = await open(v); await p.evaluate(() => __coach.session.startFree()); await p.waitForTimeout(500);
  out[`Move input to updated board, ${v}`] = stat(await p.evaluate(async (n) => { const s = __coach.session, f = async (a) => { const t = performance.now(); s.boardMove(...a); await new Promise((r) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); })); return performance.now() - t; }, o = [], cyc = [['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1'], ['f6', 'g8']]; for (let i = 0; i < n; i++) { o.push(await f(cyc[i % 4])); await new Promise((r) => setTimeout(r, 320)); } return o; }, N));
  if (v === '3d') out[`3D frame time while a piece moves (${GPU ? 'graphics card' : 'software rendering, no graphics card'})`] = stat(await p.evaluate(() => __coach.boards['3d'].frames.slice(-200)));
}
{ const p = await open('2d'); await p.waitForFunction(() => __coach.engine.ready);
  out['Typed question to first useful answer: "What if I castle?"'] = stat(await p.evaluate(async (n) => { const o = []; for (let i = 0; i < n; i++) { __coach.session.startPuzzle('castle-v1'); const t = performance.now(); await __coach.session.ask('What if I castle?'); o.push(performance.now() - t); await new Promise((r) => setTimeout(r, 60)); } return o; }, N));
  out['Typed question to engine-checked answer: "Can I take on e5?"'] = stat(await p.evaluate(async (n) => { const o = []; for (let i = 0; i < n; i++) { __coach.session.startPuzzle('castle-v1'); const t = performance.now(); await __coach.session.ask('Can I take on e5?'); o.push(performance.now() - t); } return o; }, N));
  out['Interruption to cancelled speech and cleared marks'] = stat(await p.evaluate(async (n) => { const o = []; for (let i = 0; i < n; i++) { const s = __coach.session; s.startPuzzle('castle-v1'); await s.ask('what if I take on e5?'); await new Promise((r) => setTimeout(r, 900)); const t = performance.now(); s.stop(); s.navigate('game'); o.push(performance.now() - t); } return o; }, 30)); }
const env = { cpu: os.cpus()[0].model, cores: os.cpus().length, node: process.version, browser: b.version(), date: new Date().toISOString().slice(0, 10) };
console.log(env); console.table(out); if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ env, out }, null, 1)); await b.close(); server.kill();
