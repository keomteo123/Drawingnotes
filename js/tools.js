'use strict';
/* ───────── 화면 이동·확대 ───────── */
const View = {
  x: 0, y: 0, z: 1, r: 0, W: 1, H: 1, dpr: 1,
  resize() { const s = $('#stage'), r = s.getBoundingClientRect(); this.W = Math.max(1, r.width); this.H = Math.max(1, r.height); this.dpr = Math.min(2, devicePixelRatio || 1); for (const c of [E.cvs, Overlay.cv]) { c.width = Math.round(this.W * this.dpr); c.height = Math.round(this.H * this.dpr); } E.dirtyView = true; Overlay.touch(); },
  toScr(x, y) { const c = Math.cos(this.r) * this.z, s = Math.sin(this.r) * this.z; return [this.x + x * c - y * s, this.y + x * s + y * c]; },
  toDoc(X, Y) { X -= this.x; Y -= this.y; const c = Math.cos(this.r) / this.z, s = Math.sin(this.r) / this.z; return [X * c + Y * s, -X * s + Y * c]; },
  inv() { const k = 1 / this.dpr, c = Math.cos(this.r) / this.z, s = Math.sin(this.r) / this.z; return [c * k, -s * k, 0, s * k, c * k, 0, -(this.x * c + this.y * s), this.x * s - this.y * c, 1]; },
  fit(anim) { if (!D) return; const full = document.body.classList.contains('full'), pad = full ? 10 : 76, l = full ? 0 : 30, T0 = full ? 10 : 66, tl = $('#tline'), b = (tl && !full ? tl.offsetHeight : 0) + (full ? 10 : 18), q = Math.abs(Math.sin(this.r)) > .7, w = q ? D.h : D.w, hh = q ? D.w : D.h; this.r = Math.round(this.r / (Math.PI / 2)) * Math.PI / 2; this.z = Math.max(.02, Math.min((this.W - pad * 2) / w, (this.H - T0 - b) / hh)); const c = Math.cos(this.r) * this.z, s = Math.sin(this.r) * this.z; this.x = this.W / 2 + (P.left ? -l : l) * .6 - (D.w / 2 * c - D.h / 2 * s); this.y = T0 + (this.H - T0 - b) / 2 - (D.w / 2 * s + D.h / 2 * c); this.touch(); },
  touch() { E.dirtyView = true; Overlay.touch(); const t = $('#zoom'); if (t) t.textContent = Math.round(this.z * 100) + '%'; },
  zoomAt(X, Y, k, rot = 0) { const nz = clamp(this.z * k, .03, 64); k = nz / this.z; const dx = this.x - X, dy = this.y - Y, c = Math.cos(rot) * k, s = Math.sin(rot) * k; this.x = X + dx * c - dy * s; this.y = Y + dx * s + dy * c; this.z = nz; this.r += rot; this.touch(); },
};

/* ───────── 가이드·대칭 ───────── */
const Guide = {
  c() { const g = D.guide; return [g.x * D.w, g.y * D.h]; },
  syms() {
    const g = D.guide; if (!g.on || g.type !== 'sym' || !D.active || !(D.active.assist || D.maskOn)) return null; const [cx, cy] = this.c(), o = [];
    const M = (a, b, c, d) => o.push([a, b, c, d, cx - a * cx - c * cy, cy - b * cx - d * cy]); const rf = t => M(Math.cos(2 * t), Math.sin(2 * t), Math.sin(2 * t), -Math.cos(2 * t)), rt = t => M(Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t)); const r = g.rot, h = Math.PI / 2;
    if (g.rotSym) { const n = { v: 2, h: 2, quad: 4, radial: 8 }[g.sym]; for (let i = 1; i < n; i++) rt(i * TAU / n); }
    else if (g.sym === 'v') rf(r + h); else if (g.sym === 'h') rf(r); else if (g.sym === 'quad') { rf(r); rf(r + h); rt(Math.PI); } else { for (let i = 1; i < 4; i++) rt(i * h); for (let i = 0; i < 4; i++) rf(r + i * Math.PI / 4); } return o;
  },
  assist(s, q) {
    const g = D.guide; if (!g.on || g.type === 'sym' || !D.active || !D.active.assist || s.o.sink) return null; const a = s.p0, dx = q.x - a.x, dy = q.y - a.y, l = Math.hypot(dx, dy); if (!s.dir) { if (l * View.z < 8) return [a.x, a.y]; const c = []; const ang = t => c.push([Math.cos(t), Math.sin(t)]); if (g.type === 'grid') { ang(g.rot); ang(g.rot + Math.PI / 2); } else if (g.type === 'iso') { ang(g.rot + Math.PI / 6); ang(g.rot - Math.PI / 6); ang(g.rot + Math.PI / 2); } else { for (const v of g.vps) { const X = v[0] * D.w - a.x, Y = v[1] * D.h - a.y, m = Math.hypot(X, Y) || 1; c.push([X / m, Y / m]); } if (g.vps.length < 3) ang(Math.PI / 2); if (g.vps.length < 2) ang(0); } let b = -1; for (const d of c) { const k = Math.abs(d[0] * dx + d[1] * dy); if (k > b) { b = k; s.dir = d; } } if (!s.dir) return null; }
    const k = dx * s.dir[0] + dy * s.dir[1]; return [a.x + s.dir[0] * k, a.y + s.dir[1] * k];
  },
  draw(c) {
    const g = D.guide; if (!g.on && Tools.tool !== 'guide') return; const S = (x, y) => View.toScr(x, y); c.save(); c.beginPath();[[0, 0], [D.w, 0], [D.w, D.h], [0, D.h]].forEach((p, i) => i ? c.lineTo(...S(...p)) : c.moveTo(...S(...p))); c.closePath(); c.clip(); c.strokeStyle = g.color; c.globalAlpha = g.op; c.lineWidth = g.th; c.beginPath(); const [cx, cy] = this.c(), R = Math.hypot(D.w, D.h) * 1.5;
    const ln = (x0, y0, x1, y1) => { c.moveTo(...S(x0, y0)); c.lineTo(...S(x1, y1)); }; const fam = (t, st) => { const a = Math.cos(t), b = Math.sin(t); if (st * View.z < 3) return; for (let k = -Math.ceil(R / st); k <= R / st; k++) { const x = cx - b * k * st, y = cy + a * k * st; ln(x - a * R, y - b * R, x + a * R, y + b * R); } };
    if (g.type === 'grid') { fam(g.rot, g.size); fam(g.rot + Math.PI / 2, g.size); } else if (g.type === 'iso') { fam(g.rot + Math.PI / 6, g.size * .866); fam(g.rot - Math.PI / 6, g.size * .866); fam(g.rot + Math.PI / 2, g.size * .866); }
    else if (g.type === 'persp') { for (const v of g.vps) { const X = v[0] * D.w, Y = v[1] * D.h; for (let i = 0; i < 48; i++) { const t = i / 48 * TAU; ln(X, Y, X + Math.cos(t) * R * 2, Y + Math.sin(t) * R * 2); } } if (g.vps.length === 1) ln(-R, g.vps[0][1] * D.h, R * 2, g.vps[0][1] * D.h); else if (g.vps.length > 1) { const [a, b] = g.vps, dx = (b[0] - a[0]) * D.w, dy = (b[1] - a[1]) * D.h, m = Math.hypot(dx, dy) || 1; ln(a[0] * D.w - dx / m * R * 2, a[1] * D.h - dy / m * R * 2, a[0] * D.w + dx / m * R * 3, a[1] * D.h + dy / m * R * 3); } }
    else { const ax = t => ln(cx - Math.cos(t) * R, cy - Math.sin(t) * R, cx + Math.cos(t) * R, cy + Math.sin(t) * R), h = Math.PI / 2; if (g.sym !== 'h') ax(g.rot + h); if (g.sym !== 'v') ax(g.rot); if (g.sym === 'radial') { ax(g.rot + h / 2); ax(g.rot - h / 2); } }
    c.stroke(); c.restore(); if (Tools.tool === 'guide') { if (g.type === 'persp') g.vps.forEach(v => Overlay.knob(...S(v[0] * D.w, v[1] * D.h), g.color)); else { const p = S(cx, cy); Overlay.knob(...p, g.color); const q = this.rotKnob(); c.strokeStyle = g.color; c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke(); Overlay.knob(...q, '#35c26b'); } }
  },
  rotKnob() { const p = View.toScr(...this.c()), t = D.guide.rot + View.r - Math.PI / 2; return [p[0] + Math.cos(t) * 90, p[1] + Math.sin(t) * 90]; },
  drag: null,
  down(p) { const g = D.guide, S = [p.sx, p.sy]; if (g.type === 'persp') { let i = g.vps.findIndex(v => { const q = View.toScr(v[0] * D.w, v[1] * D.h); return Math.hypot(q[0] - S[0], q[1] - S[1]) < 26; }); this.t0 = performance.now(); this.moved = false; this.hit = i; if (i < 0 && g.vps.length < 3) { g.vps.push([p.x / D.w, p.y / D.h]); i = g.vps.length - 1; } this.drag = i; } else { const q = this.rotKnob(); this.drag = Math.hypot(q[0] - S[0], q[1] - S[1]) < 26 ? 'rot' : 'c'; this.o = [p.x / D.w - g.x, p.y / D.h - g.y]; } Overlay.touch(); },
  move(p) { const g = D.guide; if (this.drag == null || this.drag === -1) return; this.moved = true; if (this.drag === 'rot') { const c = View.toScr(...this.c()); let t = Math.atan2(p.sy - c[1], p.sx - c[0]) + Math.PI / 2 - View.r; const k = Math.PI / 12, n = Math.round(t / k) * k; g.rot = Math.abs(t - n) < .05 ? n : t; } else { let x = p.x / D.w, y = p.y / D.h; if (this.drag === 'c') { x -= this.o[0]; y -= this.o[1]; if (Math.abs(x - .5) < .012) x = .5; if (Math.abs(y - .5) < .012) y = .5; g.x = x; g.y = y; } else g.vps[this.drag] = [x, y]; } Overlay.touch(); },
  up() { if (D.guide.type === 'persp' && this.hit >= 0 && !this.moved) D.guide.vps.splice(this.hit, 1); this.drag = null; Overlay.touch(); Save.later(); },
};

/* ───────── 선택 영역 ───────── */
const Sel = {
  tex: null, data: null, on: false, bounds: null, mode: 'free', op: 'new', feather: 0, thr: .15, path: null, rect: null, auto: null, last: null, colorFill: false,
  ensure() { if (!this.tex || this.tex.w !== D.w || this.tex.h !== D.h) { E.free(this.tex); this.tex = E.mk(D.w, D.h); } return this.tex; },
  resetTex() { E.free(this.tex); this.tex = null; this.data = null; this.on = false; this.bounds = null; this.path = null; E.dirtyView = true; },
  /* GPU 쪽에서 바로 만든 선택을 CPU로 */
  commit() { const d = E.read(this.tex, E.full), n = D.w * D.h, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = d[i * 4]; this.set(u, '선택'); },
  set(u, label, silent) { const a = this.data, f0 = this.feather; this.apply(u); if (!silent) { const b = this.data; H.push({ label: label || '선택', bytes: (a ? a.length : 0), undo: () => { this.feather = f0; this.apply(a); }, redo: () => this.apply(b) }); } },
  apply(u) {
    const W = D.w, HH = D.h; if (u && u.length !== W * HH) u = null; this.data = u; let b = null; if (u) { let x0 = W, y0 = HH, x1 = -1, y1 = -1; for (let y = 0, i = 0; y < HH; y++) { let l = -1, r = -1; for (let x = 0; x < W; x++, i++) if (u[i]) { if (l < 0) l = x; r = x; } if (l >= 0) { if (y0 === HH) y0 = y; y1 = y; if (l < x0) x0 = l; if (r > x1) x1 = r; } } if (x1 >= 0) b = { x0, y0, x1: x1 + 1, y1: y1 + 1 }; }
    this.on = !!b; if (!b) { this.data = null; E.free(this.tex); this.tex = null; this.bounds = null; } else { this.ensure(); const t = E.mk(W, HH, 'r8', { data: u }); if (this.feather > .5) { FX.blur(t, this.tex, this.feather, true); const f = this.feather * 2 + 2; b = rClip({ x0: b.x0 - f, y0: b.y0 - f, x1: b.x1 + f, y1: b.y1 + f }, W, HH); } else E.pass('selop', this.tex, { uT: t, uB: E.white, uOpn: 3 }); E.free(t); this.bounds = b; this.last = u; }
    E.dirtyView = true; UI.syncSel();
  },
  mix(m, op) { const a = this.data; if (op === 'new' || !a) { if (op === 'sub') { return; } this.set(m, '선택'); return; } const n = m.length, o = new Uint8Array(n); if (op === 'add') for (let i = 0; i < n; i++) o[i] = a[i] > m[i] ? a[i] : m[i]; else for (let i = 0; i < n; i++) o[i] = a[i] * (255 - m[i]) / 255; this.set(o, '선택'); },
  invert() { const n = D.w * D.h, o = new Uint8Array(n), a = this.data; for (let i = 0; i < n; i++) o[i] = 255 - (a ? a[i] : 0); this.set(o, '선택 반전'); }, clear() { this.path = null; Overlay.touch(); if (this.on) this.set(null, '선택 해제'); },
  raster(f) { const c = mkCanvas(D.w, D.h), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; f(x); const d = x.getImageData(0, 0, D.w, D.h).data, u = new Uint8Array(D.w * D.h); for (let i = 0; i < u.length; i++) u[i] = d[i * 4 + 3]; return u; },
  closePath() { const p = this.path; this.path = null; Overlay.touch(); if (!p || p.length < 3) return; this.done(this.raster(c => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.fill(); }), this.op); },
  done(m, op) { this.mix(m, op); if (this.colorFill && this.on) { L.fill(); this.apply(null); } },
  down(p) {
    this.st = p; this.mv = false; if (this.mode === 'free') { if (this.path) { const a = View.toScr(...this.path[0]); if (this.path.length > 2 && Math.hypot(a[0] - p.sx, a[1] - p.sy) < 22) { this.closing = true; return; } this.path.push([p.x, p.y]); } else this.path = [[p.x, p.y]]; this.seg0 = this.path.length; }
    else if (this.mode === 'rect' || this.mode === 'oval') this.rect = [p.x, p.y, p.x, p.y]; else if (this.mode === 'auto') { const n = Doc.layers().find(l => l.reference) || Doc.target(); if (!n || p.x < 0 || p.y < 0 || p.x >= D.w || p.y >= D.h) return; this.auto = { px: E.read(n.tex, E.full), x: p.x | 0, y: p.y | 0, sx: p.sx, t: this.thr, base: this.data }; this.runAuto(); } Overlay.touch();
  },
  runAuto() { const a = this.auto; if (!a) return; const m = flood(a.px, D.w, D.h, a.x, a.y, a.t * 255); const keep = a.base; this.data = keep; const op = this.op === 'new' && keep && !this.fresh ? 'add' : this.op; let o = m; if (keep && op === 'add') { o = new Uint8Array(m.length); for (let i = 0; i < o.length; i++) o[i] = Math.max(keep[i], m[i]); } else if (keep && op === 'sub') { o = new Uint8Array(m.length); for (let i = 0; i < o.length; i++) o[i] = keep[i] * (255 - m[i]) / 255; } this.apply(o); a.res = o; },
  move(p) { if (Math.hypot(p.sx - this.st.sx, p.sy - this.st.sy) > 5) this.mv = true; if (this.mode === 'free' && this.path && !this.closing) { const l = this.path[this.path.length - 1]; if (this.mv && Math.hypot(l[0] - p.x, l[1] - p.y) * View.z > 1.5) this.path.push([p.x, p.y]); } else if (this.rect) { let x = p.x, y = p.y; if (I.shift || I.extra) { const m = Math.max(Math.abs(x - this.rect[0]), Math.abs(y - this.rect[1])); x = this.rect[0] + Math.sign(x - this.rect[0]) * m; y = this.rect[1] + Math.sign(y - this.rect[1]) * m; } this.rect[2] = x; this.rect[3] = y; } else if (this.auto) { const t = clamp(this.auto.t0 ?? (this.auto.t0 = this.auto.t)); const n = clamp(t + (p.sx - this.auto.sx) / View.W * 1.2); if (Math.abs(n - this.auto.t) > .006) { this.auto.t = n; UI.meter('허용값', n); if (!this.rq) this.rq = requestAnimationFrame(() => { this.rq = 0; this.runAuto(); }); } } Overlay.touch(); },
  up(p) {
    if (this.closing) { this.closing = false; this.closePath(); return; } if (this.mode === 'free' && this.path) { const a = View.toScr(...this.path[0]); if (this.mv && this.path.length > 4 && Math.hypot(a[0] - p.sx, a[1] - p.sy) < 22) this.closePath(); }
    else if (this.rect) { const [a, b, c, d] = this.rect; this.rect = null; if (Math.abs(a - c) > 1 && Math.abs(b - d) > 1) { const x = Math.min(a, c), y = Math.min(b, d), w = Math.abs(a - c), hh = Math.abs(b - d); this.done(this.raster(g => { if (this.mode === 'rect') g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(hh)); else { g.beginPath(); g.ellipse(x + w / 2, y + hh / 2, w / 2, hh / 2, 0, 0, TAU); g.fill(); } }), this.op); } }
    else if (this.auto) { const a = this.auto; this.thr = a.t; this.auto = null; UI.meter(); if (this.rq) { cancelAnimationFrame(this.rq); this.rq = 0; } const r = this.data; this.data = a.base; this.set(r, '자동 선택'); if (this.colorFill && this.on) { L.fill(); this.apply(null); } } Overlay.touch();
  },
  cancel() { this.rect = null; this.auto = null; if (this.path && this.seg0) this.path.length = Math.max(0, this.seg0 - 1); if (this.path && !this.path.length) this.path = null; Overlay.touch(); },
  /* 복사·붙여넣기 */
  copyTex(src) { const t = E.tmp(); if (this.on) E.pass('cut', t, { uT: src, uSel: this.tex, uKeep: true }); else E.copy(src, t); const r = this.on ? this.bounds : bounds(t); if (!r) { E.rel(t); return null; } const c = texCanvas(t, r); E.rel(t); return { c, x: r.x0, y: r.y0 }; },
  clip: null,
  copy(all) { const t = all ? E.comp : Doc.target() && Doc.target().tex; if (!t) return; const c = this.copyTex(t); if (!c) { toast('복사할 내용이 없어요'); return false; } this.clip = c; try { navigator.clipboard && window.ClipboardItem && navigator.clipboard.write([new ClipboardItem({ 'image/png': canvasBlob(c.c) })]).catch(() => { }); } catch (e) { } toast('복사했어요', 900); return true; },
  cut() { if (!Doc.check() || !this.copy()) return; L.px('오려두기', (s, d) => E.clear(d)); toast('오려뒀어요', 900); },
  async paste() { let c = this.clip; try { if (!c && navigator.clipboard && navigator.clipboard.read) for (const it of await navigator.clipboard.read()) { const t = it.types.find(t => t.startsWith('image/')); if (t) { const b = await it.getType(t); c = { c: await Files.toCanvas(b) }; } } } catch (e) { } if (!c) { toast('붙여넣을 그림이 없어요'); return; } L.fromCanvas(c.c, '붙여넣기', { x: c.x, y: c.y, fit: c.x == null, label: '붙여넣기' }); this.apply(null); },
  copyPaste() { const t = Doc.target(); const c = t && this.copyTex(t.tex); if (!c) { toast('복사할 내용이 없어요'); return; } L.fromCanvas(c.c, '선택 복사', { x: c.x, y: c.y, fit: false, label: '복사하고 붙여넣기' }); this.apply(null); },
  save() { if (!this.on) { toast('먼저 영역을 선택해 주세요'); return; } gz(this.data).then(z => { D.selSaved.push({ id: uid(), name: '선택 ' + (D.selSaved.length + 1), z, w: D.w, h: D.h }); Save.later(); toast('선택 영역을 저장했어요'); UI.syncSel(); }); },
  async load(s) { if (s.w !== D.w || s.h !== D.h) { toast('캔버스 크기가 달라서 불러올 수 없어요'); return; } this.set(await ungz(s.z), '선택 불러오기'); },
  draw(c) {
    const S = View.toScr.bind(View); const st = () => { c.setLineDash([]); c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.55)'; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.setLineDash([6, 5]); c.stroke(); c.setLineDash([]); };
    if (this.path) { c.beginPath(); this.path.forEach((p, i) => i ? c.lineTo(...S(...p)) : c.moveTo(...S(...p))); st(); Overlay.knob(...S(...this.path[0]), '#ff7a3d', 7); }
    if (this.rect) { const [a, b, x, y] = this.rect; c.beginPath(); if (this.mode === 'rect') {[[a, b], [x, b], [x, y], [a, y]].forEach((p, i) => i ? c.lineTo(...S(...p)) : c.moveTo(...S(...p))); c.closePath(); } else for (let i = 0; i <= 64; i++) { const t = i / 64 * TAU, q = S((a + x) / 2 + Math.cos(t) * (x - a) / 2, (b + y) / 2 + Math.sin(t) * (y - b) / 2); i ? c.lineTo(...q) : c.moveTo(...q); } st(); }
  },
};
/* 비슷한 색 이어진 곳 찾기. 결과: 255=안쪽, 128=가장자리 */
function flood(px, W, HH, sx, sy, thr) {
  const m = new Uint8Array(W * HH), p32 = new Uint32Array(px.buffer, px.byteOffset, W * HH), s = (sy * W + sx) * 4, r = px[s], g = px[s + 1], b = px[s + 2], a = px[s + 3], c0 = p32[sy * W + sx]; let lc = c0, lr = true;
  const ok = i => { const c = p32[i]; if (c === c0) return true; if (c === lc) return lr; lc = c; const k = i * 4; return lr = Math.abs(px[k] - r) <= thr && Math.abs(px[k + 1] - g) <= thr && Math.abs(px[k + 2] - b) <= thr && Math.abs(px[k + 3] - a) <= thr; };
  const st = [sy * W + sx]; while (st.length) { const i = st.pop(); if (m[i]) continue; const y = i / W | 0, y0 = y * W; let l = i, e = i; while (l > y0 && !m[l - 1] && ok(l - 1)) l--; const y1 = y0 + W - 1; while (e < y1 && !m[e + 1] && ok(e + 1)) e++; m.fill(255, l, e + 1); for (const d of [-W, W]) { const j0 = l + d; if (j0 < 0 || j0 >= W * HH) continue; let run = false; for (let j = j0; j <= e + d; j++) { if (!m[j] && ok(j)) { if (!run) { st.push(j); run = true; } } else run = false; } } }
  for (let y = 0, i = 0; y < HH; y++) for (let x = 0; x < W; x++, i++) if (!m[i] && ((x && m[i - 1] === 255) || (x < W - 1 && m[i + 1] === 255) || (y && m[i - W] === 255) || (y < HH - 1 && m[i + W] === 255))) m[i] = 128; return m;
}
function bounds(T) { const W = T.w, HH = T.h, d = E.read(T, { x0: 0, y0: 0, x1: W, y1: HH }), p = new Uint32Array(d.buffer); let x0 = W, y0 = HH, x1 = -1, y1 = -1; for (let y = 0; y < HH; y++) { let i = y * W, e = i + W, l = -1, r = -1; for (; i < e; i++) if (p[i]) { l = i - y * W; break; } if (l < 0) continue; for (i = e - 1; ; i--) if (p[i]) { r = i - y * W; break; } if (y0 === HH) y0 = y; y1 = y; if (l < x0) x0 = l; if (r > x1) x1 = r; } return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 }; }

/* ───────── 채우기 (페인트통·색 끌어다 놓기) ───────── */
const Fill = {
  cur: null, thr: .2, all: false,
  start(x, y, sx) { if (!Doc.check()) return false; x |= 0; y |= 0; if (x < 0 || y < 0 || x >= D.w || y >= D.h) return false; if (Sel.on && !Sel.data[y * D.w + x]) return false; const tg = Doc.target(), rf = Doc.layers().find(l => l.reference && l !== tg), src = this.all ? E.comp : rf ? rf.tex : tg.tex; this.cur = { tg, x, y, sx, px: E.read(src, E.full), t: this.thr, self: src === tg.tex }; E.over = { node: tg, tex: E.work }; this.run(); return true; },
  run() { const c = this.cur; if (!c) return; const m = flood(c.px, D.w, D.h, c.x, c.y, c.t * 255 * (c.t > .98 ? 2 : 1)); if (Sel.on) for (let i = 0; i < m.length; i++) if (!Sel.data[i]) m[i] = 0; const t = E.mk(D.w, D.h, 'r8', { data: m, near: true }); const col = c.tg.isMask ? Array(3).fill(lumOf(Color.rgb)) : Color.rgb; E.pass('fill', E.work, { uT: c.tg.tex, uM: t, uCol: [...col, 1], uSel: Sel.tex, uHasSel: Sel.on, uLock: !!(D.active.alphaLock && !c.tg.isMask) }); E.free(t); E.touch(); },
  drag(sx) { const c = this.cur; if (!c) return; if (c.sx == null) c.sx = sx; c.t0 = c.t0 ?? c.t; const n = clamp(c.t0 + (sx - c.sx) / View.W * 1.3); if (Math.abs(n - c.t) < .008) return; c.t = n; UI.meter('채우기 범위', n); if (!this.rq) this.rq = requestAnimationFrame(() => { this.rq = 0; this.run(); }); },
  end() { const c = this.cur; if (!c) return; if (this.rq) { cancelAnimationFrame(this.rq); this.rq = 0; this.run(); } this.cur = null; this.thr = c.t; E.over = null; UI.meter(); commitPixels(c.tg, E.work, E.full, '채우기'); Color.used(); },
  cancel() { if (!this.cur) return; this.cur = null; E.over = null; UI.meter(); E.touch(); },
};

/* ───────── 변형 ───────── */
const Tr = {
  on: false, mode: 'uniform', interp: 1, items: [], q: null, mesh: null, base: null, hist: [],
  start(quiet) {
    const ns = []; for (const n of L.picked()) (n.type === 'group' ? Doc.layers(n.children) : [n]).forEach(x => !x.locked && ns.push(x)); if (!ns.length) { toast('변형할 레이어가 없어요'); return false; } if (D.maskOn && D.active.mask) { ns.length = 0; ns.push(D.active); }
    this.items = []; let b = null; const add = (o, mask) => { const lift = E.mk(D.w, D.h), work = Tex.mk(); work.hold = true; let rest = null; if (Sel.on) { E.pass('cut', lift, { uT: o.tex, uSel: Sel.tex, uKeep: true }); rest = E.mk(D.w, D.h); E.pass('cut', rest, { uT: o.tex, uSel: Sel.tex }); } else E.copy(o.tex, lift); return { o, lift, work, rest, mask }; };
    for (const n of ns) { const only = D.maskOn && n.mask; if (!only) { const it = add(n); const r = bounds(it.lift); if (r) b = rUnion(b, r); this.items.push(it); } if (n.mask && (!Sel.on || only)) { const it = add(n.mask, true); if (only) b = Sel.on ? Sel.bounds : { ...E.full }; this.items.push(it); } }
    if (!b) { this.items.forEach(i => this.freeIt(i)); this.items = []; if (!quiet) toast('빈 레이어라서 변형할 내용이 없어요'); return false; }
    this.base = b; this.reset(true); this.on = true; const gl = E.gl; for (const i of this.items) { gl.bindTexture(gl.TEXTURE_2D, i.lift.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    E.overs = new Map(this.items.map(i => [i.o, i.work])); this.selWas = Sel.on; this.render(); return true;
  },
  freeIt(i) { E.free(i.lift); E.free(i.rest); i.work.hold = false; },
  reset(first) { const b = this.base; this.q = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]]; this.mesh = null; this.hist = []; if (this.mode === 'warp') this.toMesh(); if (!first) this.render(); },
  push() { this.hist.push(JSON.stringify([this.q, this.mesh])); if (this.hist.length > 60) this.hist.shift(); },
  back() { const s = this.hist.pop(); if (!s) return false;[this.q, this.mesh] = JSON.parse(s); this.render(); UI.trInfo(); return true; },
  setMode(m) { if (this.mode === 'warp' && m !== 'warp' && this.on && this.mesh) this.bake(); this.mode = m; if (m === 'warp' && this.on && !this.mesh) this.toMesh(); if (this.on) this.render(); },
  toMesh() { const f = homog(this.q); this.mesh = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) this.mesh.push(f(i / 3, j / 3)); },
  bake() { const t = this.items.map(i => { const t = E.mk(D.w, D.h); this.drawTo(t, i, true); return t; }); let b = null; this.items.forEach((i, k) => { E.free(i.lift); i.lift = t[k]; const gl = E.gl; if (!i.mask) b = rUnion(b, bounds(t[k])); gl.bindTexture(gl.TEXTURE_2D, t[k].t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }); this.base = b || this.base; this.baked = true; this.reset(true); },
  pos() { // (u,v) → 문서 좌표
    if (this.mesh) { const M = this.mesh, B = t => { const u = 1 - t; return [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; }; return (u, v) => { const a = B(u), b = B(v); let x = 0, y = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const w = a[i] * b[j], c = this.ctrl[j * 4 + i]; x += c[0] * w; y += c[1] * w; } return [x, y]; }; } return homog(this.q);
  },
  /* 화면의 점들이 실제로 곡면 위를 지나도록 베지어 조절점 계산 */
  solve() { if (!this.mesh) return; const inv = (p0, p1, p2, p3) => { const f = (a, b, c, d) => [a, (-5 * a + 18 * b - 9 * c + 2 * d) / 6, (2 * a - 9 * b + 18 * c - 5 * d) / 6, d]; const x = f(p0[0], p1[0], p2[0], p3[0]), y = f(p0[1], p1[1], p2[1], p3[1]); return x.map((v, i) => [v, y[i]]); }; const t = []; for (let j = 0; j < 4; j++) t.push(...inv(...this.mesh.slice(j * 4, j * 4 + 4))); const o = Array(16); for (let i = 0; i < 4; i++) inv(t[i], t[4 + i], t[8 + i], t[12 + i]).forEach((p, j) => o[j * 4 + i] = p); this.ctrl = o; },
  drawTo(dst, it, only) {
    const gl = E.gl; if (!only && it.rest) E.copy(it.rest, dst); else if (!only && it.mask) E.clear(dst, null, [1, 1, 1, 1]); else E.clear(dst); this.solve(); const f = this.pos(), aff = !this.mesh && isPara(this.q), N = aff ? 1 : 28, b = it.mask && !Sel.on ? this.base : this.base, v = new Float32Array(N * N * 24); let k = 0; const P0 = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) P0.push(f(i / N, j / N)); const uvx = i => lerp(b.x0, b.x1, i / N) / D.w, uvy = j => lerp(b.y0, b.y1, j / N) / D.h; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const [a, c] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const p = P0[(j + c) * (N + 1) + i + a]; v[k++] = p[0]; v[k++] = p[1]; v[k++] = uvx(i + a); v[k++] = uvy(j + c); }
    E.target(dst); E.use('mesh', { uT: it.lift, uRes: [D.w, D.h], uSize: [D.w, D.h], uInterp: this.interp, uBox: this.untouched() ? [-1, -1, 2, 2] : [b.x0 / D.w, b.y0 / D.h, b.x1 / D.w, b.y1 / D.h] }); gl.bindVertexArray(E.vm); gl.bindBuffer(gl.ARRAY_BUFFER, E.mb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, N * N * 6); gl.disable(gl.BLEND);
  },
  untouched() { const b = this.base, q = this.q; return !this.mesh && q[0][0] === b.x0 && q[0][1] === b.y0 && q[1][0] === b.x1 && q[1][1] === b.y0 && q[2][0] === b.x1 && q[2][1] === b.y1; },
  render() { for (const i of this.items) this.drawTo(i.work, i); E.touch(); Overlay.touch(); },
  commit() {
    if (!this.on) return; const same = this.untouched() && !this.baked; const q = this.q, b = this.base, aff = !this.mesh && isPara(q) && !this.baked && !this.selWas, its = this.items; this.on = false; E.overs = null; this.baked = false; if (same) { its.forEach(i => { this.freeIt(i); }); this.items = []; E.touch(); gcTex(); return; }
    const M = aff ? (() => { const w = b.x1 - b.x0, hh = b.y1 - b.y0, a = (q[1][0] - q[0][0]) / w, c = (q[1][1] - q[0][1]) / w, d = (q[3][0] - q[0][0]) / hh, e = (q[3][1] - q[0][1]) / hh; return [a, c, d, e, q[0][0] - a * b.x0 - d * b.y0, q[0][1] - c * b.x0 - e * b.y0]; })() : null;
    if (its.length === 1 && !its[0].o.text) { commitPixels(its[0].o, its[0].work, E.full, '변형'); this.freeIt(its[0]); }
    else edit('변형', () => { for (const i of its) { i.o.tex = i.work; i.o.ver = VER++; i.o.thumb = null; if (i.o.text) i.o.text = M ? { ...i.o.text, m: mulA(M, i.o.text.m || [1, 0, 0, 1, 0, 0]) } : null; this.freeIt(i); } });
    this.items = []; if (this.selWas) Sel.apply(null); gcTex(); UI.sync();
  },
  cancel() { if (!this.on) return; this.on = false; E.overs = null; this.baked = false; this.items.forEach(i => this.freeIt(i)); this.items = []; gcTex(); E.touch(); Overlay.touch(); },
  /* 조작 */
  handles() { if (this.mesh) return this.mesh; const q = this.q, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return [q[0], m(q[0], q[1]), q[1], m(q[1], q[2]), q[2], m(q[2], q[3]), q[3], m(q[3], q[0])]; },
  rotKnob() { const q = this.q.map(p => View.toScr(...p)), a = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], c = cent(q); const l = Math.hypot(a[0] - c[0], a[1] - c[1]) || 1; return [a[0] + (a[0] - c[0]) / l * 52, a[1] + (a[1] - c[1]) / l * 52]; },
  down(p) { if (!this.on) return; const S = this.handles().map(h => View.toScr(...h)); let best = 24, hi = -1; S.forEach((s, i) => { const d = Math.hypot(s[0] - p.sx, s[1] - p.sy); if (d < best) { best = d; hi = i; } }); let t = hi >= 0 ? 'h' : 'm'; if (!this.mesh && this.mode !== 'distort') { const r = this.rotKnob(), d = Math.hypot(r[0] - p.sx, r[1] - p.sy); if (d < 24 && (hi < 0 || d < best)) t = 'r'; } this.push(); this.g = { t, i: hi, p, q: this.q.map(a => [...a]), mesh: this.mesh && this.mesh.map(a => [...a]) }; },
  move(p) {
    const g = this.g; if (!g) return; let dx = p.x - g.p.x, dy = p.y - g.p.y; this.lines = []; const mag = P.magnet || I.shift;
    if (g.t === 'm') { if (mag) { const a = Math.atan2(dy, dx), k = Math.round(a / (Math.PI / 4)) * Math.PI / 4, l = dx * Math.cos(k) + dy * Math.sin(k); dx = Math.cos(k) * l; dy = Math.sin(k) * l; } const src = g.mesh || g.q; let mv = src.map(a => [a[0] + dx, a[1] + dy]); if (P.snap) { const xs = mv.map(a => a[0]), ys = mv.map(a => a[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), th = 8 / View.z; let sx = null, sy = null; for (const [v, t] of [[(x0 + x1) / 2, D.w / 2], [x0, 0], [x1, D.w]]) if (sx == null && Math.abs(v - t) < th) { sx = t - v; this.lines.push(['v', t]); } for (const [v, t] of [[(y0 + y1) / 2, D.h / 2], [y0, 0], [y1, D.h]]) if (sy == null && Math.abs(v - t) < th) { sy = t - v; this.lines.push(['h', t]); } mv = mv.map(a => [a[0] + (sx || 0), a[1] + (sy || 0)]); if (this.interp === 0) mv = mv.map(a => [Math.round(a[0]), Math.round(a[1])]); } if (g.mesh) this.mesh = mv; else this.q = mv; }
    else if (g.t === 'r') { const c = cent(g.q); let a = Math.atan2(p.y - c[1], p.x - c[0]) - Math.atan2(g.p.y - c[1], g.p.x - c[0]); const q0 = Math.atan2(g.q[1][1] - g.q[0][1], g.q[1][0] - g.q[0][0]), k = Math.PI / 12; if (mag) a = Math.round((a + q0) / k) * k - q0; else for (const t of [0, 1, 2, 3, -1, -2]) if (Math.abs(a + q0 - t * Math.PI / 2) < .03) a = t * Math.PI / 2 - q0; this.q = g.q.map(v => rotP(v, c, a)); }
    else if (g.mesh) { const n = g.mesh[g.i], tx = n[0] + dx, ty = n[1] + dy; this.mesh = g.mesh.map((a, i) => i === g.i ? [tx, ty] : [...a]); if ([0, 3, 12, 15].includes(g.i)) { const [ci, cj] = [g.i % 4, g.i / 4 | 0]; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { if (j * 4 + i === g.i) continue; const w = Math.max(0, 1 - Math.abs(i - ci) / 3) * Math.max(0, 1 - Math.abs(j - cj) / 3); if (w && !([0, 3].includes(i) && [0, 3].includes(j))) { const a = g.mesh[j * 4 + i]; this.mesh[j * 4 + i] = [a[0] + dx * w, a[1] + dy * w]; } } } }
    else if (this.mode === 'distort') { const q = g.q.map(a => [...a]); if (g.i % 2 === 0) { const c = g.i / 2; q[c][0] += dx; q[c][1] += dy; } else { const a = (g.i - 1) / 2, b = (a + 1) % 4; for (const c of [a, b]) { q[c][0] += dx; q[c][1] += dy; } } this.q = q; }
    else { // 크기 조절: 맞은편을 고정
      const q = g.q, ax = [q[1][0] - q[0][0], q[1][1] - q[0][1]], ay = [q[3][0] - q[0][0], q[3][1] - q[0][1]], lx = Math.hypot(...ax) || 1, ly = Math.hypot(...ay) || 1, ux = [ax[0] / lx, ax[1] / lx], uy = [ay[0] / ly, ay[1] / ly]; const X = [-1, 0, 1, 1, 1, 0, -1, -1][g.i], Y = [-1, -1, -1, 0, 1, 1, 1, 0][g.i]; let ex = dx * ux[0] + dy * ux[1], ey = dx * uy[0] + dy * uy[1]; let sx = X ? (lx + X * ex) / lx : 1, sy = Y ? (ly + Y * ey) / ly : 1; if (this.mode === 'uniform' || (mag && X && Y)) { const s = X && Y ? 1 + (X * ex * lx + Y * ey * ly) / (lx * lx + ly * ly) : X ? sx : sy; sx = sy = Math.max(.01, s); }
      if (Math.abs(sx * lx) < 1) sx = 1 / lx; if (Math.abs(sy * ly) < 1) sy = 1 / ly; const o = [q[0][0] + (X < 0 ? ax[0] : X ? 0 : ax[0] / 2) + (Y < 0 ? ay[0] : Y ? 0 : ay[0] / 2), q[0][1] + (X < 0 ? ax[1] : X ? 0 : ax[1] / 2) + (Y < 0 ? ay[1] : Y ? 0 : ay[1] / 2)]; this.q = q.map(v => { const a = v[0] - o[0], b = v[1] - o[1], i = (a * uy[1] - b * uy[0]) / (ux[0] * uy[1] - ux[1] * uy[0]) * sx, j = (ux[0] * b - ux[1] * a) / (ux[0] * uy[1] - ux[1] * uy[0]) * sy; return [o[0] + ux[0] * i + uy[0] * j, o[1] + ux[1] * i + uy[1] * j]; });
    } this.render(); UI.trInfo();
  },
  up() { this.g = null; this.lines = null; Overlay.touch(); },
  map(f) { this.push(); if (this.mesh) this.mesh = this.mesh.map(f); else this.q = this.q.map(f); this.render(); UI.trInfo(); },
  c() { return cent(this.mesh || this.q); }, flipH() { const c = this.c(); this.map(p => [2 * c[0] - p[0], p[1]]); }, flipV() { const c = this.c(); this.map(p => [p[0], 2 * c[1] - p[1]]); }, rot45() { const c = this.c(); this.map(p => rotP(p, c, Math.PI / 4)); },
  fit(cover) { const s = this.mesh || this.q, xs = s.map(a => a[0]), ys = s.map(a => a[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, hh = Math.max(...ys) - y0, k = (cover ? Math.max : Math.min)(D.w / w, D.h / hh); this.map(p => [(p[0] - x0 - w / 2) * k + D.w / 2, (p[1] - y0 - hh / 2) * k + D.h / 2]); },
  info() { const q = this.q, w = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), hh = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]); return { w, h: hh, r: Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]) * 180 / Math.PI }; },
  setInfo(w, hh, r) { const c = cent(this.q), i = this.info(), t = r * Math.PI / 180, cs = Math.cos(t), sn = Math.sin(t); this.push(); this.q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c[0] + a * w / 2 * cs - b * hh / 2 * sn, c[1] + a * w / 2 * sn + b * hh / 2 * cs]); this.render(); },
  draw(c) {
    if (!this.on) return; const S = View.toScr.bind(View); c.lineWidth = 1.5; c.strokeStyle = '#ff7a3d'; c.setLineDash([]); if (this.lines) { c.save(); c.strokeStyle = '#35c26b'; c.beginPath(); for (const [k, v] of this.lines) { const a = k === 'v' ? S(v, -1e4) : S(-1e4, v), b = k === 'v' ? S(v, 1e4 + D.h) : S(1e4 + D.w, v); c.moveTo(...a); c.lineTo(...b); } c.stroke(); c.restore(); }
    if (this.mesh) { this.solve(); const f = this.pos(); c.beginPath(); for (let k = 0; k <= 3; k++) for (const d of [0, 1]) for (let i = 0; i <= 20; i++) { const p = S(...(d ? f(k / 3, i / 20) : f(i / 20, k / 3))); i ? c.lineTo(...p) : c.moveTo(...p); } c.stroke(); this.mesh.forEach(m => Overlay.knob(...S(...m), '#ff7a3d', 7)); }
    else { c.beginPath(); this.q.forEach((p, i) => i ? c.lineTo(...S(...p)) : c.moveTo(...S(...p))); c.closePath(); c.stroke(); this.handles().forEach((m, i) => Overlay.knob(...S(...m), '#ff7a3d', i % 2 ? 5.5 : 7.5)); if (this.mode !== 'distort') { const r = this.rotKnob(), q = this.handles()[1]; c.beginPath(); c.moveTo(...S(...q)); c.lineTo(...r); c.stroke(); Overlay.knob(...r, '#35c26b', 8); } }
  },
};
const rotP = (p, c, a) => { const x = p[0] - c[0], y = p[1] - c[1], k = Math.cos(a), s = Math.sin(a); return [c[0] + x * k - y * s, c[1] + x * s + y * k]; };
const isPara = q => Math.abs(q[0][0] + q[2][0] - q[1][0] - q[3][0]) < .01 && Math.abs(q[0][1] + q[2][1] - q[1][1] - q[3][1]) < .01;
const mulA = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
function homog(q) { const [p0, p1, p2, p3] = q; const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], dx3 = p0[0] - p1[0] + p2[0] - p3[0], dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], dy3 = p0[1] - p1[1] + p2[1] - p3[1]; const det = dx1 * dy2 - dx2 * dy1 || 1e-9, g = (dx3 * dy2 - dx2 * dy3) / det, k = (dx1 * dy3 - dx3 * dy1) / det; const a = p1[0] - p0[0] + g * p1[0], b = p3[0] - p0[0] + k * p3[0], d = p1[1] - p0[1] + g * p1[1], e = p3[1] - p0[1] + k * p3[1]; return (u, v) => { const w = Math.max(.02, g * u + k * v + 1); return [(a * u + b * v + p0[0]) / w, (d * u + e * v + p0[1]) / w]; }; }

/* ───────── 캔버스 자르기 ───────── */
const Crop = {
  on: false, start() { this.on = true; this.r = { x: 0, y: 0, w: D.w, h: D.h }; this.rot = 0; this.res = false; this.keep = false; View.r = 0; View.fit(); }, stop() { this.on = false; Overlay.touch(); },
  hs() { const r = this.r; return [[r.x, r.y], [r.x + r.w / 2, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h / 2], [r.x + r.w, r.y + r.h], [r.x + r.w / 2, r.y + r.h], [r.x, r.y + r.h], [r.x, r.y + r.h / 2]]; },
  down(p) { let b = 30, i = -1; this.hs().forEach((q, k) => { const s = View.toScr(...q), d = Math.hypot(s[0] - p.sx, s[1] - p.sy); if (d < b) { b = d; i = k; } }); this.g = { i, p, r: { ...this.r } }; },
  move(p) { const g = this.g; if (!g) return; const dx = Math.round(p.x - g.p.x), dy = Math.round(p.y - g.p.y), r = { ...g.r }; if (g.i < 0) { r.x += dx; r.y += dy; } else { const X = [-1, 0, 1, 1, 1, 0, -1, -1][g.i], Y = [-1, -1, -1, 0, 1, 1, 1, 0][g.i], as = g.r.w / g.r.h; if (X < 0) { r.x += dx; r.w -= dx; } if (X > 0) r.w += dx; if (Y < 0) { r.y += dy; r.h -= dy; } if (Y > 0) r.h += dy; if (this.keep || I.shift) { if (X) { const h0 = r.h; r.h = Math.round(r.w / as); if (Y < 0) r.y += h0 - r.h; } else { r.w = Math.round(r.h * as); } } } const M = E.cap.max; if (r.w < 8 || r.h < 8 || r.w > M || r.h > M) return; const s = (v, t) => Math.abs(v - t) < 6 / View.z ? t : v; if (g.i < 0) { r.x = s(r.x, 0); r.y = s(r.y, 0); } this.r = r; Overlay.touch(); UI.cropInfo(); },
  up() { this.g = null; }, apply(res) { const r = this.r; this.on = false; if (res) L.crop(0, 0, D.w, D.h, res); else L.crop(r.x, r.y, r.w, r.h, null, this.rot); },
  draw(c) { if (!this.on) return; const S = View.toScr.bind(View), r = this.r, cc = [r.x + r.w / 2, r.y + r.h / 2], q = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]].map(p => S(...rotP(p, cc, this.rot))); c.save(); c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.rect(0, 0, View.W, View.H); q.slice().reverse().forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fill('evenodd'); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); q.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.stroke(); c.globalAlpha = .4; c.beginPath(); for (const t of [1 / 3, 2 / 3]) { const m = (a, b) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; c.moveTo(...m(q[0], q[1])); c.lineTo(...m(q[3], q[2])); c.moveTo(...m(q[0], q[3])); c.lineTo(...m(q[1], q[2])); } c.stroke(); c.restore(); this.hs().forEach(p => Overlay.knob(...S(...rotP(p, cc, this.rot)), '#ff7a3d', 7)); },
};

/* ───────── 화면 위 안내선 ───────── */
const Overlay = {
  cv: null, c: null, dirty: true, cur: null,
  init(cv) { this.cv = cv; this.c = cv.getContext('2d'); }, touch() { this.dirty = true; },
  knob(x, y, col = '#ff7a3d', r = 8) { const c = this.c; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = col; c.stroke(); },
  draw() {
    this.dirty = false; const c = this.c, k = View.dpr; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, View.W, View.H); if (!D || V3.on) return; Guide.draw(c); Sel.draw(c); Tr.draw(c); Crop.draw(c); Adj.draw(c); if (Txt.cur) Txt.draw(c);
    if (QS.sh && QS.sh.edit) { const n = QS.nodes(); n.forEach(p => this.knob(...View.toScr(...p), '#2f9bff', 7.5)); }
    const u = this.cur; if (u && P.cursor && !Stroke.cur && Tools.brushy()) { const b = Tools.brush(), r = Math.max(1.5, (Tools.tool === 'liquify' ? Liq.size : sizePx(b)) / 2 * View.z); c.lineWidth = 2.4; c.strokeStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(u[0], u[1], r, r * (b.px ? 1 : Math.max(.12, b.round)), b.rot + View.r, 0, TAU); c.stroke(); c.lineWidth = 1.1; c.strokeStyle = 'rgba(255,255,255,.95)'; c.stroke(); }
  },
};

/* ───────── 도구 전환 ───────── */
const Tools = {
  tool: 'paint', sel: { paint: null, smudge: null, erase: null }, prev: 'paint',
  brush(t = this.tool) { const k = t === 'smudge' || t === 'erase' ? t : 'paint'; return Lib.byId[this.sel[k]] || Lib.sets.find(s => s.brushes.length).brushes[0]; },
  brushy() { return ['paint', 'smudge', 'erase', 'clone', 'liquify'].includes(this.tool) || (Adj.on && Adj.pencil); },
  isLive() { return Tr.on || Adj.on || Crop.on || !!Txt.cur || !!(QS.sh && QS.sh.edit); },
  cancelLive() { if (QS.sh && QS.sh.edit) { QS.sh = null; Stroke.cancel(); return true; } if (Sel.path) { Sel.path.length = Math.max(0, (Sel.seg0 || 1) - 1); Sel.seg0 = Sel.path.length; if (!Sel.path.length) Sel.path = null; Overlay.touch(); return true; } if (Tr.on) { if (!Tr.back()) toast('변형 전 상태예요. ✕를 누르면 취소돼요'); return true; } if (Liq.on) { Liq.back(); return true; } if (Adj.on) { Adj.back(); return true; } if (Crop.on || Txt.cur) return true; return false; },
  /* 진행 중이던 것을 확정 */
  settle() { if (QS.sh && QS.sh.edit) { Stroke.end(); } else if (Stroke.cur) Stroke.end(); if (Fill.cur) Fill.end(); if (Tr.on) Tr.commit(); if (Adj.on) Adj.commit(); if (Txt.cur) Txt.done(); if (Crop.on) Crop.stop(); Sel.path = null; },
  set(t) {
    if (!D) return; if (t === this.tool && ['transform', 'select', 'crop', 'guide'].includes(t)) { this.settle(); t = this.prev; } else this.settle(); if (['paint', 'smudge', 'erase', 'fill'].includes(this.tool)) this.prev = this.tool; const was = this.tool; this.tool = t;
    if (t === 'transform' && !Tr.start()) { this.tool = ['paint', 'smudge', 'erase', 'fill'].includes(was) ? was : 'paint'; } if (t === 'crop') Crop.start(); if (t === 'clone') { if (!Doc.check()) this.tool = 'paint'; else Adj.cloneStart(); } Overlay.cur = null; Overlay.touch(); UI.syncTool();
  },
  /* 화면에서 오는 점들 */
  down(p) {
    if (V3.on) return V3.down(p); const t = this.tool; if (QS.sh && QS.sh.edit) { const n = QS.nodes(); let b = 26, k = -1; n.forEach((q, i) => { const s = View.toScr(...q), d = Math.hypot(s[0] - p.sx, s[1] - p.sy); if (d < b) { b = d; k = i; } }); if (k >= 0) { this.qn = { k }; return true; } let near = 1e9; const q = QS.pathOf(QS.sh.cur).map(a => View.toScr(...a)); for (let i = 1; i < q.length; i++) near = Math.min(near, segDist([p.sx, p.sy], q[i - 1], q[i])); if (near < 14) { this.qn = { k: -1, x: p.x, y: p.y }; return true; } QS.sh.edit = false; Stroke.end(); }
    if (Txt.cur) return Txt.down(p); if (Adj.on) return Adj.down(p); if (t === 'guide') return Guide.down(p); if (t === 'select') return Sel.down(p); if (t === 'transform') return Tr.down(p); if (t === 'crop') return Crop.down(p); if (t === 'fill') { if (!Fill.start(p.x, p.y, p.sx)) return false; return true; }
    if (t === 'clone') return Adj.cloneDown(p); if (!Doc.check()) return false; const b = this.brush(); Stroke.begin(p, { brush: b, target: Doc.target(), kind: t === 'paint' ? 'paint' : t }); return true;
  },
  move(p) { if (V3.on) return V3.move(p); if (this.qn) { const q = this.qn; if (q.k >= 0) QS.moveNode(q.k, p.x, p.y); else { QS.shift(p.x - q.x, p.y - q.y); q.x = p.x; q.y = p.y; } return; } if (Stroke.cur) { if (Stroke.cur.held) QS.drag(p.x, p.y); else Stroke.add(p); return; } if (Txt.cur) return Txt.move(p); if (Adj.on) return Adj.move(p); const t = this.tool; if (t === 'guide') Guide.move(p); else if (t === 'select') Sel.move(p); else if (t === 'transform') Tr.move(p); else if (t === 'crop') Crop.move(p); else if (t === 'fill') Fill.drag(p.sx); else if (t === 'clone') Adj.cloneMove(p); },
  up(p) { if (V3.on) return V3.up(p); if (this.qn) { this.qn = null; return; } if (Stroke.cur) { if (Stroke.cur.held && QS.sh) { QS.sh.edit = true; QS.sh.grab = null; UI.shapeBar(QS); Overlay.touch(); } else Stroke.end(); return; } if (Txt.cur) return Txt.up(p); if (Adj.on) return Adj.up(p); const t = this.tool; if (t === 'guide') Guide.up(p); else if (t === 'select') Sel.up(p); else if (t === 'transform') Tr.up(p); else if (t === 'crop') Crop.up(p); else if (t === 'fill') Fill.end(); else if (t === 'clone') Adj.cloneUp(p); },
  cancel() { if (V3.on) return V3.cancel(); this.qn = null; if (Stroke.cur && !(QS.sh && QS.sh.edit)) Stroke.cancel(); Fill.cancel(); if (Tr.g) { Tr.back(); Tr.g = null; } Sel.cancel(); Crop.g = null; Adj.g = null; Guide.drag = null; },
};

/* ───────── 펜·손가락·마우스 입력 ───────── */
const I = {
  t: new Map, main: null, g: null, pen: false, shift: false, space: false, extra: false, log: [],
  init(st) {
    const o = { passive: false }; for (const k of ['touchstart', 'touchmove', 'touchend']) st.addEventListener(k, e => e.preventDefault(), o); // 아이패드의 글씨 인식(스크리블)이 짧은 획을 가로채지 않게
    st.addEventListener('pointerdown', e => this.down(e)); st.addEventListener('pointermove', e => this.move(e)); st.addEventListener('pointerup', e => this.up(e)); st.addEventListener('pointercancel', e => this.up(e, true)); st.addEventListener('pointerleave', () => { Overlay.cur = null; Overlay.touch(); });
    st.addEventListener('contextmenu', e => e.preventDefault()); for (const k of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(k, e => e.preventDefault(), o); document.addEventListener('dblclick', e => e.preventDefault(), o);
    st.addEventListener('wheel', e => { e.preventDefault(); if (V3.on) { V3.zoom(Math.exp(-e.deltaY * .002)); return; } const [x, y] = this.xy(e); if (e.ctrlKey || e.metaKey || !e.shiftKey && e.deltaMode === 0 && Math.abs(e.deltaY) >= 50 && !e.deltaX) View.zoomAt(x, y, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016))); else if (e.shiftKey) View.zoomAt(x, y, 1, e.deltaY * .002); else { View.x -= e.deltaX; View.y -= e.deltaY; View.touch(); } }, o);
  },
  xy(e) { const r = this.r || (this.r = $('#stage').getBoundingClientRect()); return [e.clientX - r.left, e.clientY - r.top]; },
  pt(e) {
    const [sx, sy] = this.xy(e), [x, y] = View.toDoc(sx, sy); let p = .62, tilt = 0, az = 0; if (e.pointerType === 'pen') { p = pressCurve(e.pressure || .02); let al = e.altitudeAngle, a = e.azimuthAngle; if (al == null) { const tx = (e.tiltX || 0) * Math.PI / 180, ty = (e.tiltY || 0) * Math.PI / 180; a = Math.atan2(Math.tan(ty), Math.tan(tx)); al = Math.atan(1 / Math.max(1e-4, Math.hypot(Math.tan(tx), Math.tan(ty)))); } tilt = clamp((1 - al / (Math.PI / 2) - .38) / .45); az = (a || 0) - View.r; } return { x, y, sx, sy, p, tilt, az, tw: (e.twist || 0) * Math.PI / 180, t: e.timeStamp || performance.now(), type: e.pointerType };
  },
  canFinger() { return V3.on || !Tools.brushy() && Tools.tool !== 'fill' || P.finger === 'on' || (P.finger === 'auto' && !this.pen); },
  down(e) {
    if (!D) return; this.r = null; const st = $('#stage'); try { st.setPointerCapture(e.pointerId); } catch (_) { } document.activeElement && document.activeElement !== document.body && document.activeElement.blur && !Txt.cur && document.activeElement.blur();
    if (e.pointerType === 'touch') {
      if (this.main && this.main.type !== 'touch') { if (QS.sh && !QS.sh.edit) { QS.sh.perf = true; QS.perfect(); } this.extra = true; return; }
      const [x, y] = this.xy(e); this.t.set(e.pointerId, { x, y, x0: x, y0: y }); const n = this.t.size;
      if (n === 1) { this.t0 = performance.now(); this.mvd = 0; if (this.canFinger()) this.begin(e); else this.one = { x, y }; if (P.longDrop && !V3.on && (Tools.brushy() || Tools.tool === 'fill')) { clearTimeout(this.lp); this.lp = setTimeout(() => { if (this.t.size === 1 && this.mvd < 9) { if (this.main) { Tools.cancel(); this.main = null; } const q = this.t.get(e.pointerId); if (q) { Drop.start(q.x, q.y); this.drop = e.pointerId; } } }, P.dropMs); } return; }
      clearTimeout(this.lp); if (this.drop != null) return;
      if (this.main) { if (QS.sh && !QS.sh.edit) { QS.sh.perf = true; QS.perfect(); this.extra = true; return; } const s = Stroke.cur; if ((s && performance.now() - this.t0 > 260 && this.mvd > 26) || (!s && Tools.tool !== 'fill' && performance.now() - this.t0 > 300 && this.mvd > 20)) { this.extra = true; return; } Tools.cancel(); clearTimeout(this.hold); this.main = null; }
      this.one = null; this.gStart(n); return;
    }
    if (e.pointerType === 'pen') { this.pen = true; if (this.g) { this.g = null; } this.t.clear(); this.one = null; clearTimeout(this.lp); }
    if (this.main) { const m = this.main; this.main = null; Tools.up(m.last); } // 이전 획이 안 끝났으면 먼저 마무리
    if (e.button === 1 || this.space || e.button === 2 && e.pointerType === 'mouse') { this.pan = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; } if (e.altKey && !V3.on) { const [x, y] = this.xy(e); Drop.start(x, y); this.drop = e.pointerId; return; }
    this.begin(e);
  },
  begin(e) { const p = this.pt(e); this.main = { id: e.pointerId, type: e.pointerType, last: p }; this.extra = false; this.mvd = 0; if (Tools.down(p) === false) { this.main = null; return; } this.armHold(p); },
  armHold(p) { clearTimeout(this.hold); this.ha = p; if (Stroke.cur && !Stroke.cur.held) this.hold = setTimeout(() => { if (this.main && Stroke.cur) QS.try(); }, P.holdMs); },
  move(e) {
    if (!D) return; if (this.pan && this.pan.id === e.pointerId) { if (V3.on) V3.orbit(e.clientX - this.pan.x, e.clientY - this.pan.y); else { View.x += e.clientX - this.pan.x; View.y += e.clientY - this.pan.y; View.touch(); } this.pan.x = e.clientX; this.pan.y = e.clientY; return; } if (this.drop === e.pointerId) { Drop.move(...this.xy(e)); return; }
    const T = this.t.get(e.pointerId); if (T) { const [x, y] = this.xy(e); T.x = x; T.y = y; this.mvd = Math.max(this.mvd || 0, Math.hypot(x - T.x0, y - T.y0)); if (this.g) { this.gMove(); return; } if (this.one) { if (this.mvd > 6) { View.x += x - this.one.x; View.y += y - this.one.y; View.touch(); } this.one = { x, y }; return; } }
    if (!this.main || this.main.id !== e.pointerId) { if (e.pointerType !== 'touch' && !this.main) { Overlay.cur = this.xy(e); if (P.cursor) Overlay.touch(); } return; }
    const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : null; for (const c of ev && ev.length ? ev : [e]) { const p = this.pt(c); this.main.last = p; if (!T) this.mvd = Math.max(this.mvd, 99); Tools.move(p); } const p = this.main.last; if (this.ha && Math.hypot(p.sx - this.ha.sx, p.sy - this.ha.sy) > 4) this.armHold(p); Overlay.cur = [p.sx, p.sy];
  },
  up(e, cancel) {
    if (!D) return; clearTimeout(this.lp); if (this.pan && this.pan.id === e.pointerId) { this.pan = null; return; } if (this.drop === e.pointerId) { this.drop = null; this.t.delete(e.pointerId); Drop.end(); return; }
    const had = this.t.delete(e.pointerId); if (this.main && this.main.id === e.pointerId) { clearTimeout(this.hold); const p = cancel ? this.main.last : this.pt(e); p.p = this.main.last.p; const m = this.main; this.main = null; if (cancel && m.type === 'touch') Tools.cancel(); else { Tools.up(p); } this.extra = false; Overlay.cur = null; return; }
    if (had) { if (this.g) this.gUp(cancel); if (!this.t.size) this.one = null; } if (e.pointerType === 'touch' && !this.t.size) this.extra = false;
  },
  /* 여러 손가락 */
  gStart(n) { const p = [...this.t.values()]; p.forEach(q => { q.x0 = q.x; q.y0 = q.y; }); this.g = { n, max: Math.max(n, this.g ? this.g.max : 0), t: this.g ? this.g.t : performance.now(), z0: View.z, s: this.gs(p), mv: 0, turns: 0, rot: 0 }; clearTimeout(this.rep); clearInterval(this.rep2); if (n <= 3) this.rep = setTimeout(() => { if (this.g && this.g.mv < 10 && (n === 2 ? P.tapUndo : P.tapRedo)) { this.g.rep = true; const f = () => n === 2 ? H.undo() : H.redo(); f(); this.rep2 = setInterval(f, 160); } }, 650); },
  gs(p) { const a = p[0], b = p[1] || p[0]; return { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x) }; },
  gMove() {
    const g = this.g, p = [...this.t.values()]; if (p.length < g.n) return; const c = this.gs(p), s = g.s; g.mv = Math.max(g.mv, ...p.map(q => Math.hypot(q.x - q.x0, q.y - q.y0))); if (g.mv > 10) { clearTimeout(this.rep); clearInterval(this.rep2); } if (g.rep) return;
    if (V3.on) { if (g.mv > 6) { V3.panBy(c.x - s.x, c.y - s.y); V3.zoom(c.d / s.d); } g.s = c; return; }
    if (g.n === 3) { const dx = c.x - s.x, q = p[0], tx = q.x - q.x0; if (Math.abs(dx) > 3) { const k = Math.sign(dx); if (g.dir && k !== g.dir && Math.abs(q.x - (g.tx ?? q.x0)) > 40) { g.turns++; g.tx = q.x; } if (!g.dir) g.tx = q.x0; g.dir = k; } g.s = c; g.dy = q.y - q.y0; g.dx = tx; return; } if (g.n > 3 || g.mv < 7) { if (g.n <= 3) return; g.s = c; return; }
    let r = Math.atan2(Math.sin(c.a - s.a), Math.cos(c.a - s.a)); if (!P.rotate) r = 0; else { g.rot += r; if (!g.ro) { if (Math.abs(g.rot) < .12) r = 0; else { g.ro = true; r = 0; } } } g.v = c.d / s.d; View.x += c.x - s.x; View.y += c.y - s.y; View.zoomAt(c.x, c.y, c.d / s.d, r); g.s = c;
  },
  gUp() {
    const g = this.g; clearTimeout(this.rep); clearInterval(this.rep2); if (this.t.size) { if (!g.fin) { g.fin = performance.now(); } return; } this.g = null; const dt = performance.now() - g.t; if (g.rep || V3.on) return;
    if (dt < 380 && g.mv < 14) { if (g.max === 2 && P.tapUndo) H.undo(); else if (g.max === 3 && P.tapRedo) H.redo(); else if (g.max >= 4 && P.tapFull) UI.full(); return; }
    if (g.max === 3) { if (g.turns >= 2 && P.scrub) { if (L.clear()) toast('레이어를 비웠어요'); } else if (g.dy > 60 && Math.abs(g.dx) < g.dy && P.swipe3) UI.clipMenu(); return; }
    if (g.max === 2) { if (P.quickPinch && dt < 430 && View.z < g.z0 * .72) { View.fit(); return; } const k = Math.PI / 2, n = Math.round(View.r / k) * k; if (Math.abs(View.r - n) < .055 && View.r !== n) View.zoomAt(View.W / 2, View.H / 2, 1, n - View.r); }
  },
};
/* 스포이드 */
const Drop = {
  start(x, y) { this.old = Color.rgb; $('#loupe').classList.add('on'); this.move(x, y); }, pick(x, y) { const [a, b] = View.toDoc(x, y); if (a < 0 || b < 0 || a >= D.w || b >= D.h) return null; const d = E.read(E.comp, { x0: a | 0, y0: b | 0, x1: (a | 0) + 1, y1: (b | 0) + 1 }); return d[3] ? [d[0], d[1], d[2]].map(v => Math.min(1, v / d[3])) : null; },
  move(x, y) { const c = this.pick(x, y); if (c) this.c = c; const l = $('#loupe'); l.style.left = x + 'px'; l.style.top = y + 'px'; l.style.setProperty('--n', rgb2hex(this.c || this.old)); l.style.setProperty('--o', rgb2hex(this.old)); l.dataset.n = this.c ? colorName(this.c) : ''; }, end() { $('#loupe').classList.remove('on'); if (this.c) Color.set(this.c); this.c = null; if (this.cb) { this.cb(); this.cb = null; } },
};
