import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { diff, parseFen } from './diff.js';

const COLOR = { threat: 0xff5a3c, safe: 0x46c9bd, candidate: 0xf0b848, sel: 0xf0b848, last: 0xd9a94e, cursor: 0xffffff };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('still');

function woodTexture(dark, light, seed) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const L = (x + y) % 2 === 0, base = L ? light : dark, X = x * 128, Y = y * 128, k = (r() - .5) * 14;
    g.save(); g.beginPath(); g.rect(X, Y, 128, 128); g.clip();
    g.fillStyle = `rgb(${base.map((v) => v + k).join()})`; g.fillRect(X, Y, 128, 128);
    for (let i = 0; i < 46; i++) { const a = X + r() * 128, w = 1 + r() * 5; g.strokeStyle = L ? `rgba(120,78,40,${.03 + r() * .13})` : `rgba(${r() > .5 ? '18,8,4' : '150,90,54'},${.04 + r() * .15})`; g.lineWidth = w; g.beginPath(); g.moveTo(a, Y); g.bezierCurveTo(a + (r() - .5) * 22, Y + 42, a + (r() - .5) * 22, Y + 86, a + (r() - .5) * 10, Y + 128); g.stroke(); }
    g.strokeStyle = 'rgba(15,7,4,.55)'; g.lineWidth = 1.5; g.strokeRect(X, Y, 128, 128); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function grain(mat, amount) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWood;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWood = position + modelMatrix[3].xzy * .37;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWood;
float wh(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}
float wn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float wg = wn(vWood*vec3(16.,1.6,16.))*.65 + wn(vWood*vec3(48.,5.,48.))*.35;
diffuseColor.rgb *= 1. + (wg-.5)*${amount.toFixed(2)};`);
  };
  return mat;
}

export class Board3D {
  static async create(el) { const b = new Board3D(el); await b.load(); return b; }
  constructor(el) {
    this.el = el; this.live = new Map(); this.white = true; this.anim = []; this.frames = [];
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    el.append(r.domElement);
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.onlost?.(); });
    const S = this.scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r);
    S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .5;
    const key = new THREE.DirectionalLight(0xffe2bd, 2.7); key.position.set(-6, 9, 3.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -.0004; key.shadow.normalBias = .02;
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 22 }); S.add(key);
    const rim = new THREE.DirectionalLight(0xbfd4ff, 1.1); rim.position.set(6, 5, -7); S.add(rim);
    this.cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
    const top = new THREE.Mesh(new THREE.BoxGeometry(8, .12, 8), new THREE.MeshPhysicalMaterial({ map: woodTexture([84, 47, 28], [205, 169, 122], 9), roughness: .42, clearcoat: .3, clearcoatRoughness: .3 }));
    top.position.y = -.06; top.receiveShadow = true; S.add(top);
    const fm = grain(new THREE.MeshPhysicalMaterial({ color: 0x3a1f13, roughness: .38, clearcoat: .4, clearcoatRoughness: .25 }), .12);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(9.1, .22, 9.1), fm); frame.position.y = -.135; frame.receiveShadow = frame.castShadow = true; S.add(frame);
    this.labels = new THREE.Group(); S.add(this.labels); this.marks = new THREE.Group(); S.add(this.marks);
    this.mats = { w: grain(new THREE.MeshPhysicalMaterial({ color: 0xc9ab7c, roughness: .4, clearcoat: .35, clearcoatRoughness: .25, sheen: .2 }), .2), b: grain(new THREE.MeshPhysicalMaterial({ color: 0x4a281a, roughness: .3, clearcoat: .55, clearcoatRoughness: .2 }), .8) };
    this.ray = new THREE.Raycaster();
    new ResizeObserver(() => this.resize()).observe(el);
  }
  async load() { const g = await new GLTFLoader().loadAsync('/assets/pieces.glb'); this.geo = {}; g.scene.traverse((o) => { if (o.isMesh) this.geo[o.name[0]] = o.geometry; }); this.coords(); this.resize(); }
  pos(s) { return new THREE.Vector3(s.charCodeAt(0) - 100.5, 0, 4.5 - s[1]); }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(w, h, false);
    const c = this.cam; c.aspect = w / h; const up = w / h < 1.15 ? 1.12 : .98, sg = this.white ? 1 : -1;
    // step back until the whole board fits
    for (let d = 9; d < 40; d += .25) { c.position.set(0, Math.sin(up) * d, Math.cos(up) * d * sg); c.lookAt(0, .1, .12 * sg); c.updateProjectionMatrix(); c.updateMatrixWorld(); if ([[-4.6, 0, 4.6], [4.6, 0, 4.6], [-4.6, 0, -4.6], [4.6, 0, -4.6], [-3.5, 1.9, -3.5 * sg], [0, 1.9, -3.5 * sg]].every((p) => { const v = new THREE.Vector3(...p).project(c); return Math.abs(v.x) < .985 && Math.abs(v.y) < .985; })) break; }
    this.wake();
  }
  orient(white) { this.white = white; this.live.forEach((p) => this.turn(p)); this.coords(); this.resize(); }
  coords() {
    this.labels.clear(); const sg = this.white ? 1 : -1;
    const lab = (ch, x, z) => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#e8cf9c'; g.font = '600 66px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 48, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(.46, .46), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.rotation.set(-Math.PI / 2, 0, sg > 0 ? 0 : Math.PI); m.position.set(x, -.018, z); this.labels.add(m); };
    for (let i = 0; i < 8; i++) { lab('abcdefgh'[i], i - 3.5, 4.28 * sg); lab(String(i + 1), -4.28 * sg, 3.5 - i); }
  }
  turn(p) { const n = p.kind[1] === 'n'; p.mesh.rotation.y = (p.kind[0] === 'w' ? 0 : Math.PI) + (n ? (p.kind[0] === 'w' ? -.75 : .75) : 0); }
  update(state) {
    this.state = state;
    const next = parseFen(state.fen), d = diff(this.live, next), now = performance.now(), ms = still() ? 0 : 230;
    for (const s of d.gone) { const p = this.live.get(s); this.live.delete(s); this.anim = this.anim.filter((a) => a.m !== p.mesh); this.anim.push({ m: p.mesh, from: p.mesh.position.clone(), to: p.mesh.position.clone().setY(-1.9), t: now + ms * .45, ms: ms * .6, lift: 0, end: () => this.scene.remove(p.mesh) }); }
    const mv = d.slide.map(([a, b]) => [a, b, this.live.get(a), this.live.delete(a)]);
    for (const [a, b, p] of mv) { this.live.set(b, p); p.mesh.userData.sq = b; this.anim = this.anim.filter((x) => x.m !== p.mesh); const jump = p.kind[1] === 'n' || (mv.length > 1 && p.kind[1] === 'r' && Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) < 4); this.anim.push({ m: p.mesh, from: p.mesh.position.clone(), to: this.pos(b), t: now, ms, lift: jump ? 1.1 : .12 }); }
    for (const [s, kind] of d.add) { const mesh = new THREE.Mesh(this.geo[kind[1]], this.mats[kind[0]]); mesh.castShadow = mesh.receiveShadow = true; mesh.position.copy(this.pos(s)); mesh.userData.sq = s; const p = { kind, mesh }; this.turn(p); this.live.set(s, p); this.scene.add(mesh); }
    this.draw();
  }
  select(sq, dests = []) { this.sel = sq; this.dests = dests; this.draw(); }
  cursor(s) { this.cur = s; this.draw(); }
  drag() {} drop() {}
  draw() {
    this.marks.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.marks.clear();
    const flat = (geo, color, o = 1, y = .012) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, toneMapped: false, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = y; this.marks.add(m); return m; };
    const on = (m, s) => { const p = this.pos(s); m.position.x = p.x; m.position.z = p.z; };
    const frame = (s, c, w = .07) => { const g = new THREE.Shape([[-.48, -.48], [.48, -.48], [.48, .48], [-.48, .48]].map((p) => new THREE.Vector2(...p))); const i = .48 - w; g.holes.push(new THREE.Path([[-i, -i], [-i, i], [i, i], [i, -i]].map((p) => new THREE.Vector2(...p)))); on(flat(new THREE.ShapeGeometry(g), c, 1, .016), s); };
    const st = this.state;
    if (st?.last) for (const s of [st.last.from, st.last.to]) on(flat(new THREE.PlaneGeometry(1, 1), COLOR.last, .22, .006), s);
    if (this.sel) on(flat(new THREE.PlaneGeometry(1, 1), COLOR.sel, .45, .008), this.sel);
    for (const s of this.dests || []) on(flat(this.live.has(s) ? new THREE.RingGeometry(.4, .47, 40) : new THREE.CircleGeometry(.15, 28), COLOR.sel, .9), s);
    for (const m of st?.marks || []) {
      const c = COLOR[m.kind];
      if (m.at) { if (m.kind === 'candidate') on(flat(new THREE.RingGeometry(.4, .47, 40), c), m.at); else { frame(m.at, c); on(flat(new THREE.PlaneGeometry(.96, .96), c, .2, .01), m.at); } continue; }
      const a = this.pos(m.from), b = this.pos(m.to), v = b.clone().sub(a), L = v.length() - .4 - (m.kind === 'candidate' ? .1 : .5);
      const sh = new THREE.Shape([[0, -.05], [L - .26, -.05], [L - .26, -.16], [L, 0], [L - .26, .16], [L - .26, .05], [0, .05]].map((p) => new THREE.Vector2(...p)));
      const g = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, side: THREE.DoubleSide })), h = new THREE.Group(); g.rotation.x = -Math.PI / 2; h.add(g); h.rotation.y = Math.atan2(-v.z, v.x); h.position.copy(a).addScaledVector(v.clone().normalize(), .4).setY(.02); this.marks.add(h);
    }
    if (this.cur) frame(this.cur, COLOR.cursor, .04);
    this.wake();
  }
  at(x, y) {
    const b = this.r.domElement.getBoundingClientRect(), v = new THREE.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2);
    this.ray.setFromCamera(v, this.cam);
    const hit = this.ray.intersectObjects([...this.live.values()].map((p) => p.mesh))[0], g = new THREE.Vector3();
    if (!this.sel && hit) return hit.object.userData.sq;
    if (!this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), g)) return null;
    const f = Math.floor(g.x + 4), r = Math.floor(4 - g.z) + 1, flat = f >= 0 && f < 8 && r > 0 && r < 9 ? 'abcdefgh'[f] + r : null;
    if (flat && (this.dests?.includes(flat) || !hit)) return flat;
    return hit ? hit.object.userData.sq : flat;
  }
  screen(s) { const v = this.pos(s).project(this.cam), b = this.r.domElement.getBoundingClientRect(); return { x: b.left + (v.x + 1) / 2 * b.width, y: b.top + (1 - v.y) / 2 * b.height }; }
  /** Milliseconds to really draw one frame on this device. */
  cost() { const g = this.r.getContext(), px = new Uint8Array(4); this.r.render(this.scene, this.cam); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const t = performance.now(); for (let i = 0; i < 2; i++) { this.r.render(this.scene, this.cam); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } return (performance.now() - t) / 2; }
  wake() { if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t)); }
  frame(t) {
    this.raf = 0;
    if (!this.geo || !this.el.clientWidth) return;
    this.anim = this.anim.filter((a) => { const k = a.ms ? Math.min(1, Math.max(0, (t - a.t) / a.ms)) : 1, e = k * k * (3 - 2 * k); a.m.position.lerpVectors(a.from, a.to, e); a.m.position.y += a.lift * Math.sin(Math.PI * e); if (k === 1) a.end?.(); return k < 1; });
    this.r.render(this.scene, this.cam);
    if (this.lastT) { this.frames.push(t - this.lastT); if (this.frames.length > 400) this.frames.shift(); }
    if (this.anim.length) { this.lastT = t; this.wake(); } else this.lastT = 0;
  }
}
