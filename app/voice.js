// Speech out and in, using the browser. Captions always work, with or without sound.
import { normalise } from './core/intent.js';

export class Voice {
  constructor({ onSegment, onState }) {
    this.onSegment = onSegment; this.onState = onState; this.muted = false; this.job = 0; this.saying = '';
    this.synth = globalThis.speechSynthesis; this.Rec = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  }
  get canListen() { return !!this.Rec; }
  voice() { const v = this.synth?.getVoices() || []; return v.find((x) => /en[-_](GB|US|IN)/.test(x.lang) && x.localService && /natural|google|samantha|daniel|aria/i.test(x.name)) || v.find((x) => /^en/.test(x.lang) && x.localService) || v.find((x) => /^en/.test(x.lang)); }

  /** Plays segments in order. onSegment(seg) returns false when the segment is out of date. */
  async speak(segs) {
    const id = ++this.job;
    for (const s of segs) {
      if (id !== this.job) return;
      this.saying = s.speech;
      const quiet = this.muted || !this.synth || !this.voice();
      const ok = quiet ? this.onSegment(s) !== false && await wait(Math.min(4200, 500 + s.speech.length * 34), () => id === this.job) : await this.#utter(s, id);
      if (ok === false) break;
    }
    if (id === this.job) { this.saying = ''; this.onState('ready'); }
  }
  #utter(s, id) {
    return new Promise((ok) => {
      const u = (this.u = new SpeechSynthesisUtterance(s.speech)); u.voice = this.voice(); u.rate = 1.04;
      let started = false;
      const begin = () => { if (started) return; started = true; if (id !== this.job) { ok(false); return; } this.onState('speaking'); if (this.onSegment(s) === false) { this.synth.cancel(); ok(false); } };
      const dog = setTimeout(() => { begin(); }, 900), end = setTimeout(() => { this.synth.cancel(); ok(true); }, 3000 + s.speech.length * 120);
      u.onstart = begin; u.onend = u.onerror = () => { clearTimeout(dog); clearTimeout(end); begin(); ok(id === this.job); };
      this.stopNow = () => { clearTimeout(dog); clearTimeout(end); ok(false); };
      this.synth.speak(u);
    });
  }
  silence() { this.job++; this.saying = ''; this.synth?.cancel(); this.stopNow?.(); this.stopNow = null; }

  /** True when the microphone probably heard the coach, not the learner. */
  isEcho(text) {
    if (!this.saying) return false;
    const a = normalise(text).trim().split(' '), b = new Set(normalise(this.saying.replace(/[.,]/g, '')).trim().split(' '));
    return a.filter((w) => b.has(w)).length / a.length >= .7;
  }
  listen({ handsFree = false, onPartial, onFinal, onEnd, onError, onBarge }) {
    this.stopListening();
    const r = (this.rec = new this.Rec()); r.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-US'; r.interimResults = true; r.continuous = handsFree;
    let err = null;
    r.onresult = (e) => {
      const x = e.results[e.results.length - 1], text = x[0].transcript.trim();
      if (!text || this.isEcho(text)) return;
      if (this.saying && (x.isFinal || text.split(' ').length > 1)) onBarge?.();
      x.isFinal ? onFinal(text) : onPartial(text);
    };
    r.onerror = (e) => { err = e.error; if (!(handsFree && err === 'no-speech')) onError(err); };
    r.onend = () => { if (handsFree && this.rec === r && !['not-allowed', 'service-not-allowed', 'audio-capture', 'network'].includes(err)) { try { r.start(); return; } catch { /* already gone */ } } if (this.rec === r) this.rec = null; onEnd(); };
    r.start();
  }
  stopListening() { const r = this.rec; this.rec = null; try { r?.stop(); } catch { /* not running */ } }
}
const wait = (ms, live) => new Promise((ok) => { const t = performance.now(), f = () => { if (!live()) ok(false); else if (performance.now() - t >= ms) ok(true); else setTimeout(f, 40); }; f(); });
