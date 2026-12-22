import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, describe, load, parseReply } from '../../coach.mjs';

test('model settings: bad values are dropped, keys never reach the page', () => {
  const c = clean({ kind: 'openai', url: 'https://openrouter.ai/api/v1/', key: 'sk-secret', model: 'x/y:z', extra: 1 });
  assert.deepEqual(c, { kind: 'openai', url: 'https://openrouter.ai/api/v1', key: 'sk-secret', model: 'x/y:z' });
  const d = describe(c);
  assert.equal(JSON.stringify(d).includes('sk-secret'), false);
  assert.equal(d.hasKey, true); assert.equal(d.where, 'openrouter.ai');
  assert.equal(clean({ kind: 'rm -rf' }).kind, 'off');
  assert.equal(clean({ kind: 'cli', cli: 'bash' }).kind, 'off', 'only the three known programs can be run');
  assert.equal(clean({ kind: 'ollama', model: 'llama3; del *' }).model, undefined);
  assert.equal(clean({ kind: 'openai', url: 'file:///etc/passwd' }).url, undefined);
});

test('model settings from .env keep working', () => {
  assert.equal(load({ COACH_PROVIDER: 'local', COACH_MODEL: 'llama3.2:3b' }, 'missing.json').kind, 'ollama');
  assert.equal(load({ ANTHROPIC_API_KEY: 'k' }, 'missing.json').kind, 'anthropic');
  assert.equal(load({ COACH_CLI: 'codex' }, 'missing.json').kind, 'cli');
  assert.equal(load({}, 'missing.json').kind, 'off');
});

test('replies wrapped in other text are still read', () => {
  assert.deepEqual(parseReply('Sure! {"say":["Castle first."],"preview":["O-O"],"squares":[]}\nDone.').say, ['Castle first.']);
  assert.deepEqual(parseReply('```json\n{"say":["a"],"preview":[],"squares":["e5"]}\n```').squares, ['e5']);
  assert.throws(() => parseReply('no json here'));
  assert.throws(() => parseReply('{"answer":"not the right shape"}'));
});
