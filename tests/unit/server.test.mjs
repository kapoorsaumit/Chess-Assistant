import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
test('the server survives hostile requests', { timeout: 20000 }, async () => {
  const PORT = 5186, p = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT, COACH_PROVIDER: '' }, stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    await new Promise((r) => p.stdout.once('data', r));
    const ask = (path, headers = {}, method = 'GET', body) => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port: PORT, path, headers, method }, (s) => { s.resume(); s.on('end', () => ok(s.statusCode)); }); r.on('error', no); r.end(body); });
    await ask('//'); await ask('/%'); await ask('///x:y@');
    assert.equal(await ask('/api/status', { host: 'evil.example' }), 403);
    assert.equal(await ask('/api/config', { origin: 'http://evil.example', 'content-type': 'application/json' }, 'POST', '{}'), 403);
    assert.equal(await ask('/api/coach', { origin: 'null', 'content-type': 'application/json' }, 'POST', '{}'), 403);
    assert.equal(await ask('/..%2f.env'), 403);
    assert.equal(await ask('/api/status'), 200);
  } finally { p.kill(); }
});
