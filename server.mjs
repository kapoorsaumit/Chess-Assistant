// Serves the built app, the optional coaching model and a cached opening explorer. Keys never leave this process.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from './coach.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, 'dist'), envFile = path.join(here, '.env'), saved = path.join(here, '.coach.json');
if (existsSync(envFile)) for (const l of readFileSync(envFile, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/); if (m && m[2] && !(m[1] in process.env)) process.env[m[1]] = m[2]; }
const E = process.env, PORT = +(E.PORT || 5173), HOST = E.HOST || '127.0.0.1', LOCAL = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
const OWN = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i;
let cfg = M.load(E, saved);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml' };
const TITLES = { 'castle-v1': 'Is the e5 pawn free?', 'fork-v1': 'One knight, two targets', 'mate-v1': 'Nowhere to run' };
const SAMPLE = { message: 'In one sentence, why castle early?', level: 1, conversation: [], facts: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', legal: 20 } };

const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
const sameOrigin = (req) => !req.headers.origin || (URL.canParse(req.headers.origin) && new URL(req.headers.origin).host === req.headers.host);
const fromHere = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
async function body(req, max) { let raw = ''; for await (const c of req) { raw += c; if (raw.length > max) throw Object.assign(new Error('too long'), { code: 413 }); } return JSON.parse(raw || '{}'); }

// Lichess opening explorer: masters for everyone; the Lichess-players database needs LICHESS_TOKEN.
// Lichess asks for one request at a time and a pause after 429, so requests queue and results are cached.
const book = new Map(); let bookBusy = Promise.resolve(), bookPauseUntil = 0;
async function explore(fen) {
  if (book.has(fen)) return book.get(fen);
  const run = bookBusy.then(async () => {
    if (Date.now() < bookPauseUntil) throw Object.assign(new Error('Lichess asked us to wait'), { code: 503 });
    const get = async (db) => { const r = await fetch(`https://explorer.lichess.ovh/${db}?fen=${encodeURIComponent(fen)}&moves=8&topGames=0&recentGames=0${db === 'lichess' ? '&ratings=1600,1800,2000,2200,2500&speeds=rapid,classical' : ''}`, { headers: db === 'lichess' ? { authorization: `Bearer ${E.LICHESS_TOKEN}` } : {}, signal: AbortSignal.timeout(8000) }); if (r.status === 429) { bookPauseUntil = Date.now() + 60000; throw Object.assign(new Error('Lichess asked us to wait'), { code: 503 }); } if (!r.ok) throw Object.assign(new Error(`explorer returned ${r.status}`), { code: 502 }); return r.json(); };
    let d = await get('masters'), label = 'master';
    if (E.LICHESS_TOKEN && d.white + d.draws + d.black < 50) { d = await get('lichess'); label = 'Lichess rapid and classical'; }
    const o = { label, white: d.white, draws: d.draws, black: d.black, opening: d.opening || null, moves: d.moves.map((m) => ({ san: m.san, white: m.white, draws: m.draws, black: m.black })) };
    if (book.size > 3000) book.delete(book.keys().next().value); book.set(fen, o); return o;
  });
  bookBusy = run.catch(() => {}); return run;
}

let active = 0;
http.createServer(async (req, res) => {
  res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer');
  let url; try { url = new URL(`http://x${req.url.startsWith('/') ? '' : '/'}${req.url}`); } catch { return json(res, 400, { error: 'bad address' }); }
  // a web page that points its own domain at this computer must not reach the app
  if (LOCAL && !OWN.test(req.headers.host || '')) return json(res, 403, { error: 'not allowed' });
  try {
    if (url.pathname === '/api/status') { const [clis, ollama] = await Promise.all([M.installedClis(), M.ollamaModels(AbortSignal.timeout(800))]); return json(res, 200, { ...M.describe(cfg), clis, ollama, configurable: LOCAL }); }
    if (url.pathname.startsWith('/api/') && req.method === 'POST' && (!/json/.test(req.headers['content-type'] || '') || !sameOrigin(req))) return json(res, 403, { error: 'not allowed' });
    if (url.pathname === '/api/config' && req.method === 'POST') {
      if (!LOCAL || !fromHere(req)) return json(res, 403, { error: 'Settings can only be changed on the computer running the app.' });
      const b = await body(req, 4000), next = M.withKey(b, cfg);
      M.save(saved, next); cfg = next; return json(res, 200, M.describe(cfg));
    }
    if (url.pathname === '/api/ollama/pull' && req.method === 'POST') {
      if (!LOCAL || !fromHere(req)) return json(res, 403, { error: 'not allowed' });
      const { model } = await body(req, 500); if (typeof model !== 'string' || !/^[\w.:/-]{1,80}$/.test(model)) return json(res, 400, { error: 'That model name is not valid.' });
      const ac = new AbortController(); res.on('close', () => ac.abort());
      const r = await fetch(`${M.OLLAMA}/api/pull`, { method: 'POST', signal: ac.signal, body: JSON.stringify({ model, stream: true }) }).catch(() => null);
      if (!r?.ok) return json(res, 502, { error: 'Ollama is not running.' });
      res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' });
      for await (const c of r.body) res.write(c); return res.end();
    }
    if ((url.pathname === '/api/coach' || url.pathname === '/api/coach/test') && req.method === 'POST') {
      if (cfg.kind === 'off') return json(res, 503, { error: 'no model chosen' });
      if (active >= 4) return json(res, 429, { error: 'busy' });
      const b = url.pathname === '/api/coach' ? await body(req, 20000) : SAMPLE;
      const ac = new AbortController(), timer = setTimeout(() => ac.abort(), (cfg.cli === 'opencode' && cfg.kind === 'cli' ? 300000 : { cli: 90000, ollama: 60000 }[cfg.kind]) || 20000); res.on('close', () => ac.abort()); active++;
      try { return json(res, 200, M.parseReply(await M.ask(cfg, b, ac.signal))); } catch (e) { console.error('coach:', e.message); if (!res.destroyed) json(res, 502, { error: url.pathname.endsWith('test') ? e.message : 'The coaching model did not answer.' }); return; } finally { clearTimeout(timer); active--; }
    }
    if (url.pathname === '/api/explorer') {
      const fen = url.searchParams.get('fen') || ''; if (!/^[1-8pnbrqkPNBRQK/]{15,90} [wb] [KQkq-]{1,4} [a-h1-8-]{1,2} \d{1,3} \d{1,4}$/.test(fen)) return json(res, 400, { error: 'bad position' });
      return json(res, 200, await explore(fen));
    }
  } catch (e) { return json(res, e.code >= 400 && e.code < 600 ? e.code : 400, { error: e.message }); }
  let file; try { file = path.normalize(path.join(root, decodeURIComponent(url.pathname))); } catch { return json(res, 400, { error: 'bad path' }); }
  if (file !== root && !file.startsWith(root + path.sep)) return json(res, 403, { error: 'not allowed' });
  if (!path.extname(file)) file = path.join(root, 'index.html');
  try {
    let data = await readFile(file);
    if (file.endsWith('index.html')) { const id = url.pathname === '/try/castle' ? 'castle-v1' : url.pathname.match(/^\/p\/([\w-]+)$/)?.[1]; if (TITLES[id]) data = data.toString().replace(/<title>.*?<\/title>/, `<title>${TITLES[id]} | Chess Assistant</title>`).replace(/(property="og:title" content=")[^"]*/, `$1${TITLES[id]}`); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' }); res.end(data);
  } catch { json(res, 404, { error: 'not found' }); }
}).listen(PORT, HOST, () => { const d = M.describe(cfg); console.log(`Chess Assistant: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/try/castle  (${d.coach ? `coach: ${d.where}` : 'free local coaching'})`); });
