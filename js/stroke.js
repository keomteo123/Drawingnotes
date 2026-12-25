'use strict';
/* ───────── 획: 입력 → 보정 → 도장 찍기 → 레이어 ───────── */
const docScale = () => clamp(Math.max(D.w, D.h) / 2048, .4, 2.5);
const sizePx = (b, s = b.size) => { const k = b.px ? 1 : docScale() / (P.dynSize ? clamp(View.z * 1.5, .1, 8) : 1), mn = b.min * (b.px ? 1 : 1), mx = b.max * k; return b.px ? Math.max(1, Math.round(lerp(b.min, b.max, s))) : mn + Math.max(0, mx - mn) * Math.pow(s, 1.8); };
function pressCurve(p) { const c = P.press; for (let i = 1; i < c.length; i++) if (p <= c[i][0] || i === c.length - 1) { const a = c[i - 1], b = c[i], t = clamp((p - a[0]) / Math.max(1e-4, b[0] - a[0])); return clamp(lerp(a[1], b[1], t)); } return p; }

/* 도장 생성기 */
class Gen {
  constructor(b, size, color, o = {}) { this.b = b; this.size = size; this.color = color; this.o = o; this.seed = o.seed || 1; this.buf = new Float32Array(12 * 512); this.syms = o.syms || null; this.reset(); }
  reset() { this.R = rng(this.seed); this.next = 0; this.d = 0; this.n = 0; this.cnt = 0; this.dir = 0; this.total = 0; const b = this.b, R = this.R; this.sj = [(R() - .5) * b.sH, (R() - .5) * b.sS, (R() - .5) * b.sL]; this.hsv = rgb2hsv(this.color); }
  push(...v) { if ((this.n + 1) * 12 > this.buf.length) { const t = new Float32Array(this.buf.length * 2); t.set(this.buf); this.buf = t; } this.buf.set(v, this.n++ * 12); }
  /* 점 하나: q=[x,y,필압,기울기0~1,방위각,돌림,속도0~1] */
  stamp(q, dir) {
    const b = this.b, R = this.R, pr = q[2], o = this.o; let s = this.size * lerp(1, Math.max(.02, pr), b.pSize) * (1 + b.tiltS * q[3] * q[3] * 1.6) * (1 - b.spS * q[6] * .9); let a = b.flow * lerp(1, pr, b.pOp) * lerp(1, pr * pr, b.pFlow) * (1 - b.tiltO * q[3] * .8) * (1 - b.spO * q[6] * .9);
    let tp = 1; const L0 = this.size * 14; if (b.tIn && !o.noTaper) tp = Math.min(tp, this.d / (b.tIn * L0)); if (b.tOut && this.total && !o.noTaper) tp = Math.min(tp, Math.max(0, this.total - this.d) / (b.tOut * L0)); if (tp < 1) { tp = Math.sin(clamp(tp) * Math.PI / 2); s *= lerp(1, Math.max(.04, tp), b.tSize); a *= lerp(1, tp, b.tOp); }
    if (b.fall) a *= Math.max(0, 1 - this.d * b.fall / (this.size * 30));
    const cnt = Math.max(1, Math.round(b.count * (1 - b.countRnd * R())));
    for (let k = 0; k < cnt; k++) {
      let S = s * (1 - b.jSize * R()), A = a * (1 - b.jOp * R()), x = q[0], y = q[1];
      if (b.scatter) { const t = (R() - .5) * 2, u = (R() - .5) * 2, r = b.scatter * s * .5; x += -Math.sin(dir) * t * r + Math.cos(dir) * u * r * .5; y += Math.cos(dir) * t * r + Math.sin(dir) * u * r * .5; }
      if (S < 1.2 && !b.px) { A *= Math.max(.12, S / 1.2); S = 1.2; }
      let rot = b.rot + b.follow * dir + b.azim * q[4] + b.roll * q[5] + (b.rotRnd ? (R() - .5) * TAU * b.rotRnd : 0), asp = Math.max(.03, b.round * lerp(1, pr, b.roundP)), fl = b.flip && R() < .5 ? -1 : 1;
      let c = this.color; if (b.jH || b.jS || b.jL || b.jD || b.jSec || b.sH || b.sS || b.sL || b.pH || b.pS || b.pL || b.pSec) { const v = this.hsv, j = this.sj; c = hsv2rgb([v[0] + j[0] + (R() - .5) * b.jH + (pr - .5) * b.pH, clamp(v[1] + j[1] + (R() - .5) * b.jS * 2 + (pr - .5) * b.pS * 2), clamp(v[2] + j[2] + R() * b.jL - R() * b.jD + (pr - .5) * b.pL * 2)]); const m = clamp(R() * b.jSec + pr * b.pSec); if (m) c = c.map((x, i) => lerp(x, Color.rgb2[i], m)); }
      const gx = b.gmode === 'move' ? 0 : 0; if (b.px) { S = Math.max(1, Math.round(S)); x = Math.floor(x - S / 2 + .5) + S / 2; y = Math.floor(y - S / 2 + .5) + S / 2; rot = 0; }
      A = clamp(A); this.push(x, y, S, rot, c[0], c[1], c[2], A, asp, gx, 0, fl);
      if (this.syms) for (const m of this.syms) { const X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5], det = m[0] * m[3] - m[1] * m[2], g = det < 0 ? -1 : 1, cr = Math.cos(rot) * g, sr = Math.sin(rot) * g; this.push(X, Y, S, Math.atan2(m[1] * cr + m[3] * sr, m[0] * cr + m[2] * sr), c[0], c[1], c[2], A, asp, gx, 0, fl * g); }
    }
    this.cnt++; this.last = s;
  }
  seg(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy); if (len > .01) { const t = Math.atan2(dy, dx); if (!this.cnt) this.dir = t; else { let e = t - this.dir; e = Math.atan2(Math.sin(e), Math.cos(e)); this.dir += e * Math.min(1, .25 + len / Math.max(4, this.size * .5)); } }
    const d0 = this.d; while (this.next <= d0 + len) { const t = len ? (this.next - d0) / len : 0, q = new Array(7); for (let i = 0; i < 7; i++) q[i] = a[i] + (b[i] - a[i]) * t; this.d = this.next; this.stamp(q, this.dir); this.next += Math.max(this.b.px ? .5 : .4, this.b.spacing * Math.max(this.last, this.size * .08) * (this.b.shape === 'round' ? 1 : 1)); if (this.cnt > 60000) break; }
    this.d = d0 + len;
  }
}
/* 도장 그리기 */
function drawStamps(dst, b, data, n, extra) {
  const gl = E.gl; if (!n) return; E.target(dst); const sh = Shapes.get(b.shape), g = b.grain && b.gmode === 'move' ? Grains.get(b.grain) : null;
  E.use('stamp', { uRes: [dst.w, dst.h], uShape: sh, uHasS: !!sh, uHard: b.hard, uHasG: !!g, uG: g, uGP: [b.gs / 512, b.gd, b.gc, b.gb], uPxl: !!b.px, ...extra });
  gl.enable(gl.BLEND); if (b.render === 'glaze') { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); } else { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  gl.bindVertexArray(E.vs); gl.bindBuffer(gl.ARRAY_BUFFER, E.ib);
  for (let i = 0; i < n; i += E.ibN) { const m = Math.min(E.ibN, n - i); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(i * 12, (i + m) * 12)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); }
  gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
}
const strokeUni = (b, o) => ({ uMode: blendIx(b.blend), uWet: b.wet, uBurn: b.burn, uTh: b.th, uEdgeR: Math.max(2, o.size * .09), uHasG: !!(b.grain && b.gmode !== 'move'), uG: b.grain && b.gmode !== 'move' ? Grains.get(b.grain) : null, uGP: [b.gs / 512, b.gd, b.gc, b.gb], uSize: [o.w, o.h] });

const Stroke = {
  cur: null, pk: {},
  /* kind: paint | erase | smudge | clone, target: {tex}, 콜백으로 결과를 다른 곳에 쓸 수도 있음 */
  begin(q, o) {
    if (this.cur) this.end();
    const b = o.brush, tg = o.target; let color = o.color || Color.rgb, kind = o.kind; if (tg.isMask) { const l = kind === 'erase' ? 0 : lumOf(color); color = [l, l, l]; if (kind === 'erase') kind = 'paint'; }
    const size = o.size || sizePx(b); const syms = Guide.syms();
    const s = this.cur = { b, tg, kind, size, color, op: o.op ?? b.op, raw: [], path: [], sm: null, last: null, rect: null, dirty: null, tiles: new Set, o, wet: kind === 'smudge' || (b.mix && kind === 'paint'), t0: performance.now(), p0: q, avg: 0, seed: Math.random() * 1e9 | 0 };
    s.lock = !!(D.active && D.active.alphaLock && tg === D.active); s.g = new Gen(b, size, color, { seed: s.seed, syms, noTaper: o.noTaper }); if (b.dual && !s.wet) { s.b2 = { ...b.dual, render: 'build' }; s.g2 = new Gen(s.b2, size * b.dualScale, [1, 1, 1], { seed: s.seed + 1, syms }); if (!E.stk2) E.stk2 = E.mk(D.w, D.h, 'half'); E.clear(E.stk2); }
    E.copy(tg.tex, E.work); if (!s.wet) E.clear(E.stk); if (kind === 'clone') { s.src = E.tmp(); E.copy(o.srcTex || tg.tex, s.src); }
    if (!o.sink) E.over = { node: tg, tex: E.work };
    this.add(q); return s;
  },
  add(q) { // 원본 점 하나
    const s = this.cur; if (!s || s.held) return; const b = s.b; const pr = q.p; s.raw.push(q);
    const a = s.o.noAssist ? null : Guide.assist(s, q); if (a) { q = { ...q, x: a[0], y: a[1] }; }
    let x = q.x, y = q.y; const sl = Math.max(b.stream, P.globalStream), stb = Math.max(b.stab, P.globalStab), l = s.sm;
    if (l) {
      const dt = clamp(q.t - s.lt, 3, 40);
      if (stb > 0) { (s.win = s.win || []).push([x, y]); const N = 2 + Math.round(stb * 46); while (s.win.length > N) s.win.shift(); x = 0; y = 0; for (const w of s.win) { x += w[0]; y += w[1]; } x /= s.win.length; y /= s.win.length; }
      if (b.motion > 0) { const d = Math.hypot(x - l[0], y - l[1]), dir = Math.atan2(y - l[1], x - l[0]); if (s.md !== undefined) { const e = Math.abs(Math.atan2(Math.sin(dir - s.md), Math.cos(dir - s.md))); if (e > 1 && d < s.size * b.motion) { x = lerp(x, l[0], .8); y = lerp(y, l[1], .8); } } s.md = dir; }
      if (sl > 0) { const k = 1 - Math.pow(sl * .955, dt / 7); x = l[0] + (x - l[0]) * k; y = l[1] + (y - l[1]) * k; }
      const v = Math.hypot(q.x - s.rx, q.y - s.ry) * View.z / dt; s.v = lerp(s.v, clamp(v / 3), .25);
    } else s.v = 0;
    s.pr = l ? lerp(s.pr, pr, .55) : pr; s.lt = q.t; s.rx = q.x; s.ry = q.y;
    const n = [x, y, s.pr, q.tilt || 0, q.az || 0, q.tw || 0, s.v]; if (l && Math.hypot(n[0] - l[0], n[1] - l[1]) < .15 / Math.max(.3, View.z)) { l[2] = Math.max(l[2], n[2]); return; }
    s.sm = n; this.curve(n);
  },
  curve(n) { // 2차 곡선으로 부드럽게 잇기
    const s = this.cur, A = s.k1, B = s.k2; if (!B) { s.k2 = n; s.mid = n; s.path.push(n); return; }
    const m = B.map((v, i) => (v + n[i]) / 2), a = s.mid, len = Math.hypot(m[0] - a[0], m[1] - a[1]) + 1, N = clamp(Math.ceil(len / Math.max(2, s.size * .12)), 1, 40); let pv = a;
    for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t, c = m.map((v, j) => u * u * a[j] + 2 * u * t * B[j] + t * t * v); this.seg(pv, c); pv = c; }
    s.k1 = B; s.k2 = n; s.mid = m;
  },
  seg(a, b) { const s = this.cur; s.path.push(b); s.g.seg(a, b); s.g2 && s.g2.seg(a, b); },
  /* 쌓인 도장을 화면에 */
  flush() {
    const s = this.cur; if (!s) return false; const g = s.g; if (!g.n && !s.redo) return false; const b = s.b; let r = s.redo || null; s.redo = null;
    const W = D.w, HH = D.h, bb = (G, br) => { for (let i = 0; i < G.n; i++) { const o = i * 12, x = G.buf[o], y = G.buf[o + 1], q = G.buf[o + 2] * .5 * (br.shape === 'round' && !br.px ? 1 : 1.42) + 2; const x0 = x - q, y0 = y - q, x1 = x + q, y1 = y + q; if (x1 < 0 || y1 < 0 || x0 > W || y0 > HH) continue; if (!r) r = { x0, y0, x1, y1 }; else { if (x0 < r.x0) r.x0 = x0; if (y0 < r.y0) r.y0 = y0; if (x1 > r.x1) r.x1 = x1; if (y1 > r.y1) r.y1 = y1; } const e = b.wet || b.burn ? s.size * .1 + 2 : 0; for (let v = Math.max(0, (y0 - e) / TILE | 0), V = Math.min(HH - 1, y1 + e) / TILE | 0; v <= V; v++) for (let u = Math.max(0, (x0 - e) / TILE | 0), U = Math.min(W - 1, x1 + e) / TILE | 0; u <= U; u++) s.tiles.add(v * 512 + u); } };
    bb(g, b); if (s.g2) { drawStamps(E.stk2, s.b2, s.g2.buf, s.g2.n); s.g2.n = 0; }
    if (s.wet) this.wet(s); else drawStamps(E.stk, b, g.buf, g.n); g.n = 0;
    const e = b.wet || b.burn ? s.size * .1 + 3 : 0; if (r && e) r = { x0: r.x0 - e, y0: r.y0 - e, x1: r.x1 + e, y1: r.y1 + e }; r = rClip(r, W, HH); if (!r) return false; s.rect = rUnion(s.rect, r);
    if (!s.wet) E.pass('stroke', E.work, { uT: s.tg.tex, uS: E.stk, uS2: E.stk2, uHasD: !!s.g2, uDMode: b.dualMode, uOp: s.op * b.oMax, uKind: { paint: 0, erase: 1, clone: 2 }[s.kind], uLock: s.lock, uSel: Sel.tex, uHasSel: Sel.on, uC: s.src, uOff: s.o.off || [0, 0], ...strokeUni(b, { size: s.size, w: W, h: HH }) }, r);
    if (s.o.sink) s.o.sink(r); else E.touch(r); return true;
  },
  /* 문지르기 / 물감 섞기: 도장마다 밑색을 집어 다시 바름 */
  wet(s) {
    const gl = E.gl, b = s.b, g = s.g, sm = s.kind === 'smudge', N = s.size <= 48 ? 64 : s.size <= 120 ? 128 : 256; const pk = this.pk[N] || (this.pk[N] = [E.mk(N, N, 'half'), E.mk(N, N, 'half')]);
    const sh = Shapes.get(b.shape), gr = b.grain && b.gmode === 'move' ? Grains.get(b.grain) : null, sz = [D.w, D.h], pull = sm ? lerp(.35, .985, Math.pow(s.op, .6)) : b.pull, ch = sm ? 0 : b.charge; const step = this.syms ? 1 : 1;
    const nsym = g.syms ? g.syms.length + 1 : 1; s.pks = s.pks || []; 
    for (let i = 0; i < g.n; i += step) {
      const o = i * 12, x = g.buf[o], y = g.buf[o + 1], S = Math.max(2, g.buf[o + 2]), a = g.buf[o + 7], K = i % nsym; let p = s.pks[K]; if (!p) p = s.pks[K] = K === 0 ? { t: pk, i: 0, f: 1 } : { t: [E.mk(N, N, 'half'), E.mk(N, N, 'half')], i: 0, f: 1, own: 1 };
      E.pass('pickup', p.t[1 - p.i], { uT: p.t[p.i], uW: E.work, uBox: [x, y, S * 1.1, S * 1.1], uK: p.f ? 1 : 1 - pull, uSize: sz }); p.i = 1 - p.i; if (p.f) { p.f = 0; if (sm) continue; }
      const R = rClip({ x0: x - S * .75 - 2, y0: y - S * .75 - 2, x1: x + S * .75 + 2, y1: y + S * .75 + 2 }, D.w, D.h); if (!R) continue; E.target(E.work, R);
      const U = { uRes: sz, uShape: sh, uHasS: !!sh, uHard: b.hard, uHasG: !!gr, uG: gr, uGP: [b.gs / 512, b.gd, b.gc, b.gb], uPick: p.t[p.i], uHasPick: true, uCharge: ch, uSel: Sel.tex, uHasSel: Sel.on, uPS: 1 / (S * 1.1), uPass: 0 };
      const d = g.buf.slice(o, o + 12); d[7] = sm ? Math.min(1, a * 1.15 + .1) : a * s.op; gl.bindVertexArray(E.vs); gl.bindBuffer(gl.ARRAY_BUFFER, E.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); if (s.lock) gl.colorMask(true, true, true, false);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); E.use('stamp', U); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); U.uPass = 1; E.use('stamp', U); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true);
    }
  },
  /* 경로 전체를 다시 그림 (끝 가늘게 / 도형 보정) */
  rebuild(path, total) {
    const s = this.cur; s.redo = s.rect; s.rect = null; s.path = path; if (s.wet) { E.copy(s.tg.tex, E.work); s.pks && s.pks.forEach(p => { p.f = 1; }); } else E.clear(E.stk); if (s.g2) E.clear(E.stk2);
    let L0 = 0; for (let i = 1; i < path.length; i++) L0 += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    for (const g of [s.g, s.g2]) if (g) { g.reset(); g.total = total === false ? 0 : L0; for (let i = 1; i < path.length; i++) g.seg(path[i - 1], path[i]); } this.flush();
  },
  finish() { // 손을 뗐을 때: 남은 구간 마무리
    const s = this.cur; if (!s || s.held) return; const r = s.raw[s.raw.length - 1];
    if (s.k2 && r) { const e = [...s.k2]; const cu = Guide.assist(s, r); e[0] = cu ? cu[0] : r.x; e[1] = cu ? cu[1] : r.y; if (s.path.length > 1 || Math.hypot(e[0] - s.mid[0], e[1] - s.mid[1]) > .4) { this.seg(s.mid, s.k2); if (Math.hypot(e[0] - s.k2[0], e[1] - s.k2[1]) > .3) this.seg(s.k2, e); } }
    if (!s.g.cnt) { const q = [...(s.k2 || s.mid)]; q[2] = Math.max(q[2], ...s.raw.map(p => p.p), .25); s.g.d = 1e9; s.g.stamp(q, 0); if (s.g2) { s.g2.stamp(q, 0); } }
    else if (s.b.tOut && !s.o.noTaper && !s.wet && s.path.length > 2) this.rebuild(s.path);
  },
  end() {
    const s = this.cur; if (!s) return; if (!s.held) this.finish(); this.flush(); this.cur = null; E.over = null; QS.clear();
    if (s.pks) s.pks.forEach(p => p.own && p.t.forEach(t => E.free(t))); if (s.src) E.rel(s.src);
    if (s.o.done) { s.o.done(s); return; } if (!s.rect) return; const lb = { paint: '그리기', erase: '지우기', smudge: '문지르기', clone: '복제 도장' }[s.kind];
    if (s.tg === D.active && s.tg.text) { const t = s.tg.text; s.tg.text = null; UI.sync(); }
    commitPixels(s.tg, E.work, s.rect, lb, s.tiles); D.stat.strokes++; D.stat.ms += performance.now() - s.t0; if (s.kind === 'paint') Color.used();
  },
  cancel() { const s = this.cur; if (!s) return; this.cur = null; E.over = null; QS.clear(); if (s.pks) s.pks.forEach(p => p.own && p.t.forEach(t => E.free(t))); if (s.src) E.rel(s.src); if (s.o.sink) { E.copy(s.tg.tex, E.work); s.o.sink(E.full); } else E.touch(s.rect || E.full); },
};

/* ───── 도형 보정: 그리다가 잠깐 멈추면 반듯한 도형으로 ───── */
const QS = {
  names: { line: '직선', arc: '호', poly: '꺾은선', ellipse: '타원', circle: '원', tri: '삼각형', quad: '사각형', rect: '직사각형', square: '정사각형', polyg: '다각형' },
  sh: null,
  clear() { this.sh = null; UI.shapeBar(null); Overlay.touch(); },
  rdp(p, e) { if (p.length < 3) return p; const a = p[0], b = p[p.length - 1]; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = segDist(p[i], a, b); if (d > m) { m = d; k = i; } } return m > e ? [...this.rdp(p.slice(0, k + 1), e).slice(0, -1), ...this.rdp(p.slice(k), e)] : [a, b]; },
  detect(path) {
    const pts = resample(path, 80); if (pts.length < 6) return null; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, len = 0; pts.forEach((p, i) => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); });
    const diag = Math.hypot(x1 - x0, y1 - y0); if (diag * View.z < 14) return null; const a = pts[0], z = pts[pts.length - 1], chord = Math.hypot(a[0] - z[0], a[1] - z[1]);
    if (chord > len * .2) { const dev = Math.max(...pts.map(p => segDist(p, a, z))); const mid = pts[pts.length >> 1]; const c = { line: { t: 'line', n: [a, z] }, arc: { t: 'arc', n: [a, mid, z] } }; const v = this.rdp(pts, diag * .085); if (v.length > 2 && v.length < 9) c.poly = { t: 'poly', n: v }; let pick = 'arc'; if (dev < chord * .085) pick = 'line'; else if (c.poly) { const e = q => { const l = resample(q, 80); return pts.reduce((s, p) => s + Math.min(...l.map(k => Math.hypot(k[0] - p[0], k[1] - p[1]))), 0) / pts.length; }; if (e(c.poly.n) < e(this.pathOf(c.arc)) * .9) pick = 'poly'; } return { c, pick }; }
    // 닫힌 모양
    let cx = 0, cy = 0; const P0 = pts.slice(0, -1); P0.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= P0.length; cy /= P0.length; let sxx = 0, syy = 0, sxy = 0; P0.forEach(p => { const X = p[0] - cx, Y = p[1] - cy; sxx += X * X; syy += Y * Y; sxy += X * Y; }); const r = .5 * Math.atan2(2 * sxy, sxx - syy); let A = 0, B = 0, ca = Math.cos(r), sa = Math.sin(r); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; P0.forEach(p => { const X = p[0] - cx, Y = p[1] - cy, u = X * ca + Y * sa, v = -X * sa + Y * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }); A = (u1 - u0) / 2; B = Math.max(1, (v1 - v0) / 2); const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2; cx += mu * ca - mv * sa; cy += mu * sa + mv * ca;
    let rot = r; if (A / B < 1.12) rot = 0; const el = { t: 'ellipse', cx, cy, a: A, b: B, rot }, R = (A + B) / 2; const eE = P0.reduce((s, p) => { const X = p[0] - cx, Y = p[1] - cy, u = (X * ca + Y * sa) / A, v = (-X * sa + Y * ca) / B; return s + Math.abs(Math.hypot(u, v) - 1); }, 0) / P0.length;
    let far = 0, fi = 0; P0.forEach((p, i) => { const d = Math.hypot(p[0] - cx, p[1] - cy); if (d > far) { far = d; fi = i; } }); const cyc = [...P0.slice(fi), ...P0.slice(0, fi), P0[fi]]; let v = this.rdp(cyc, diag * .075).slice(0, -1); v = v.filter((p, i) => Math.hypot(p[0] - v[(i + 1) % v.length][0], p[1] - v[(i + 1) % v.length][1]) > diag * .13);
    const c = { ellipse: el, circle: { ...el, t: 'ellipse', a: R, b: R, rot: 0 } }; const pe = q => { const cl = [...q, q[0]]; return P0.reduce((s, p) => { let m = 1e9; for (let i = 1; i < cl.length; i++) m = Math.min(m, segDist(p, cl[i - 1], cl[i])); return s + m; }, 0) / P0.length / (diag / 2); };
    let pick = A / B < 1.12 ? 'circle' : 'ellipse'; if (v.length === 3) c.tri = { t: 'closed', n: v }; if (v.length === 4) { c.quad = { t: 'closed', n: v }; const Q = rectFit(v); c.rect = { t: 'closed', n: Q[0] }; c.square = { t: 'closed', n: Q[1] }; } if (v.length > 4 && v.length < 10) c.polyg = { t: 'closed', n: v };
    if (v.length >= 3 && v.length < 10 && pe(v) < eE * .82) pick = v.length === 3 ? 'tri' : v.length === 4 ? (Q => pe(Q) < .06 ? 'rect' : 'quad')(rectFit(v)[0]) : 'polyg'; return { c, pick };
  },
  pathOf(s) {
    const o = []; if (s.t === 'line') return [s.n[0], s.n[1]]; if (s.t === 'poly') return s.n; if (s.t === 'closed') return [...s.n, s.n[0]];
    if (s.t === 'ellipse') { for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU - Math.PI / 2, x = Math.cos(a) * s.a, y = Math.sin(a) * s.b, c = Math.cos(s.rot), k = Math.sin(s.rot); o.push([s.cx + x * c - y * k, s.cy + x * k + y * c]); } return o; }
    const [a, m, b] = s.n, c = circ3(a, m, b); if (!c) return [a, b]; let A = Math.atan2(a[1] - c[1], a[0] - c[0]), M = Math.atan2(m[1] - c[1], m[0] - c[0]), B = Math.atan2(b[1] - c[1], b[0] - c[0]); const n = v => ((v % TAU) + TAU) % TAU; let d = n(B - A); if (n(M - A) > d) d -= TAU; for (let i = 0; i <= 64; i++) { const t = A + d * i / 64; o.push([c[0] + Math.cos(t) * c[2], c[1] + Math.sin(t) * c[2]]); } return o;
  },
  try() { // 멈춤 감지 시 호출
    const s = Stroke.cur; if (!s || s.held || s.o.noShape || s.b.px || !P.quickShape) return; const base = [...s.path, [s.rx, s.ry, s.pr, 0, 0, 0, 0]]; const d = this.detect(base); if (!d) return; s.held = true; const prs = base.map(p => p[2]).sort((a, b) => a - b); s.avg = Math.max(.3, prs[prs.length * .6 | 0] || .5); this.sh = { ...d, cur: JSON.parse(JSON.stringify(d.c[d.pick])), type: d.pick, grab: null, tail: base[base.length - 1] }; this.apply(); navigator.vibrate && navigator.vibrate(8);
  },
  apply() { const s = Stroke.cur, q = this.pathOf(this.sh.cur), n = s.path[0] || []; const rs = this.sh.cur.t === 'closed' || this.sh.cur.t === 'poly' || this.sh.cur.t === 'line' ? densify(q, 6) : q; Stroke.rebuild(rs.map(p => [p[0], p[1], s.avg, n[3] || 0, n[4] || 0, n[5] || 0, 0])); Overlay.touch(); },
  pick(t) { this.sh.type = t; this.sh.cur = JSON.parse(JSON.stringify(this.sh.c[t])); this.apply(); UI.shapeBar(this); },
  perfect() { const h = this.sh; if (!h) return; if (h.cur.t === 'line') { const [a, b] = h.cur.n, l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 12)) * Math.PI / 12; h.cur.n = [a, [a[0] + Math.cos(t) * l, a[1] + Math.sin(t) * l]]; } else if (h.cur.t === 'ellipse') { const r = (h.cur.a + h.cur.b) / 2; h.cur.a = h.cur.b = r; h.type = 'circle'; } else if (h.cur.t === 'closed') h.cur.n = regular(h.cur.n); else return; h.perf = true; this.apply(); },
  drag(x, y) { // 멈춘 뒤 펜을 계속 움직이면 크기·각도 조절
    const h = this.sh; if (!h) return; if (!h.grab) { h.grab = { x, y, s: JSON.parse(JSON.stringify(h.cur)) }; } const g = h.grab, S = g.s; if (Math.hypot(x - g.x, y - g.y) * View.z < 3 && !g.on) return; g.on = true;
    if (S.t === 'line') h.cur.n = [S.n[0], [x, y]]; else if (S.t === 'arc' || S.t === 'poly') { const n = S.n.slice(); n[n.length - 1] = [x, y]; h.cur.n = n; }
    else { const c = S.t === 'ellipse' ? [S.cx, S.cy] : cent(S.n); const k = Math.hypot(x - c[0], y - c[1]) / Math.max(4, Math.hypot(g.x - c[0], g.y - c[1])), r = Math.atan2(y - c[1], x - c[0]) - Math.atan2(g.y - c[1], g.x - c[0]); if (S.t === 'ellipse') { h.cur.a = S.a * k; h.cur.b = S.b * k; h.cur.rot = S.rot + r; } else h.cur.n = S.n.map(p => { const X = (p[0] - c[0]) * k, Y = (p[1] - c[1]) * k; return [c[0] + X * Math.cos(r) - Y * Math.sin(r), c[1] + X * Math.sin(r) + Y * Math.cos(r)]; }); }
    if (h.perf) { this.perfect(); return; } this.apply();
  },
  /* 손을 뗀 뒤 편집용 점들 */
  nodes() { const s = this.sh && this.sh.cur; if (!s) return []; if (s.t === 'ellipse') { const c = Math.cos(s.rot), k = Math.sin(s.rot); return [[s.cx + s.a * c, s.cy + s.a * k], [s.cx - s.b * k, s.cy + s.b * c], [s.cx - s.a * c, s.cy - s.a * k], [s.cx + s.b * k, s.cy - s.b * c]]; } return s.n; },
  moveNode(i, x, y) { const s = this.sh.cur; if (s.t === 'ellipse') { const dx = x - s.cx, dy = y - s.cy, r = Math.max(2, Math.hypot(dx, dy)); if (i % 2 === 0) { s.a = r; s.rot = Math.atan2(dy, dx) + (i ? Math.PI : 0); } else { s.b = r; s.rot = Math.atan2(dy, dx) - (i === 1 ? 1 : -1) * Math.PI / 2; } if (this.sh.type === 'circle') s.a = s.b = r; } else s.n[i] = [x, y]; this.apply(); },
  shift(dx, dy) { const s = this.sh.cur; if (s.t === 'ellipse') { s.cx += dx; s.cy += dy; } else s.n = s.n.map(p => [p[0] + dx, p[1] + dy]); this.apply(); },
};
/* 기하 */
function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
function resample(p, n) { let L0 = 0; for (let i = 1; i < p.length; i++) L0 += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (!L0) return p.slice(0, 1); const st = L0 / (n - 1), o = [[p[0][0], p[0][1]]]; let d = 0, nx = st; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (nx <= d + l + 1e-6 && o.length < n) { const t = l ? (nx - d) / l : 0; o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); nx += st; } d += l; } return o; }
function densify(p, st) { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / st)); for (let k = 1; k <= n; k++) o.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); } return o; }
const cent = n => [n.reduce((s, p) => s + p[0], 0) / n.length, n.reduce((s, p) => s + p[1], 0) / n.length];
function circ3(a, b, c) { const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])); if (Math.abs(d) < 1e-3) return null; const A = a[0] ** 2 + a[1] ** 2, B = b[0] ** 2 + b[1] ** 2, C = c[0] ** 2 + c[1] ** 2, x = (A * (b[1] - c[1]) + B * (c[1] - a[1]) + C * (a[1] - b[1])) / d, y = (A * (c[0] - b[0]) + B * (a[0] - c[0]) + C * (b[0] - a[0])) / d; return [x, y, Math.hypot(a[0] - x, a[1] - y)]; }
function rectFit(v) { const c = cent(v); let s = 0, k = 0; for (let i = 0; i < 4; i++) { const a = v[i], b = v[(i + 1) % 4], t = Math.atan2(b[1] - a[1], b[0] - a[0]) * 4, l = Math.hypot(b[0] - a[0], b[1] - a[1]); s += Math.sin(t) * l; k += Math.cos(t) * l; } let r = Math.atan2(s, k) / 4; if (Math.abs(r) < .07) r = 0; const ca = Math.cos(r), sa = Math.sin(r); let w = 0, hh = 0; v.forEach(p => { const X = p[0] - c[0], Y = p[1] - c[1]; w += Math.abs(X * ca + Y * sa) / 4; hh += Math.abs(-X * sa + Y * ca) / 4; }); const mk = (w, hh) => [[-w, -hh], [w, -hh], [w, hh], [-w, hh]].map(([x, y]) => [c[0] + x * ca - y * sa, c[1] + x * sa + y * ca]); const q = (w + hh) / 2; return [mk(w, hh), mk(q, q)]; }
function regular(n) { const c = cent(n), k = n.length; if (k === 4) return rectFit(n)[1]; const r = n.reduce((s, p) => s + Math.hypot(p[0] - c[0], p[1] - c[1]), 0) / k, a0 = -Math.PI / 2; return n.map((_, i) => [c[0] + Math.cos(a0 + i * TAU / k) * r, c[1] + Math.sin(a0 + i * TAU / k) * r]); }

/* ───── 브러시 미리보기 ───── */
const Preview = {
  cache: {}, q: [], run: false,
  render(b, w, hh, o = {}) {
    const st = E.mk(w, hh, 'half'), out = E.mk(w, hh); const mx = Math.min(b.max, hh * (o.k || .34)), size = o.size || clamp(Math.max(b.min, mx), b.px ? 3 : 2.5, hh * .5); const g = new Gen({ ...b, count: Math.min(b.count, 4), min: b.min }, size, o.color || [1, 1, 1], { seed: 5 });
    const pad = Math.min(w * .1, size * .7 + 8), N = 70, p = []; for (let i = 0; i <= N; i++) { const t = i / N; p.push([lerp(pad, w - pad, t), hh / 2 + Math.sin(t * TAU) * hh * .2, clamp(Math.sin(t * Math.PI) * 1.05 + .08), 0, 0, 0, .3]); } if (o.dot) { g.d = 1e9; g.stamp([w / 2, hh / 2, 1, 0, 0, 0, 0], 0); } else { g.total = w * 1.1; if (b.tIn || b.tOut) g.o.noTaper = false; for (let i = 1; i < p.length; i++) g.seg(p[i - 1], p[i]); }
    drawStamps(st, b, g.buf, g.n); E.pass('stroke', out, { uT: E.black, uS: st, uOp: 1, uKind: 0, ...strokeUni({ ...b, blend: 'normal' }, { size, w, h: hh }) }); const c = texCanvas(out); E.free(st); E.free(out); return c;
  },
  into(b, holder, w = 300, hh = 64) { const c = this.cache[b.id]; if (c) { holder.replaceChildren(cloneCv(c)); return; } this.q.push([b, holder, w, hh]); if (!this.run) { this.run = true; requestAnimationFrame(() => this.step()); } },
  step() { const t = performance.now(); while (this.q.length && performance.now() - t < 10) { const [b, el, w, hh] = this.q.shift(); if (!el.isConnected) continue; try { this.cache[b.id] = this.render(b, w, hh); el.replaceChildren(cloneCv(this.cache[b.id])); } catch (e) { console.error(e); } } if (this.q.length) requestAnimationFrame(() => this.step()); else this.run = false; },
};
const cloneCv = c => { const d = mkCanvas(c.width, c.height); d.getContext('2d').drawImage(c, 0, 0); return d; };
