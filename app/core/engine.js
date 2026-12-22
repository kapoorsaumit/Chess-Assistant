// Stockfish over UCI. One search at a time; a new request cancels the old one.
export class Engine {
  /** port: { post(line), listen(fn) } */
  constructor(port) {
    this.port = port; this.job = null; this.queue = Promise.resolve(); this.ready = false; this.failed = false;
    this.boot = new Promise((ok, no) => { this.booted = ok; this.broken = no; });
    this.boot.catch(() => {});
    port.listen((l) => this.#line(l));
    port.post('uci');
    this.timer = setTimeout(() => this.fail('The engine did not start.'), 20000);
  }

  fail(why) { if (this.ready && !this.job) { this.failed = true; } this.failed = true; clearTimeout(this.timer); this.broken(new Error(why)); this.job?.end(null); }

  #line(l) {
    if (l === 'uciok') { this.port.post('isready'); return; }
    if (l === 'readyok') { this.ready = true; clearTimeout(this.timer); this.booted(); return; }
    const j = this.job;
    if (!j) return;
    if (l.startsWith('info') && / pv /.test(l) && !/bound/.test(l)) {
      const g = (re) => l.match(re)?.[1];
      j.lines[+(g(/ multipv (\d+)/) || 1) - 1] = { depth: +g(/ depth (\d+)/), cp: g(/ score cp (-?\d+)/) && +g(/ score cp (-?\d+)/), mate: g(/ score mate (-?\d+)/) && +g(/ score mate (-?\d+)/), pv: g(/ pv (.+)$/).trim().split(' ') };
    } else if (l.startsWith('bestmove')) { const mv = l.split(' ')[1]; j.end(mv === '(none)' ? null : { move: mv, lines: j.lines, ...j.lines[0] }); }
  }

  /** Scores are from the side to move. Resolves null when cancelled or unavailable. */
  search(fen, { depth = 13, multipv = 1, skill = 20, signal } = {}) {
    if (this.job) { this.job.cancelled = true; this.port.post('stop'); }
    const run = async () => {
      if (signal?.aborted || this.failed) return null;
      try { await this.boot; } catch { return null; }
      if (signal?.aborted || this.failed) return null;
      return new Promise((ok) => {
        const abort = () => { job.cancelled = true; this.port.post('stop'); };
        const guard = setTimeout(abort, 15000);
        const job = { lines: [], end: (r) => { clearTimeout(guard); signal?.removeEventListener('abort', abort); if (this.job === job) this.job = null; ok(job.cancelled || signal?.aborted ? null : r); } };
        this.job = job;
        signal?.addEventListener('abort', abort);
        this.port.post(`setoption name MultiPV value ${multipv}`);
        this.port.post(`setoption name Skill Level value ${skill}`);
        this.port.post(`position fen ${fen}`);
        this.port.post(`go depth ${depth}`);
      });
    };
    return (this.queue = this.queue.then(run, run));
  }
}

export function workerPort(url) {
  const w = new Worker(url);
  const port = { post: (l) => w.postMessage(l), listen: (fn) => { w.onmessage = (e) => String(e.data?.data ?? e.data).split('\n').forEach((x) => fn(x.trim())); }, onerror: null, close: () => w.terminate() };
  w.onerror = (e) => { e.preventDefault?.(); port.onerror?.(e); };
  return port;
}

/** White's view, in words a beginner understands. */
export function evalWords(line, turn) {
  if (!line) return null;
  const s = turn === 'w' ? 1 : -1;
  if (line.mate !== undefined) return line.mate === 0 ? 'It is checkmate' : `${line.mate * s > 0 ? 'White' : 'Black'} can force checkmate in ${Math.abs(line.mate)}`;
  const cp = line.cp * s, a = Math.abs(cp), who = cp > 0 ? 'White' : 'Black';
  return a < 40 ? 'The position is about equal' : a < 120 ? `${who} is slightly better` : a < 300 ? `${who} is clearly better` : `${who} is winning`;
}
