'use strict';
/* ───────── 문서·레이어·실행취소·저장 ───────── */
let D = null;            // 열려 있는 그림
let VER = 1;
const ANIM_DEF = () => ({ on: false, fps: 12, mode: 'loop', onion: 2, onionOp: .45, onionTint: true, colA: [1, .35, .2], colB: [.15, .55, 1], cur: 0, bg: false, fg: false });
const GUIDE_DEF = () => ({ on: false, type: 'grid', size: 100, op: .5, th: 1, color: '#2f9bff', x: .5, y: .5, rot: 0, vps: [], sym: 'v', rotSym: false, assist: true });
const PROPS = ['name', 'visible', 'opacity', 'blend', 'alphaLock', 'clip', 'locked', 'reference', 'priv', 'assist', 'hold', 'text', 'collapsed'];
const newLayer = (name, tex) => ({ id: uid(), type: 'layer', name, visible: true, opacity: 1, blend: 'normal', alphaLock: false, clip: false, locked: false, reference: false, priv: false, assist: false, hold: 0, text: null, mask: null, tex: tex || E.mk(D.w, D.h), ver: VER++ });
const newGroup = (name, children) => ({ id: uid(), type: 'group', name, visible: true, opacity: 1, blend: 'normal', clip: false, locked: false, collapsed: false, hold: 0, mask: null, children });

const Doc = {
  make(o) {
    return { id: o.id || uid(), name: o.name || '제목 없는 그림', w: o.w, h: o.h, dpi: o.dpi || 132, root: [], bg: o.bg || { color: [1, 1, 1], visible: true }, anim: { ...ANIM_DEF(), ...o.anim }, guide: { ...GUIDE_DEF(), ...o.guide }, page: { on: false, cur: 0, ...o.page }, created: o.created || Date.now(), updated: Date.now(), active: null, picked: new Set, maskOn: false, stat: o.stat || { strokes: 0, ms: 0 }, tl: o.tl || { n: 0, step: 1, k: 0 }, stack: o.stack || null, selSaved: o.selSaved || [], frames: Doc.frames };
  },
  frames() { const a = []; for (const n of this.root) n.clip && a.length ? a[a.length - 1].push(n) : a.push([n]); return a; },
  maxLayers(w = D.w, hh = D.h) { return clamp(Math.floor((P.memBudget || (matchMedia('(pointer:coarse)').matches ? 560 : 1100)) * 1048576 / (w * hh * 4)), 6, 300); },
  walk(f, nodes = D.root, parent = null) { for (let i = 0; i < nodes.length; i++) { const n = nodes[i]; if (f(n, nodes, i, parent) === false) return false; if (n.children && this.walk(f, n.children, n) === false) return false; } },
  find(id) { let r = null; this.walk((n, l, i, p) => { if (n.id === id) { r = { n, list: l, i, parent: p }; return false; } }); return r; },
  layers(nodes = D.root) { const a = []; this.walk(n => { if (n.type === 'layer') a.push(n); }, nodes); return a; },
  count() { return this.layers().length; },
  act() { return D && D.active; },
  /* 지금 칠하는 대상: 레이어 또는 마스크 */
  target() { const a = D.active; return !a ? null : D.maskOn && a.mask ? a.mask : a.type === 'layer' ? a : null; },
  check(silent) {
    const a = D.active; const say = m => { if (!silent) toast(m); return false; };
    if (!a) return say('레이어를 먼저 골라 주세요');
    if (a.type === 'group' && !(D.maskOn && a.mask)) return say('그룹에는 바로 그릴 수 없어요. 안쪽 레이어를 골라 주세요');
    if (a.locked) return say('잠긴 레이어예요'); let vis = a.visible; let f = this.find(a.id); while (f && f.parent) { vis = vis && f.parent.visible; f = this.find(f.parent.id); }
    if (!vis) return say('숨겨진 레이어예요'); return true;
  },
  setActive(n, mask) { D.active = n; D.maskOn = !!mask && !!n.mask; D.picked.clear(); if (D.anim.on) { const i = D.frames().findIndex(f => f.some(x => x === n || (x.children && this.layers([x]).includes(n)))); if (i >= 0 && i !== D.anim.cur) { D.anim.cur = i; E.touch(); } } UI.sync(); },
};

/* ───── 실행취소 ───── */
const H = {
  u: [], r: [], bytes: 0, MAXB: matchMedia('(pointer:coarse)').matches ? 220e6 : 500e6,
  reset() { this.u = []; this.r = []; this.bytes = 0; },
  push(e) { this.r.forEach(x => this.bytes -= x.bytes || 0); this.r = []; this.u.push(e); this.bytes += e.bytes || 0; while (this.u.length > 250 || (this.bytes > this.MAXB && this.u.length > 1)) this.bytes -= this.u.shift().bytes || 0; gcTex(); UI.syncUndo(); Save.later(); TL.mark(); },
  undo() { if (Tools.cancelLive()) return; const e = this.u.pop(); if (!e) { toast('더 되돌릴 게 없어요', 900); return; } e.undo(); this.r.push(e); this.after('되돌리기' + (e.label ? ' · ' + e.label : '')); },
  redo() { if (Tools.isLive()) return; const e = this.r.pop(); if (!e) { toast('더 다시 할 게 없어요', 900); return; } e.redo(); this.u.push(e); this.after('다시 하기' + (e.label ? ' · ' + e.label : '')); },
  after(m) { UI.syncUndo(); UI.sync(); toast(m, 800); Save.later(); },
};
function snap() {
  const s = l => l.map(n => ({ n, p: PROPS.reduce((o, k) => (o[k] = n[k], o), {}), tex: n.tex, mask: n.mask, mt: n.mask && n.mask.tex, mon: n.mask && n.mask.on, c: n.children ? s(n.children) : null }));
  return { w: D.w, h: D.h, root: s(D.root), active: D.active, maskOn: D.maskOn, bg: { ...D.bg }, anim: { ...D.anim }, sel: Sel.on ? Sel.tex : null };
}
function restore(s) {
  const b = l => l.map(x => { const n = x.n; Object.assign(n, x.p); if (n.tex !== x.tex) { n.tex = x.tex; n.ver = VER++; n.thumb = null; } n.mask = x.mask; if (n.mask) { if (n.mask.tex !== x.mt) { n.mask.tex = x.mt; n.mask.ver = VER++; } n.mask.on = x.mon; } if (x.c) n.children = b(x.c); return n; });
  const rs = D.w !== s.w || D.h !== s.h; D.w = s.w; D.h = s.h; D.root = b(s.root); D.active = s.active; D.maskOn = s.maskOn; D.bg = { ...s.bg }; const on = D.anim.on; D.anim = { ...D.anim, cur: s.anim.cur, bg: s.anim.bg, fg: s.anim.fg, on }; D.picked.clear();
  if (rs) { E.setup(D.w, D.h); Sel.resetTex(); View.fit(); } E.touch();
}
/* 구조가 바뀌는 작업은 앞뒤 상태를 통째로 기억 */
function edit(label, fn) {
  const a = snap(), r = fn(); if (r === false) { restore(a); UI.sync(); return false; }
  const b = snap(); H.push({ label, undo: () => restore(a), redo: () => restore(b), refs: [a, b] }); E.touch(); UI.sync(); return r;
}
function gcTex() {
  const keep = new Set; const m = l => l.forEach(x => { keep.add(x.tex); x.mt && keep.add(x.mt); x.c && m(x.c); });
  for (const e of [...H.u, ...H.r]) { if (e.refs) e.refs.forEach(s => m(s.root)); if (e.tex) keep.add(e.tex); }
  if (D) Doc.walk(n => { n.tex && keep.add(n.tex); n.mask && keep.add(n.mask.tex); });
  for (const t of Tex.all) if (!keep.has(t)) { Tex.all.delete(t); if (!t.hold) E.free(t); }
}
/* 레이어용 텍스처는 등록해 두고 안 쓰면 해제 */
const Tex = { all: new Set, mk(w = D.w, hh = D.h) { const t = E.mk(w, hh); this.all.add(t); return t; }, reg(t) { this.all.add(t); return t; }, track() { Doc.walk(n => { n.tex && this.all.add(n.tex); n.mask && this.all.add(n.mask.tex); }); } };

/* 픽셀 작업: E.work → 대상에 반영하고 바뀐 타일만 기억 */
const TILE = 256;
const tileSet = r => { const s = new Set; if (!r) return s; for (let y = Math.floor(r.y0 / TILE); y * TILE < r.y1; y++) for (let x = Math.floor(r.x0 / TILE); x * TILE < r.x1; x++) s.add(y * 512 + x); return s; };
function commitPixels(tg, src, rect, label, tiles) {
  rect = rClip(rect, D.w, D.h); if (!rect) return;
  tiles = tiles || tileSet(rect); const T = []; let bytes = 0;
  // 이어진 타일은 가로로 묶어서 읽기
  const ks = [...tiles].sort((a, b) => a - b); let i = 0;
  while (i < ks.length) { let j = i; while (j + 1 < ks.length && ks[j + 1] === ks[j] + 1 && (ks[j + 1] / 512 | 0) === (ks[i] / 512 | 0)) j++; const y = ks[i] / 512 | 0, x0 = ks[i] % 512, x1 = ks[j] % 512; const r = rClip({ x0: x0 * TILE, y0: y * TILE, x1: (x1 + 1) * TILE, y1: (y + 1) * TILE }, D.w, D.h); if (r) { const d = E.read(tg.tex, r); T.push({ r, d }); bytes += d.length; } i = j + 1; }
  E.copy(src, tg.tex, rect); tg.ver = VER++;
  const swap = () => { for (const t of T) { const c = E.read(tg.tex, t.r); E.write(tg.tex, t.r, t.d); t.d = c; } tg.ver = VER++; E.touch(rect); };
  H.push({ label, undo: swap, redo: swap, bytes, tex: tg.tex }); E.touch(rect); UI.thumb(tg);
}

/* ───── 레이어 작업 ───── */
const L = {
  room(n = 1) { if (Doc.count() + n > Doc.maxLayers()) { toast(`이 크기에서는 레이어를 ${Doc.maxLayers()}장까지 쓸 수 있어요`, 2600); return false; } return true; },
  num() { let m = 0; Doc.walk(n => { const k = /^레이어 (\d+)$/.exec(n.name); if (k) m = Math.max(m, +k[1]); }); return m + 1; },
  insert(n, above = D.active) { const f = above && Doc.find(above.id); if (f) { let i = f.i + 1; if (n.clip === false) while (f.list[i] && f.list[i].clip && !above.clip) i++; f.list.splice(i, 0, n); } else D.root.push(n); D.active = n; D.maskOn = false; D.picked.clear(); },
  add(name) { if (!this.room()) return null; let l; edit('새 레이어', () => { l = newLayer(name || (D.anim.on ? '프레임 ' : D.page.on ? '페이지 ' : '레이어 ') + (D.anim.on || D.page.on ? D.root.length + 1 : this.num()), Tex.mk()); this.insert(l); if (D.anim.on) D.anim.cur = Math.max(0, D.frames().findIndex(f => f.includes(l))); }); return l; },
  picked() { return D.picked.size ? Doc.pickedList() : D.active ? [D.active] : []; },
  clone(n) { const c = { ...n, id: uid(), ver: VER++, thumb: null }; if (n.tex) { c.tex = Tex.mk(); E.copy(n.tex, c.tex); } if (n.mask) { c.mask = { ...n.mask, id: uid(), tex: Tex.mk(), ver: VER++ }; E.copy(n.mask.tex, c.mask.tex); } if (n.text) c.text = JSON.parse(JSON.stringify(n.text)); if (n.children) c.children = n.children.map(x => this.clone(x)); c.reference = false; return c; },
  dup(ns = this.picked()) { if (!this.room(Doc.layers(ns).length)) return; edit('복제', () => { for (const n of ns) { const c = this.clone(n); const f = Doc.find(n.id); f.list.splice(f.i + 1, 0, c); D.active = c; } D.picked.clear(); }); },
  del(ns = this.picked()) { ns = ns.filter(n => !n.locked); if (!ns.length) { toast('잠긴 레이어예요'); return; } edit('삭제', () => { let nx = null; for (const n of ns) { const f = Doc.find(n.id); if (!f) continue; nx = f.list[f.i - 1] || f.list[f.i + 1] || f.parent; f.list.splice(f.i, 1); } if (!Doc.count()) { nx = newLayer('레이어 1', Tex.mk()); D.root.push(nx); } if (!nx || !Doc.find(nx.id)) nx = Doc.layers().pop(); D.active = nx; D.maskOn = false; D.picked.clear(); D.anim.cur = clamp(D.anim.cur, 0, D.frames().length - 1); }); },
  move(ns, list, index) { edit('순서 바꾸기', () => { const inside = ns.some(n => n.children && (n.children === list || Doc.find(n.id) && (() => { let r = false; Doc.walk(x => { if (x.children === list) r = true; }, n.children); return r; })())); if (inside) return false; const mark = {}; list.splice(index, 0, mark); for (const n of ns) { const f = Doc.find(n.id) || null; let l = null, i = -1; const scan = a => { const k = a.indexOf(n); if (k >= 0) { l = a; i = k; } a.forEach(x => x.children && scan(x.children)); }; scan(D.root); if (l) l.splice(i, 1); } list.splice(list.indexOf(mark), 1, ...ns); }); },
  set(n, k, v, label) { edit(label || '레이어 설정', () => { n[k] = v; if (k === 'reference' && v) Doc.walk(x => { if (x !== n) x.reference = false; }); }); },
  group() { const ns = Doc.pickedList(); if (ns.length < 1) return; edit('그룹', () => { const f = Doc.find(ns[ns.length - 1].id), list = f.list; let at = f.i; const g = newGroup('그룹', []); for (const n of ns) { const q = Doc.find(n.id); if (q.list === list && q.i <= at) at--; q.list.splice(q.i, 1); n.clip = n.clip && g.children.length > 0; g.children.push(n); } list.splice(at + 1, 0, g); D.active = ns[ns.length - 1]; D.picked.clear(); }); },
  ungroup(g) { edit('그룹 풀기', () => { const f = Doc.find(g.id); f.list.splice(f.i, 1, ...g.children); D.active = g.children[0] || D.root[0]; }); },
  flat(nodes, o = {}) { const t = Tex.mk(), a = E.acc(E.full); E.list(nodes, a, E.full, o); E.copy(a.cur, t); E.drop(a); return t; },
  mergeGroup(g) { edit('그룹 합치기', () => { const f = Doc.find(g.id); const a = E.acc(E.full); E.node(g, a, E.full, { plain: true, iso: true }); const t = Tex.mk(); E.copy(a.cur, t); E.drop(a); const l = newLayer(g.name, t); l.blend = g.blend; l.opacity = g.opacity; l.clip = g.clip; l.visible = g.visible; f.list.splice(f.i, 1, l); D.active = l; D.maskOn = false; }); },
  mergeDown(n = D.active) {
    const f = Doc.find(n.id), b = f.list[f.i - 1]; if (!b) { toast('아래에 합칠 레이어가 없어요'); return; }
    edit('아래로 합치기', () => { const a = E.acc(E.full), keep = b.blend !== 'normal' || b.clip; E.node(b, a, E.full, { plain: keep, iso: true }); if (!keep && 0) return; if (n.visible) E.node(n, a, E.full, { clip: n.clip }); const t = Tex.mk(); E.copy(a.cur, t); E.drop(a); const l = newLayer(b.name, t); if (keep) { l.blend = b.blend; l.opacity = b.opacity; l.clip = b.clip; } f.list.splice(f.i - 1, 2, l); D.active = l; D.maskOn = false; });
  },
  mergePicked() { const ns = Doc.pickedList(); if (ns.length < 2) return; edit('선택한 레이어 합치기', () => { const t = this.flat(ns), top = ns[ns.length - 1], f = Doc.find(top.id), l = newLayer(ns[0].name, t); f.list.splice(f.i + 1, 0, l); for (const n of ns) { const q = Doc.find(n.id); q && q.list.splice(q.i, 1); } D.active = l; D.maskOn = false; D.picked.clear(); }); },
  flatten() { edit('모두 합치기', () => { const l = newLayer('레이어 1', this.flat(D.root)); D.root = [l]; D.active = l; D.maskOn = false; D.anim.cur = 0; }); },
  addMask(n = D.active) { if (n.mask) { D.maskOn = true; UI.sync(); return; } edit('마스크 추가', () => { const t = Tex.mk(); if (Sel.on) E.pass('selop', t, { uT: Sel.tex, uB: E.white, uOpn: 3 }); else E.clear(t, null, [1, 1, 1, 1]); n.mask = { id: uid(), tex: t, ver: VER++, on: true, isMask: true }; D.active = n; D.maskOn = true; }); toast('검정으로 가리고 하양으로 보이게 칠해요', 2200); },
  delMask(n) { edit('마스크 삭제', () => { n.mask = null; D.maskOn = false; }); },
  applyMask(n) { if (n.type !== 'layer') return; edit('마스크 적용', () => { const t = Tex.mk(); E.pass('tex', t, { uT: n.tex, uM: n.mask.tex, uHasM: true, uOp: 1 }); n.tex = t; n.ver = VER++; n.mask = null; D.maskOn = false; }); },
  /* 한 번에 끝나는 픽셀 작업: fn(원본, 결과) */
  px(label, fn, tg = Doc.target()) {
    if (!tg || !Doc.check()) return false; const w = E.work; fn(tg.tex, w);
    if (Sel.on) { const t = E.tmp(); E.pass('mixsel', t, { uT: tg.tex, uB: w, uSel: Sel.tex, uHasSel: true }); E.copy(t, w); E.rel(t); }
    if (tg === D.active && tg.text) edit(label, () => { tg.text = null; }); commitPixels(tg, w, Sel.on ? Sel.bounds : E.full, label); return true;
  },
  clear() { const m = Doc.target() && Doc.target().isMask; return this.px('지우기', (s, d) => E.clear(d, null, m ? [1, 1, 1, 1] : [0, 0, 0, 0])); },
  fill() { const c = Color.rgb, m = Doc.target() && Doc.target().isMask, l = D.active; return this.px('채우기', (s, d) => { if (l.alphaLock && !m) E.pass('fill', d, { uT: s, uM: E.white, uCol: [...c, 1], uLock: true }); else E.clear(d, null, m ? [...Array(3).fill(lumOf(c)), 1] : [...c, 1]); }); },
  invert() { return this.px('색 반전', (s, d) => E.pass('invert', d, { uT: s })); },
  toSel(n) { const t = E.tmp(); E.pass('selop', t, { uT: n.tex, uB: E.white, uOpn: 4 }); E.copy(t, Sel.ensure()); E.rel(t); Sel.commit(); Tools.set('select'); },
  /* 캔버스 전체 뒤집기·회전: uv 변환 행렬 */
  geo(label, m, swap) {
    const W = swap ? D.h : D.w, HH = swap ? D.w : D.h;
    edit(label, () => { const f = x => { const t = E.mk(W, HH); Tex.all.add(t); E.pass('geo', t, { uT: x.tex, uX: m }); x.tex = t; x.ver = VER++; }; Doc.walk(n => { n.tex && f(n); n.mask && f(n.mask); if (n.text) n.text = null; }); if (swap) { D.w = W; D.h = HH; E.setup(W, HH); View.fit(); } Sel.resetTex(); });
  },
  flipH() { this.geo('좌우 뒤집기', [-1, 0, 0, 0, 1, 0, 1, 0, 1]); }, flipV() { this.geo('상하 뒤집기', [1, 0, 0, 0, -1, 0, 0, 1, 1]); },
  rot90() { this.geo('캔버스 회전', [0, -1, 0, 1, 0, 0, 0, 1, 1], true); },
  /* 레이어만 뒤집기 */
  flipLayer(h) { const tg = Doc.target(); if (!tg || !Doc.check()) return; const m = h ? [-1, 0, 0, 0, 1, 0, 1, 0, 1] : [1, 0, 0, 0, -1, 0, 0, 1, 1]; E.pass('geo', E.work, { uT: tg.tex, uX: m }); commitPixels(tg, E.work, E.full, '레이어 뒤집기'); },
  /* 자르기·크기 조절 */
  crop(x, y, w, hh, resample, rot = 0) {
    w = Math.round(w); hh = Math.round(hh);
    edit('자르기', () => {
      const W = resample ? resample[0] : w, HH = resample ? resample[1] : hh, c = Math.cos(rot), s = Math.sin(rot), cx = x + w / 2, cy = y + hh / 2;
      // 새 uv → 원본 uv
      const a = w * c / D.w, b = w * s / D.h, d = -hh * s / D.w, e = hh * c / D.h, tx = (cx - w / 2 * c + hh / 2 * s) / D.w, ty = (cy - w / 2 * s - hh / 2 * c) / D.h;
      const f = q => { const t = E.mk(W, HH); Tex.all.add(t); let src = q.tex; if (resample && W < w * .7) { E.gl.bindTexture(E.gl.TEXTURE_2D, src.t); E.gl.generateMipmap(E.gl.TEXTURE_2D); E.gl.texParameteri(E.gl.TEXTURE_2D, E.gl.TEXTURE_MIN_FILTER, E.gl.LINEAR_MIPMAP_LINEAR); } E.pass('geo', t, { uT: src, uX: [a, b, 0, d, e, 0, tx, ty, 1] }); q.tex = t; q.ver = VER++; };
      Doc.walk(n => { n.tex && f(n); n.mask && f(n.mask); if (n.text) n.text = null; }); D.w = W; D.h = HH; E.setup(W, HH); Sel.resetTex();
    }); View.fit();
  },
  fromCanvas(cv, name, o = {}) { // 그림을 새 레이어로
    if (!this.room()) return null; const k = o.fit === false ? 1 : Math.min(1, D.w / cv.width, D.h / cv.height) * 1, w = Math.max(1, Math.round(cv.width * k)), hh = Math.max(1, Math.round(cv.height * k)); let src = cv;
    if (k !== 1) { src = mkCanvas(w, hh); const c = src.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(cv, 0, 0, w, hh); }
    if (o.fit === false && (w > D.w || hh > D.h)) { src = mkCanvas(D.w, D.h); src.getContext('2d').drawImage(cv, 0, 0); }
    let l; edit(o.label || '이미지 넣기', () => { l = newLayer(name || '이미지', Tex.mk()); l.priv = !!o.priv; E.upload(l.tex, src, o.x ?? Math.max(0, Math.round((D.w - w) / 2)), o.y ?? Math.max(0, Math.round((D.h - hh) / 2))); this.insert(l); }); return l;
  },
};
const lumOf = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
Doc.pickedList = () => { const a = []; Doc.walk(n => { if (D.picked.has(n) || (n === D.active && D.picked.size)) a.push(n); }); return a.filter(n => { let p = Doc.find(n.id).parent; while (p) { if (a.includes(p)) return false; p = Doc.find(p.id).parent; } return true; }); };

/* 텍스처 ↔ 캔버스 */
function texCanvas(T, r) {
  r = r || { x0: 0, y0: 0, x1: T.w, y1: T.h }; const d = E.read(T, r), w = r.x1 - r.x0, hh = r.y1 - r.y0;
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a && a < 255) { d[i] = Math.min(255, d[i] * 255 / a + .5); d[i + 1] = Math.min(255, d[i + 1] * 255 / a + .5); d[i + 2] = Math.min(255, d[i + 2] * 255 / a + .5); } }
  const c = mkCanvas(w, hh); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.buffer), w, hh), 0, 0); return c;
}
/* 줄여서 읽기 (썸네일·타임랩스) */
function texSmall(T, W, HH, bg) {
  let src = T, tmp = null; // 너무 많이 줄일 때는 중간 단계를 거쳐 계단 현상 방지
  let cw = T.w, ch = T.h; const chain = [];
  while (cw / 2 > W * 1.2) { cw = Math.ceil(cw / 2); ch = Math.ceil(ch / 2); const t = E.mk(cw, ch); E.pass('copy', t, { uT: src }); chain.push(t); src = t; }
  tmp = E.mk(W, HH); if (bg) E.clear(tmp, null, [...bg, 1]); E.pass('copy', tmp, { uT: src }, null, 'over'); const c = texCanvas(tmp); E.free(tmp); chain.forEach(t => E.free(t)); return c;
}
/* 문서를 캔버스로 */
function docCanvas(o = {}) { const t = E.tmp(); E.compose(D, E.full, t, o); const c = texCanvas(t); E.rel(t); return c; }

/* ───── 저장 / 불러오기 ───── */
const Save = {
  busy: false, dirty: false, t0: Date.now(),
  later: null,
  meta() { const s = l => l.map(n => ({ id: n.id, type: n.type, ...PROPS.reduce((o, k) => (o[k] = n[k], o), {}), mask: n.mask ? { id: n.mask.id, on: n.mask.on } : null, children: n.children ? s(n.children) : undefined })); return { id: D.id, name: D.name, w: D.w, h: D.h, dpi: D.dpi, root: s(D.root), bg: D.bg, anim: D.anim, guide: D.guide, page: D.page, created: D.created, updated: Date.now(), active: D.active && D.active.id, stat: D.stat, tl: D.tl, stack: D.stack, selSaved: D.selSaved }; },
  async now(force) {
    if (!D || this.busy) { this.dirty = true; return; } if (!force && (Stroke.cur || Tools.isLive())) { this.later(); return; } if (E.gl.isContextLost()) return;
    this.busy = true; this.dirty = false; const d = D; UI.saveMark(1);
    try {
      const jobs = []; const chk = o => { if (o.tex && o.savedVer !== o.ver) jobs.push(o); }; Doc.walk(n => { chk(n); n.mask && chk(n.mask); });
      const m = this.meta(), ids = new Set; Doc.walk(n => { ids.add(n.id); n.mask && ids.add(n.mask.id); });
      const c = docCanvas({ all: false, clean: true }); const k = Math.min(1, 520 / Math.max(c.width, c.height)), t = mkCanvas(Math.max(1, c.width * k | 0), Math.max(1, c.height * k | 0)), x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, t.width, t.height); m.thumb = t.toDataURL('image/webp', .85); if (!m.thumb.startsWith('data:image/webp')) m.thumb = t.toDataURL('image/png');
      for (const o of jobs) { const v = o.ver, tex = o.tex; if (!tex.t) continue; const z = await gz(E.read(tex, { x0: 0, y0: 0, x1: tex.w, y1: tex.h })); await DB.set('data', d.id + '/' + o.id, { ...z, w: tex.w, h: tex.h }); o.savedVer = v; if (Stroke.cur) await sleep(60); }
      await DB.set('docs', d.id, m); if (d.savedIds) for (const i of d.savedIds) if (!ids.has(i)) { let used = false; for (const e of [...H.u, ...H.r]) if (e.refs) used = true; if (!used) DB.del('data', d.id + '/' + i); else ids.add(i); } d.savedIds = ids; d.updated = m.updated; UI.saveMark(0);
    } catch (e) { console.error(e); UI.saveMark(2); toast('저장하지 못했어요: ' + (e && e.name === 'QuotaExceededError' ? '기기 저장 공간이 부족해요' : e && e.message), 4000); }
    this.busy = false; if (this.dirty) this.later();
  },
  async load(id) {
    const m = await DB.get('docs', id); if (!m) throw Error('그림을 찾을 수 없어요');
    D = Doc.make(m); E.setup(D.w, D.h); Sel.resetTex(); H.reset(); Tex.all.clear();
    const mk = async o => { const t = Tex.mk(), z = await DB.get('data', id + '/' + o.id); if (z) { const u = await ungz(z); if (u.length === D.w * D.h * 4) E.write(t, E.full, u); } return t; };
    const b = async l => { const a = []; for (const j of l) { const n = j.type === 'group' ? newGroup(j.name, []) : { ...newLayer(j.name, E.black) }; n.id = j.id; for (const k of PROPS) if (j[k] !== undefined) n[k] = j[k]; if (j.type === 'group') n.children = await b(j.children); else { n.tex = await mk(j); n.savedVer = n.ver; } if (j.mask) { n.mask = { id: j.mask.id, on: j.mask.on, isMask: true, tex: await mk(j.mask), ver: VER++ }; n.mask.savedVer = n.mask.ver; } a.push(n); } return a; };
    D.root = await b(m.root); if (!Doc.count()) D.root.push(newLayer('레이어 1', Tex.mk()));
    const f = m.active && Doc.find(m.active); D.active = f ? f.n : Doc.layers().pop(); D.savedIds = new Set; Doc.walk(n => { D.savedIds.add(n.id); n.mask && D.savedIds.add(n.mask.id); });
  },
};
Save.later = debounce(() => Save.now(), 1400);

/* ───── 타임랩스 ───── */
const TL = {
  pend: false, MAX: 1500,
  mark() { if (P.timelapse && D) this.pend = true; },
  async grab() { // 화면이 갱신된 직후 호출
    this.pend = false; const d = D, t = d.tl; t.k = (t.k || 0) + 1; if (t.k % t.step) return;
    const k = Math.min(1, 1280 / Math.max(D.w, D.h)), w = Math.round(D.w * k) & ~1 || 2, hh = Math.round(D.h * k) & ~1 || 2;
    let src = E.comp, tmp = null; if (Doc.layers().some(l => l.priv && l.visible) || D.anim.on) { tmp = E.tmp(); E.compose(D, E.full, tmp, { noPriv: true, clean: true }); src = tmp; }
    const c = texSmall(src, w, hh, [1, 1, 1]); tmp && E.rel(tmp); const b = await canvasBlob(c, 'image/jpeg', .8); if (!b) return; const n = t.n++; await DB.set('data', `${d.id}/tl/${String(n).padStart(6, '0')}`, await b.arrayBuffer()).catch(() => { });
    if (t.n >= this.MAX) { const keys = await this.keys(d); let j = 0; for (let i = 0; i < keys.length; i++) { const v = await DB.get('data', keys[i]); await DB.del('data', keys[i]); if (i % 2 === 0) await DB.set('data', `${d.id}/tl/${String(j++).padStart(6, '0')}`, v); } t.n = j; t.step *= 2; }
  },
  async keys(d = D) { const a = []; for (let i = 0; i < d.tl.n; i++) a.push(`${d.id}/tl/${String(i).padStart(6, '0')}`); return a; },
  async clear() { for (const k of await this.keys()) await DB.del('data', k); D.tl = { n: 0, step: 1, k: 0 }; Save.later(); },
};
