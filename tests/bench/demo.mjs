// Records one uncut run of the real app: node tests/bench/demo.mjs out_dir
import { chromium } from 'playwright-core';
import { spawn, execSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
const dir = process.argv[2]; mkdirSync(dir, { recursive: true });
const server = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT: 5196, COACH_PROVIDER: '' }, stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => server.kill());
await new Promise((r) => server.stdout.once('data', r));
const exe = process.env.CHROME || ['/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', '/usr/bin/google-chrome'].find(existsSync);
const b = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, size] of [['landscape', { width: 1280, height: 720 }], ['vertical', { width: 540, height: 960 }]]) {
  const c = await b.newContext({ viewport: size, deviceScaleFactor: 1 }), p = await c.newPage(), w = (ms) => p.waitForTimeout(ms);
  await p.addInitScript(() => { localStorage.setItem('chess-assistant.settings', '{"view":"2d","sound":false}'); addEventListener('DOMContentLoaded', () => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;z-index:99;width:26px;height:26px;margin:-13px;border-radius:50%;border:3px solid #fff;background:#fff5;pointer-events:none;left:50%;top:50%'; document.body.append(d); addEventListener('pointermove', (e) => { d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px'; }, true); }); });
  await p.goto('http://127.0.0.1:5196/try/castle'); await p.waitForFunction(() => document.documentElement.dataset.ready && __coach.engine.ready); const cdp = await c.newCDPSession(p), shots = []; cdp.on('Page.screencastFrame', (f) => { shots.push([f.metadata.timestamp, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); }); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90 });
  const sq = async (s) => { const r = await p.locator('#b2').boundingBox(); const x = r.x + (s.charCodeAt(0) - 96.5) * r.width / 8, y = r.y + (8.5 - s[1]) * r.height / 8; await p.mouse.move(x, y, { steps: 14 }); await w(120); await p.mouse.click(x, y); };
  await w(1300); await sq('f3'); await sq('e5'); await p.waitForFunction(() => __coach.session.quiz); await w(2200); await sq('e5'); await w(700); await sq('g2'); await w(2600);
  await p.locator('#text').pressSequentially('Wait, what if I castle instead?', { delay: 32 }); await p.keyboard.press('Enter'); await w(7000); await p.click('#togame'); await w(1200);
  await p.evaluate(() => __coach.session.startPuzzle('fork-v1')); await w(2500); await sq('e8'); await w(600); await sq('a8'); await w(6000);
  const log = await p.evaluate(() => __coach.session.log); if (name === 'landscape') writeFileSync(`${dir}/trace.json`, JSON.stringify({ commit: execSync('git rev-parse HEAD').toString().trim(), note: 'Uncut run of the real app. Sound was off; captions only.', events: log }, null, 1));
  await p.screenshot({ path: `${dir}/${name}.png` }); await cdp.send('Page.stopScreencast'); await c.close(); const tmp = `${dir}/frames-${name}`; mkdirSync(tmp, { recursive: true }); let list = ''; shots.forEach(([t, d], i) => { writeFileSync(`${tmp}/${i}.jpg`, Buffer.from(d, 'base64')); list += `file '${i}.jpg'\nduration ${Math.max(.001, (shots[i + 1]?.[0] ?? t + .5) - t).toFixed(4)}\n`; }); writeFileSync(`${tmp}/list.txt`, list);
  execSync(`ffmpeg -y -loglevel error -f concat -i "${tmp}/list.txt" -vf "scale=${size.width}:${size.height},fps=30" -c:v libx264 -crf 24 -pix_fmt yuv420p -movflags +faststart "${dir}/${name}.mp4"`); rmSync(tmp, { recursive: true }); console.log(name, shots.length, 'frames');
}
await b.close(); server.kill();
