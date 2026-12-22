// Real-device checks for docs/MANUAL-TESTS.md rows S1-S5 and G1-G3, in a VISIBLE Chrome window.
// Uses the laptop's real speakers, microphone and graphics card: it will speak out loud and listen.
// Sound timing is measured acoustically: a second microphone stream (echo cancellation off) hears the speakers.
// The spoken question for S3 is made by the Windows voice (System.Speech) and played through the speakers.
// Usage: node tests/bench/audio.mjs [out_dir]
import { chromium } from 'playwright-core';
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PORT = 5193, U = `http://127.0.0.1:${PORT}/try/castle`, OUT = process.argv[2] || path.join(tmpdir(), 'chess-audio'); mkdirSync(OUT, { recursive: true });
const exe = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', N = +(process.env.N || 30);
const server = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT, COACH_PROVIDER: '' }, stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => server.kill());
await new Promise((r) => server.stdout.once('data', r));
const stat = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? `median ${s[s.length >> 1].toFixed(0)} ms, p95 ${s[Math.min(s.length - 1, Math.ceil(s.length * .95) - 1)].toFixed(0)} ms, n=${s.length}${s.length < a.length ? ` (${a.length - s.length} not detected)` : ''}` : `not detected in ${a.length} trials`; };
const res = {}, ONLY = process.env.ONLY, run = (k) => !ONLY || ONLY.split(',').includes(k);

// speech events and a microphone level meter, installed before the app loads
const HOOKS = () => {
  const A = (globalThis.__aud = { ev: [], lv: [] }), sp = speechSynthesis.speak.bind(speechSynthesis);
  speechSynthesis.speak = (u) => { const at = performance.now(); A.ev.push(['speak', at]); for (const k of ['start', 'end', 'error']) u.addEventListener(k, (e) => A.ev.push([k, performance.now(), e.error, at])); sp(u); };
  A.meter = async () => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }), ac = new AudioContext(), an = ac.createAnalyser();
    an.fftSize = 256; ac.createMediaStreamSource(s).connect(an); const b = new Float32Array(256);
    A.iv = setInterval(() => { an.getFloatTimeDomainData(b); let r = 0; for (const v of b) r += v * v; A.lv.push([performance.now(), Math.sqrt(r / b.length)]); if (A.lv.length > 40000) A.lv.splice(0, 20000); }, 4);
  };
  // first time after t that the level is above thr (sound starts), or stays below thr for 120 ms (sound stops)
  A.onset = (t, thr) => A.lv.find(([x, v]) => x > t && v > thr)?.[0];
  A.quiet = (t, thr) => { let q = null; for (const [x, v] of A.lv) { if (x < t) continue; if (v > thr) q = null; else if (q == null) q = x; else if (x - q >= 120) return q; } return null; };
};

// S3: a spoken question through the speakers into the real microphone and Chrome's recognition
const wav = path.join(OUT, 'castle.wav');
if (!existsSync(wav)) execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.Rate = -1; $s.SetOutputToWaveFile('${wav}'); $s.Speak('What if I castle?'); $s.Dispose()`]);
// FAKEMIC=1 feeds that WAV to Chrome as the microphone (real speech recognition, no microphone hardware)
const FAKE = process.env.FAKEMIC ? ['--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`] : [];
const b = await chromium.launch({ executablePath: exe, headless: false, args: [...FAKE, '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['microphone'], ...(process.env.LOCALE ? { locale: process.env.LOCALE } : {}) });
const p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
await p.addInitScript(HOOKS);
await p.addInitScript(() => { if (!localStorage.getItem('audio-test')) { localStorage.setItem('audio-test', 1); localStorage.setItem('chess-assistant.settings', '{"view":"2d","sound":true}'); } });
await p.goto(U); await p.waitForFunction(() => document.documentElement.dataset.ready && __coach.engine?.ready, null, { timeout: 30000 });
const voiceName = await p.evaluate(() => { const v = __coach.voice.voice(); return v ? `${v.name} (${v.lang}${v.localService ? ', local' : ', online'})` : 'none'; });
await p.evaluate(() => __aud.meter()); await p.waitForTimeout(1500);
// background level: 99th percentile of 1.5 s of room sound
const thr = await p.evaluate(() => { const v = __aud.lv.map((x) => x[1]).sort((a, b) => a - b); const p99 = v[Math.floor(v.length * .99)]; return Math.max(p99 * 3, 0.004); });
const ask = (q) => p.evaluate((q) => { const t = performance.now(); document.getElementById('text').value = q; document.getElementById('ask').requestSubmit(); return t; }, q);
const reset = () => p.evaluate(() => { __coach.session.stop(); __coach.session.startPuzzle('castle-v1'); });

// S1: question to first sound; S2: Stop button to silence, and a new question to the old speech ending
if (run('S1')) {
  const first = [], firstEv = [], stopQuiet = [], stopEv = [], bargeEv = [];
  for (let i = 0; i < N; i++) {
    await reset(); await p.waitForTimeout(700);
    const t0 = await ask('Can I take on e5?');
    await p.waitForFunction((t) => __aud.ev.some(([k, x]) => k === 'start' && x > t), t0, { timeout: 4000 }).catch(() => {});
    await p.waitForTimeout(900);
    const r = await p.evaluate(([t, h]) => ({ ev: __aud.ev.find(([k, x]) => k === 'start' && x > t)?.[1] - t, snd: __aud.onset(t, h) - t }), [t0, thr]);
    firstEv.push(Number.isFinite(r.ev) ? r.ev : null); first.push(Number.isFinite(r.snd) ? r.snd : null);
    if (i % 2 === 0) { // interrupt with the Stop button
      const t1 = await p.evaluate(() => { const t = performance.now(); (document.getElementById('stop').hidden ? __coach.session : document.getElementById('stop')).click?.() ?? __coach.session.stop(); return t; });
      await p.waitForTimeout(700);
      const s = await p.evaluate(([t, h]) => ({ q: __aud.quiet(t, h) - t, e: __aud.ev.find(([k, x]) => (k === 'end' || k === 'error') && x > t)?.[1] - t }), [t1, thr]);
      stopQuiet.push(Number.isFinite(s.q) ? s.q : null); stopEv.push(Number.isFinite(s.e) ? s.e : null);
    } else { // interrupt by asking something new
      const t1 = await ask('What if I castle?'); await p.waitForTimeout(600);
      const e = await p.evaluate((t) => __aud.ev.find(([k, x]) => (k === 'end' || k === 'error') && x > t)?.[1] - t, t1);
      bargeEv.push(Number.isFinite(e) ? e : null);
    }
  }
  res['S1 question to first sound from the speakers (acoustic)'] = stat(first);
  res['S1 question to speech start event'] = stat(firstEv);
  res['S2 Stop button to silence (acoustic)'] = stat(stopQuiet);
  res['S2 Stop button to speech end event'] = stat(stopEv);
  res['S2 new question to old speech end event'] = stat(bargeEv);
}

const play = () => execFileSync('powershell', ['-NoProfile', '-Command', `(New-Object Media.SoundPlayer '${wav}').PlaySync()`]);
if (run('S3')) {
  const heard = [], shown = []; let understood = 0;
  for (let i = 0; i < 5; i++) {
    await reset(); await p.waitForTimeout(1200); await p.evaluate(() => __coach.session.stop());
    await p.click('#mic'); await p.locator('text=Turn on microphone').click({ timeout: 1500 }).catch(() => {});
    await p.waitForTimeout(900); if (!FAKE.length) play();
    const got = await p.waitForFunction(() => [...document.querySelectorAll('#log .learner')].at(-1)?.textContent || '', null, { timeout: 8000 }).then((h) => h.jsonValue(), () => '');
    await p.waitForTimeout(1500);
    const tried = await p.waitForFunction(() => __coach.session.tree.get().san === 'O-O' || /O-O/.test(document.getElementById('status').textContent), null, { timeout: 4000 }).then(() => true, () => false);
    if (!tried) shown.push(await p.evaluate(() => `status: ${document.getElementById('status').textContent}; coach: ${[...document.querySelectorAll('#log .coach')].at(-1)?.textContent.slice(0, 90)}`));
    heard.push(got || '(nothing)'); if (/castl/i.test(got) && tried) understood++;
    await p.evaluate(() => { if (document.getElementById('mic').getAttribute('aria-pressed') === 'true') document.getElementById('mic').click(); });
  }
  res['S3 spoken "What if I castle?" understood and shown as O-O'] = `${understood}/5; heard: ${heard.join(' | ')}${shown.length ? `; shown instead: ${shown[0]}` : ''}`;
}

// S4: hands-free listening while the coach speaks from the speakers
if (run('S4')) {
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('chess-assistant.settings')); s.handsFree = true; localStorage.setItem('chess-assistant.settings', JSON.stringify(s)); });
  await p.reload(); await p.waitForFunction(() => document.documentElement.dataset.ready && __coach.engine?.ready); await p.evaluate(() => __aud.meter());
  await p.click('#mic'); await p.locator('text=Turn on microphone').click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(1000);
  let selfHeard = 0, cut = 0;
  for (let i = 0; i < 5; i++) {
    await reset(); await p.waitForTimeout(800);
    const before = await p.evaluate(() => document.querySelectorAll('#log .learner').length);
    const t0 = await ask('Can I take on e5?'); await p.waitForTimeout(6000);
    const r = await p.evaluate(([t, n]) => ({ kinds: __coach.session.log.filter((e) => e.at > t - 50).map((e) => e.kind + (e.kind === 'say' ? '' : ':' + String(e.detail).slice(0, 30))).join(' > '), extra: document.querySelectorAll('#log .learner').length - n - 1, cut: __aud.ev.filter(([k, x, e, at]) => k === 'error' && at > t && /interrupt|cancel/.test(e || '')).length }), [t0, before]);
    if (r.extra > 0) selfHeard++; if (r.cut > 0) cut++; if (i === 0) console.log('S4 trace:', r.kinds);
  }
  await p.click('#mic').catch(() => {});
  res['S4 hands-free, laptop speakers: answers where the coach heard itself'] = `${selfHeard}/5 (speech cut short in ${cut}/5)`;
}

// S5: microphone permission denied
if (run('S5')) {
  const b2 = await chromium.launch({ executablePath: exe, headless: false, args: ['--deny-permission-prompts'] });
  const q = await (await b2.newContext()).newPage(); await q.goto(U); await q.waitForFunction(() => document.documentElement.dataset.ready);
  await q.click('#mic'); await q.locator('text=Turn on microphone').click({ timeout: 1500 }).catch(() => {});
  const msg = await q.waitForFunction(() => [...document.querySelectorAll('#log .coach')].map((e) => e.textContent).find((t) => /microphone|type instead/i.test(t)) || '', null, { timeout: 8000 }).then((h) => h.jsonValue(), () => '');
  await q.fill('#text', 'What if I castle?'); await q.press('#text', 'Enter'); await q.waitForTimeout(1500);
  const typed = await q.evaluate(() => /O-O/.test(document.getElementById('status').textContent) || __coach.session.tree.get().san === 'O-O');
  res['S5 microphone denied'] = `message: "${msg || 'NONE'}"; typing still works: ${typed}`;
  await b2.close();
}

// G1-G3: 3D on the real graphics card
if (run('G')) {
  const g = await ctx.newPage(); await g.addInitScript(() => localStorage.setItem('chess-assistant.settings', '{"view":"auto","sound":false}'));
  await g.goto(U); await g.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 30000 });
  const chose = await g.evaluate(() => ({ view: document.documentElement.dataset.ready, cost: __coach.boards['3d']?.cost?.(), renderer: (() => { const c = document.createElement('canvas').getContext('webgl'), e = c?.getExtension('WEBGL_debug_renderer_info'); return c && e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })() }));
  if (chose.view !== '3d') { await g.click('#view'); await g.waitForTimeout(1500); }
  await g.screenshot({ path: path.join(OUT, 'g1-3d.png') });
  await g.evaluate(() => { __coach.session.startFree(); __coach.timings.move.length = 0; }); await g.waitForTimeout(800);
  const at = (s) => g.evaluate((x) => __coach.boards['3d'].screen(x), s);
  for (const m of ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3', 'f8c5', 'c2c3', 'd7d6']) { for (const s of [m.slice(0, 2), m.slice(2)]) { const { x, y } = await at(s); await g.mouse.click(x, y); await g.waitForTimeout(120); } await g.waitForTimeout(500); }
  const moved = await g.evaluate(() => ({ n: __coach.session.tree.path().length - 1, t: __coach.timings.move.slice() }));
  await g.screenshot({ path: path.join(OUT, 'g2-after-10-moves.png') });
  const shapes = [];
  for (const [w, h] of [[700, 900], [1600, 900], [1280, 800]]) { await g.setViewportSize({ width: w, height: h }); await g.waitForTimeout(700); shapes.push(await g.evaluate(() => { const c = document.querySelector('#b3 canvas'); if (!c) return 'no canvas'; const r = c.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)} css, buffer ${c.width}x${c.height}, ratio ${(r.width / r.height).toFixed(3)} vs ${(c.width / c.height).toFixed(3)}`; })); await g.screenshot({ path: path.join(OUT, `g3-${w}x${h}.png`) }); }
  await g.click('#flip'); await g.waitForTimeout(900); await g.screenshot({ path: path.join(OUT, 'g3-flipped.png') });
  res['G1 3D'] = `app chose ${chose.view} on its own (cost ${chose.cost?.toFixed?.(1)}), renderer ${chose.renderer}`;
  res['G2 10 moves by clicking the 3D board'] = `${moved.n}/10 moves made; click to updated board: ${stat(moved.t)}`;
  res['G3 resize and flip'] = shapes.join(' | ') + ' (screenshots to check by eye)';
}

console.log(`browser language: ${await p.evaluate(() => navigator.language)}; voice: ${voiceName}; sound threshold ${thr.toFixed(4)}`);
for (const [k, v] of Object.entries(res)) console.log(`${k}: ${v}`);
console.log('page errors:', errors.length ? errors : 'none', `\nScreenshots in ${OUT}`);
await b.close(); server.kill();
