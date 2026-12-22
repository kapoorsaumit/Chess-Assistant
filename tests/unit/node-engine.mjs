import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Engine } from '../../app/core/engine.js';
const dir = path.dirname(createRequire(import.meta.url).resolve('stockfish/package.json'));
export function realEngine() {
  const p = spawn(process.execPath, [path.join(dir, 'bin/stockfish-19-lite-single.js')]);
  let buf = '';
  const e = new Engine({ post: (l) => p.stdin.write(l + '\n'), listen: (fn) => p.stdout.on('data', (d) => { buf += d; const l = buf.split('\n'); buf = l.pop(); l.forEach((x) => fn(x.trim())); }) });
  return { engine: e, close: () => p.kill() };
}
