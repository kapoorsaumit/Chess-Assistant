// Works out which pieces slide, vanish or appear between two positions.
export function parseFen(fen) {
  const map = new Map();
  fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += +ch; else { map.set('abcdefgh'[f] + (8 - r), (ch === ch.toLowerCase() ? 'b' : 'w') + ch.toLowerCase()); f++; } } });
  return map;
}
const dist = (a, b) => Math.hypot(a.charCodeAt(0) - b.charCodeAt(0), a[1] - b[1]);
/** live: Map square -> { kind, ... }. Returns { stay, slide:[[from,to]], gone:[sq], add:[[sq,kind]] }. */
export function diff(live, next) {
  const free = [...live].filter(([s, p]) => next.get(s) !== p.kind).map(([s, p]) => [s, p.kind]);
  const need = [...next].filter(([s, k]) => live.get(s)?.kind !== k);
  const slide = [], add = [];
  for (const [s, k] of need) {
    const c = free.filter((x) => x[1] === k).sort((a, b) => dist(a[0], s) - dist(b[0], s))[0];
    if (c) { free.splice(free.indexOf(c), 1); slide.push([c[0], s]); } else add.push([s, k]);
  }
  return { slide, add, gone: free.map((x) => x[0]) };
}
