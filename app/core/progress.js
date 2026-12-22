// Learning history. Stays in this browser.
export class Progress {
  constructor(store = globalThis.localStorage, key = 'chess-assistant.progress') { this.store = store; this.key = key; this.load(); }
  load() { try { this.data = JSON.parse(this.store.getItem(this.key)) || {}; } catch { this.data = {}; } this.data = { items: {}, tags: {}, ...this.data }; }
  save() { try { this.store.setItem(this.key, JSON.stringify(this.data)); } catch { /* storage is off: keep going */ } }
  #item(id) { return (this.data.items[id] ||= { tries: 0, solved: 0, alone: 0, missed: 0 }); }
  #tag(tag) { return (this.data.tags[tag] ||= { missed: 0, alone: 0 }); }
  start(id) { this.#item(id).tries++; this.save(); }
  miss(id, tag) { this.#item(id).missed++; if (tag) this.#tag(tag).missed++; this.save(); }
  finish(id, { solved, clean, tag }) { const i = this.#item(id); if (solved) i.solved++; if (clean) { i.alone++; if (tag) this.#tag(tag).alone++; } else if (tag) this.#tag(tag).missed++; this.save(); }
  /** The habit missed most often compared with solved alone. */
  weakest() { return Object.entries(this.data.tags).map(([tag, t]) => [tag, t.missed - t.alone]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; }
  clear() { this.data = { items: {}, tags: {} }; try { this.store.removeItem(this.key); } catch { /* ignore */ } }
}
