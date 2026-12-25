'use strict';
/* ───────── 공용 도구 ───────── */
const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const debounce = (f, ms) => { let t; const g = (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; g.cancel = () => clearTimeout(t); return g; };
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* DOM 만들기 */
function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.');
  const el = document.createElement(t || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'style' && typeof v === 'object') { for (const q in v) q.startsWith('--') ? el.style.setProperty(q, v[q]) : el.style[q] = v[q]; }
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list') el[k] = v; else el.setAttribute(k, v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}

/* 아이콘 (직접 그린 24×24 선 아이콘) */
const ICONS = {
  gallery: '<rect x="3.5" y="4" width="10" height="7" rx="2"/><rect x="16" y="4" width="4.5" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="4.5" height="6.5" rx="1.6"/><rect x="10.5" y="13.5" width="10" height="6.5" rx="2"/>',
  brush: '<path d="M20.5 3.5c-4.8 1.7-9 5.4-11.3 9.4l2 2c4-2.300 7.600-6.600 9.300-11.400z"/><path d="M8 14.200c-2.400.200-3.200 1.900-3.400 3.500-.100 1-.600 1.700-1.600 2.100 3.200 1 7.400.3 7.300-3.500"/>',
  smudge: '<path d="M4 17c3-1 4-6 7-6s1 5 4 5 3-3 5-4"/><path d="M4 20.500h9M9 4.500c2 0 3 1 4.500 1S16 4 18 4"/>',
  eraser: '<path d="M13.800 4.700l5.500 5.500a1.700 1.700 0 010 2.400l-6.900 6.900H8.600l-3.900-3.900a1.700 1.700 0 010-2.400l6.700-6.700"/><path d="M9.300 8.900l5.900 5.900M5 20h15"/>',
  bucket: '<path d="M10.500 4l8 8-6.300 6.300a2 2 0 01-2.800 0L4.700 13.600a2 2 0 010-2.800L10.500 5"/><path d="M4.500 12.200h13.700M20.400 15.300c1 1.500 1.500 2.300 1.500 3a1.500 1.500 0 01-3 0c0-.700.500-1.500 1.500-3z"/>',
  select: '<path d="M12 4.500c4.700 0 8.500 2.500 8.500 6s-3.800 6-8.500 6-8.500-2.500-8.500-6 3.800-6 8.500-6z" stroke-dasharray="3 2.600"/><path d="M8 16c-1 1.500-1 3.500.5 4.500"/>',
  transform: '<rect x="6" y="6" width="12" height="12" rx="1"/><circle cx="6" cy="6" r="1.900" fill="currentColor"/><circle cx="18" cy="6" r="1.900" fill="currentColor"/><circle cx="6" cy="18" r="1.900" fill="currentColor"/><circle cx="18" cy="18" r="1.900" fill="currentColor"/>',
  adjust: '<path d="M5 4v7M5 15v5M12 4v3M12 11v9M19 4v9M19 17v3"/><circle cx="5" cy="13" r="2"/><circle cx="12" cy="9" r="2"/><circle cx="19" cy="15" r="2"/>',
  text: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
  menu: '<path d="M4 7h11M4 12h16M4 17h8"/>',
  layers: '<path d="M12 3.500l8.500 4.700L12 13 3.500 8.200z"/><path d="M4 12.200l8 4.500 8-4.500M4 16.200l8 4.500 8-4.500"/>',
  undo: '<path d="M8 5L4 9l4 4"/><path d="M4.500 9H14a5.500 5.500 0 010 11H9"/>',
  redo: '<path d="M16 5l4 4-4 4"/><path d="M19.500 9H10a5.500 5.500 0 000 11h5"/>',
  dropper: '<path d="M13 7l4 4M15 5.500l1.300-1.300a2.300 2.300 0 013.300 3.300L18.300 9l.7.800-1.500 1.500-5-5L14 4.800z"/><path d="M12.500 9L5 16.500V19h2.500L15 11.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  more: '<circle cx="5" cy="12" r="1.300" fill="currentColor"/><circle cx="12" cy="12" r="1.300" fill="currentColor"/><circle cx="19" cy="12" r="1.300" fill="currentColor"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
  eyeoff: '<path d="M4 4l16 16M9.500 5.900A9.700 9.700 0 0112 5.500c6 0 9.500 6.500 9.500 6.500a16 16 0 01-3 3.700M6.300 7.700A16 16 0 002.500 12S6 18.500 12 18.500a9.300 9.300 0 004-.900"/>',
  lock: '<rect x="5.500" y="10.500" width="13" height="9.500" rx="2"/><path d="M8.500 10.500V8a3.500 3.500 0 017 0v2.500"/>',
  folder: '<path d="M3.500 18V6.500a1.500 1.500 0 011.500-1.500h4l2 2.500h8a1.500 1.500 0 011.500 1.500v9a1.500 1.500 0 01-1.500 1.500H5A1.500 1.500 0 013.500 18z"/>',
  trash: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10.500 10.500v6M13.500 10.500v6"/>',
  copy: '<rect x="8.500" y="8.500" width="11.500" height="11.500" rx="2"/><path d="M15.500 5.500a2 2 0 00-2-2H6a2 2 0 00-2 2V13a2 2 0 002 2"/>',
  share: '<path d="M12 15V3.500M8 7l4-4 4 4M5 12v7.500h14V12"/>', import: '<path d="M12 3.500V15M8 11l4 4 4-4M5 16v3.500h14V16"/>',
  image: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.800"/><path d="M4 17l5-4 3.500 2.500L16 12l4.500 4"/>',
  play: '<path d="M7.500 5v14l11.500-7z"/>', pause: '<path d="M8 5v14M16 5v14"/>', stack: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M6 6h12M8 3.500h8"/>',
  flipH: '<path d="M12 3.500v17M9 7L3.500 17H9zM15 7l5.500 10H15z"/>', flipV: '<path d="M3.500 12h17M7 9L17 3.500V9zM7 15l10 5.500V15z"/>',
  rotate: '<path d="M19.500 12a7.500 7.500 0 11-2.300-5.400L19.500 9M19.500 4v5h-5"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  cube: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M4 7.500l8 4.500 8-4.500M12 12v9"/>', film: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><path d="M8 5v14M16 5v14M3.500 9.700H8M3.500 14.300H8M16 9.700h4.500M16 14.300h4.500"/>',
  grid: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>',
  pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>', crop: '<path d="M7 3v14h14M3 7h14v14"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5.500M12 7.500v.200"/>', page: '<path d="M6 3.500h8l4 4v13H6z"/><path d="M14 3.500v4h4"/>',
  clone: '<circle cx="8.500" cy="8.500" r="4.500"/><circle cx="16" cy="16" r="4.500" stroke-dasharray="2.500 2"/>', wave: '<path d="M3 9c3-4 6 4 9 0s6 4 9 0M3 15c3-4 6 4 9 0s6 4 9 0"/>', edit: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/>', star: '<path d="M12 4l2.400 5.200 5.600.700-4.100 3.900 1.100 5.700-5-2.800-5 2.800 1.100-5.700L4 9.900l5.600-.700z"/>',
};
const icon = (n, s = 22) => { const e = h('span.ic', { html: `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>` }); return e; };

/* 알림 */
let _toastT;
function toast(msg, ms = 1700) {
  let t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(_toastT); _toastT = setTimeout(() => t.classList.remove('on'), ms);
}
/* 작업 중 표시 */
function busy(msg) { const b = $('#busy'); if (msg) { b.firstElementChild.textContent = msg; b.classList.add('on'); } else b.classList.remove('on'); return sleep(30); }

/* 팝오버 */
const Pop = {
  cur: null,
  open(anchor, body, o = {}) {
    if (this.cur && this.cur.key && this.cur.key === o.key) { this.close(); return null; }
    this.close();
    const el = h('div.pop', { class: o.cls || '' }, body);
    document.body.append(el);
    const place = () => {
      const w = el.offsetWidth, hh = el.offsetHeight, W = innerWidth, H = innerHeight;
      const a = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y, width: 0, height: 0 };
      let x, y;
      if (o.side === 'v' || !anchor.getBoundingClientRect || a.top < 60) { x = a.left + a.width / 2 - w / 2; y = a.bottom + 8; if (y + hh > H - 8) y = Math.max(8, a.top - hh - 8); }
      else if (a.left < W / 2) { x = a.right + 10; y = a.top - 10; } else { x = a.left - w - 10; y = a.top - 10; }
      el.style.left = clamp(x, 8, Math.max(8, W - w - 8)) + 'px'; el.style.top = clamp(y, 8, Math.max(8, H - hh - 8)) + 'px';
    };
    place(); this.cur = { el, key: o.key, onClose: o.onClose, place, anchor };
    if (window.ResizeObserver) { this.cur.ro = new ResizeObserver(place); this.cur.ro.observe(el); }
    if (anchor && anchor.classList) anchor.classList.add('open');
    return el;
  },
  close() { const c = this.cur; if (!c) return; this.cur = null; c.ro && c.ro.disconnect(); c.el.remove(); c.anchor && c.anchor.classList && c.anchor.classList.remove('open'); c.onClose && c.onClose(); },
};
document.addEventListener('pointerdown', e => {
  const c = Pop.cur; if (!c) return;
  if (c.el.contains(e.target) || (c.anchor && c.anchor.contains && c.anchor.contains(e.target)) || e.target.closest('.dlg-wrap,.keep-pop')) return;
  Pop.close();
}, true);

/* 메뉴 목록 */
function menuList(items) {
  return h('div.mlist', null, items.filter(Boolean).map(it => it === '-' ? h('hr') : it.head ? h('div.mhead', null, it.head) :
    h('button', { class: (it.danger ? 'danger ' : '') + (it.on ? 'on' : ''), disabled: it.disabled, onclick: () => { if (!it.keep) Pop.close(); it.act(); } }, it.icon ? icon(it.icon, 19) : null, h('span', null, it.label), it.hint ? h('small', null, it.hint) : it.on !== undefined ? h('i.tick', null, it.on ? '✓' : '') : null)));
}

/* 대화상자 */
function dialog(title, body, buttons, cls = '') {
  return new Promise(res => {
    const done = v => { w.remove(); removeEventListener('keydown', key, true); res(v); };
    const key = e => { e.stopPropagation(); if (e.key === 'Escape') done(null); if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const b = buttons.find(b => b.primary); b && done(b.val ? b.val() : true); } };
    const w = h('div.dlg-wrap', { onpointerdown: e => { if (e.target === w) done(null); } }, h('div.dlg', { class: cls, role: 'dialog' }, title ? h('h3', null, title) : null, body, buttons && buttons.length ? h('div.dlg-btns', null, buttons.map(b => h('button', { class: b.primary ? 'primary' : b.danger ? 'dangerb' : '', onclick: () => done(b.val ? b.val() : b.ret) }, b.label))) : null));
    w.done = done; document.body.append(w); addEventListener('keydown', key, true);
    const i = $('input[type=text],textarea', w); if (i) { i.focus(); i.select && i.select(); }
  });
}
const askText = (title, val = '', ph = '') => { const i = h('input', { type: 'text', value: val, placeholder: ph }); return dialog(title, i, [{ label: '취소', ret: null }, { label: '확인', primary: true, val: () => i.value }]); };
const askYes = (title, msg, ok = '확인', danger) => dialog(title, h('p', null, msg), [{ label: '취소', ret: false }, { label: ok, primary: !danger, danger, ret: true }]);

/* 슬라이더 */
function slider(o) {
  const mn = o.min ?? 0, mx = o.max ?? 1, st = o.step ?? (mx - mn) / 200;
  const fmt = o.fmt || (v => mx <= 1 && mn >= -1 ? Math.round(v * 100) + '%' : (st < 1 ? +(+v).toFixed(st < .1 ? 2 : 1) : Math.round(v)) + (o.unit || ''));
  const cv = o.curve || 1, to = v => mn + (mx - mn) * Math.pow(clamp((v - mn) / (mx - mn)), 1 / cv), from = x => mn + (mx - mn) * Math.pow((x - mn) / (mx - mn), cv);
  const r = h('input', { type: 'range', min: mn, max: mx, step: cv === 1 ? st : (mx - mn) / 1000, 'aria-label': o.label || '' });
  const out = h('button.sv', { title: '숫자로 입력' });
  const paint = v => { r.style.setProperty('--p', clamp((to(v) - mn) / (mx - mn)) * 100 + '%'); out.textContent = fmt(v); };
  const set = v => { r.value = to(v); paint(v); el.val = v; };
  r.addEventListener('input', () => { let v = from(+r.value); if (o.zero && Math.abs(v) < (mx - mn) * .012) v = 0; el.val = v; paint(v); o.on && o.on(v); });
  r.addEventListener('change', () => o.end && o.end(el.val));
  out.onclick = async () => { const pc = mx <= 1 && mn >= -1; const t = await askText(o.label || '값', String(pc ? Math.round(el.val * 100) : +(+el.val).toFixed(2))); if (t == null || isNaN(parseFloat(t))) return; const v = clamp(parseFloat(t) / (pc ? 100 : 1), mn, mx); set(v); o.on && o.on(v); o.end && o.end(v); };
  const el = h('label.sl', { class: o.cls || '' }, o.label ? h('span.sn', null, o.label) : null, r, out);
  el.set = set; set(o.val ?? mn); return el;
}
const toggle = (label, val, on) => { const i = h('input', { type: 'checkbox', checked: val, onchange: () => on(i.checked) }); return h('label.tg', null, h('span', null, label), i, h('i')); };
function seg(opts, val, on, cls = '') {
  const el = h('div.seg', { class: cls });
  const set = v => $$('button', el).forEach(b => b.classList.toggle('on', b._v === v));
  for (const [v, l] of opts) { const b = h('button', { onclick: () => { set(v); on(v); } }, l); b._v = v; el.append(b); }
  set(val); el.set = set; return el;
}

/* 색 변환 */
const rgb2hex = c => '#' + c.map(v => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
function hex2rgb(s) { s = s.replace('#', '').trim(); if (s.length === 3) s = [...s].map(c => c + c).join(''); if (!/^[0-9a-f]{6}$/i.test(s)) return null; return [0, 2, 4].map(i => parseInt(s.substr(i, 2), 16) / 255); }
function rgb2hsv([r, g, b]) { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let H = 0; if (d) H = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [H / 6, M ? d / M : 0, M]; }
function hsv2rgb([H, s, v]) { H = ((H % 1) + 1) % 1 * 6; const f = n => { const k = (n + H) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; }
const CNAMES = [['검정', '000000'], ['진회색', '444444'], ['회색', '888888'], ['연회색', 'cccccc'], ['하양', 'ffffff'], ['아이보리', 'fff6dd'], ['베이지', 'e6d2b0'], ['살구색', 'fbc9a4'], ['복숭아색', 'ffb199'], ['산호색', 'ff7f66'], ['빨강', 'e8262a'], ['진빨강', '9c1420'], ['팥색', '6e1f2a'], ['주황', 'ff7a1a'], ['감색', 'f0602a'], ['귤색', 'ffa024'], ['노랑', 'ffe02e'], ['겨자색', 'c99a1c'], ['황토색', 'b67a34'], ['갈색', '7a4a26'], ['고동색', '4a2a18'], ['연두', 'a6dc3c'], ['초록', '2fa84a'], ['진초록', '14582e'], ['올리브', '74782a'], ['쑥색', '6f8c6a'], ['민트', '9be8cc'], ['청록', '14a098'], ['하늘색', '86ccf4'], ['파랑', '2468e8'], ['남색', '1a2c74'], ['군청', '2a3ca8'], ['보라', '7c3cd0'], ['진보라', '40186c'], ['연보라', 'c4a8f0'], ['자주', '98207c'], ['분홍', 'ff9cc4'], ['진분홍', 'f0408c'], ['연분홍', 'ffd4e2']].map(([n, x]) => [n, hex2rgb(x)]);
const colorName = c => { let b = 9, r = ''; for (const [n, k] of CNAMES) { const d = 3 * (c[0] - k[0]) ** 2 + 5 * (c[1] - k[1]) ** 2 + 2 * (c[2] - k[2]) ** 2; if (d < b) { b = d; r = n; } } return r; };

/* 저장소 (IndexedDB, 안 되면 메모리) */
const DB = {
  db: null, mem: null,
  async open() {
    try {
      this.db = await new Promise((ok, no) => {
        const r = indexedDB.open('drawingnotes', 1);
        r.onupgradeneeded = () => { for (const s of ['docs', 'data', 'kv']) r.result.createObjectStore(s); };
        r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(Error('blocked'));
      });
      this.db.onversionchange = () => this.db.close();
      navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => { });
    } catch (e) { console.warn('IndexedDB 사용 불가', e); this.mem = { docs: new Map, data: new Map, kv: new Map }; }
  },
  _tx(s, m, f) { return new Promise((ok, no) => { const t = this.db.transaction(s, m), r = f(t.objectStore(s)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || r && r.error); }); },
  get(s, k) { return this.mem ? Promise.resolve(this.mem[s].get(k)) : this._tx(s, 'readonly', o => o.get(k)); },
  set(s, k, v) { if (this.mem) { this.mem[s].set(k, v); return Promise.resolve(); } return this._tx(s, 'readwrite', o => o.put(v, k)); },
  del(s, k) { if (this.mem) { this.mem[s].delete(k); return Promise.resolve(); } return this._tx(s, 'readwrite', o => o.delete(k)); },
  all(s) { return this.mem ? Promise.resolve([...this.mem[s].values()]) : this._tx(s, 'readonly', o => o.getAll()); },
  async delPrefix(s, p) { if (this.mem) { for (const k of [...this.mem[s].keys()]) if (k.startsWith(p)) this.mem[s].delete(k); return; } return this._tx(s, 'readwrite', o => o.delete(IDBKeyRange.bound(p, p + '\uffff'))); },
};
async function gz(u8) { if (!window.CompressionStream) return { raw: u8 }; const b = await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); return { gz: new Uint8Array(b) }; }
async function ungz(o) { if (o.raw) return o.raw; return new Uint8Array(await new Response(new Blob([o.gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }

/* 환경설정 */
const PREF_DEF = { theme: 'dark', left: false, cursor: true, dynSize: false, finger: 'auto', press: [[0, 0], [.33, .33], [.67, .67], [1, 1]], globalStream: 0, globalStab: 0, holdMs: 520, dropMs: 450, tapUndo: true, tapRedo: true, tapFull: true, longDrop: true, swipe3: true, scrub: true, quickShape: true, quickPinch: true, rotate: true, selVis: .45, timelapse: true, quick: ['새 레이어', '아래로 합치기', '좌우 뒤집기', '레이어 지우기', '복사', '화면에 맞추기'],  snap: true, magnet: false, layersPinned: false, sizePrev: true };
let P = { ...PREF_DEF };
const savePrefs = debounce(() => DB.set('kv', 'prefs', P), 300);

/* 파일 */
function pickFile(accept, multiple, capture) {
  return new Promise(res => { const i = h('input', { type: 'file', accept, multiple: !!multiple, style: { display: 'none' } }); if (capture) i.setAttribute('capture', 'environment'); i.onchange = () => { res([...i.files]); i.remove(); }; i.oncancel = () => { res([]); i.remove(); }; document.body.append(i); i.click(); });
}
async function deliver(blob, name) {
  const f = new File([blob], name, { type: blob.type || 'application/octet-stream' });
  const touch = matchMedia('(pointer:coarse)').matches;
  if (touch && navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return; }
    catch (e) {
      if (e.name === 'AbortError') return;
      if (e.name === 'NotAllowedError') { // 오래 걸린 변환 뒤에는 다시 한 번 눌러야 공유창이 열림
        const ok = await dialog('파일 준비 완료', h('p', null, name), [{ label: '취소', ret: 0 }, { label: '공유 / 저장', primary: true, val: () => { navigator.share({ files: [f] }).catch(() => { }); return 2; } }]);
        return ok;
      }
    }
  }
  const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  toast(name + ' 저장');
}
const canvasBlob = (c, t = 'image/png', q) => new Promise(r => c.toBlob(r, t, q));
const mkCanvas = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };
const safeName = s => (s || '그림').replace(/[\\/:*?"<>|#&']/g, ' ').trim() || '그림';
const fmtDate = t => { const d = new Date(t); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };
/* 사각형 */
const rUnion = (a, b) => !a ? b : !b ? a : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
const rClip = (r, w, hh) => { if (!r) return null; const q = { x0: Math.max(0, Math.floor(r.x0)), y0: Math.max(0, Math.floor(r.y0)), x1: Math.min(w, Math.ceil(r.x1)), y1: Math.min(hh, Math.ceil(r.y1)) }; return q.x1 > q.x0 && q.y1 > q.y0 ? q : null; };
