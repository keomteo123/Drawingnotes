'use strict';
/* ───────── 브러시: 모양·질감은 전부 코드로 생성 ───────── */
const BDEF = {
  spacing: .08, scatter: 0, fall: 0, stream: .25, stab: 0, motion: 0,
  tIn: 0, tOut: 0, tSize: 1, tOp: 0,
  shape: 'round', hard: .85, rot: 0, follow: 0, rotRnd: 0, count: 1, countRnd: 0, round: 1, roundP: 0, flip: false, azim: 0, roll: 0,
  grain: null, gmode: 'tex', gs: 1, gd: .8, gc: 1.4, gb: 0,
  render: 'build', flow: 1, wet: 0, burn: 0, th: 0, blend: 'normal',
  mix: 0, pull: .5, charge: .5,
  jH: 0, jS: 0, jL: 0, jD: 0, jSec: 0, sH: 0, sS: 0, sL: 0, pH: 0, pS: 0, pL: 0, pSec: 0,
  spS: 0, spO: 0, jSize: 0, jOp: 0,
  pSize: .5, pOp: 0, pFlow: 0, tiltS: 0, tiltO: 0,
  min: .5, max: 60, oMax: 1, oMin: 0, dual: null, dualMode: 0, dualScale: 1, size: .35, op: 1,
};
const mkBrush = (o, id) => ({ ...BDEF, ...o, id: id || o.id || uid() });

/* 모양 생성: 256×256 밝기 */
const Shapes = {
  cache: {}, custom: {}, N: 256,
  names: { round: '원', square: '사각', tri: '삼각', diamond: '마름모', chalk: '분필', char: '목탄 덩어리', bristle: '강모', flat: '납작붓', fan: '부채붓', dry: '마른 붓', spray: '스프레이', splat: '물감 튀김', blot: '잉크 얼룩', cloud: '구름', smoke: '연기', leaf: '잎', leaves: '잎 무리', grass: '풀', petal: '꽃잎', flower: '꽃', star: '별', spark: '반짝임', snow: '눈송이', bubble: '물방울', ring: '고리', heart: '하트', hatch: '빗금', dots: '점무늬', sponge: '스펀지', hair: '머리카락', fur: '털', rock: '바위결', needle: '솔잎', feather: '깃털', rain: '빗줄기', cross: '십자', web: '균열' },
  paint(k, c, N, R) {
    const m = N / 2; c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = 'round';
    const dot = (x, y, r, a = 1) => { c.globalAlpha = a; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
    const soft = (x, y, r, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.fillStyle = '#fff'; };
    const poly = p => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
    const inC = (f = .92) => { const a = R() * TAU, r = Math.sqrt(R()) * m * f; return [m + Math.cos(a) * r, m + Math.sin(a) * r, r]; };
    const leaf = (x, y, l, w, a) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -l / 2); c.quadraticCurveTo(w, -l * .1, 0, l / 2); c.quadraticCurveTo(-w, -l * .1, 0, -l / 2); c.fill(); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = .55; c.lineWidth = Math.max(1, l * .018); c.beginPath(); c.moveTo(0, -l * .4); c.lineTo(0, l * .46); c.stroke(); c.restore(); };
    switch (k) {
      case 'square': c.fillRect(m * .14, m * .14, N - m * .28, N - m * .28); break;
      case 'tri': poly([[m, N * .06], [N * .94, N * .86], [N * .06, N * .86]]); break;
      case 'diamond': poly([[m, 4], [N * .78, m], [m, N - 4], [N * .22, m]]); break;
      case 'chalk': for (let i = 0; i < 2600; i++) { const [x, y, r] = inC(.95); if (R() < 1.1 - r / m * .6) dot(x, y, 1 + R() * 5, .25 + R() * .5); } break;
      case 'char': c.save(); c.translate(m, m); c.scale(1, .62); c.translate(-m, -m); for (let i = 0; i < 3000; i++) { const [x, y] = inC(.95); dot(x, y, 1 + R() * 6, .2 + R() * .5); } c.restore(); break;
      case 'bristle': for (let i = 0; i < 150; i++) { const [x, y] = inC(.94); dot(x, y, 2 + R() * 5.5, .35 + R() * .65); } break;
      case 'flat': for (let i = 0; i < 130; i++) dot(N * .06 + R() * N * .88, m + (R() - .5) * N * .13, 2 + R() * 5, .35 + R() * .65); break;
      case 'fan': for (let i = 0; i < 60; i++) { const t = i / 59, a = lerp(-1, 1, t); dot(m + a * m * .92, m + a * a * m * .45 + R() * 8 - m * .15, 2 + R() * 4, .5 + R() * .5); } break;
      case 'dry': for (let i = 0; i < 46; i++) { const [x, y] = inC(.94); dot(x, y, 1.5 + R() * 4, .4 + R() * .6); } break;
      case 'spray': for (let i = 0; i < 900; i++) { const a = R() * TAU, r = Math.pow(R(), .8) * m * .97; dot(m + Math.cos(a) * r, m + Math.sin(a) * r, .7 + R() * 1.6, .4 + R() * .6); } break;
      case 'splat': dot(m, m, m * .3); for (let i = 0; i < 60; i++) { const a = R() * TAU, r = m * (.25 + R() * .68); dot(m + Math.cos(a) * r, m + Math.sin(a) * r, (1 - r / m) * 26 * R() + 1.5); } for (let i = 0; i < 9; i++) { const a = R() * TAU, r = m * (.4 + R() * .5); c.globalAlpha = 1; c.lineWidth = 3 + R() * 9; c.beginPath(); c.moveTo(m, m); c.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r); c.stroke(); dot(m + Math.cos(a) * r, m + Math.sin(a) * r, 4 + R() * 8); } break;
      case 'blot': { c.beginPath(); const n = 40, p = []; for (let i = 0; i < n; i++) p.push(m * (.6 + R() * .3)); for (let i = 0; i <= n; i++) { const a = i / n * TAU, r = p[i % n], b = (i + .5) / n * TAU, r2 = (p[i % n] + p[(i + 1) % n]) / 2; if (!i) c.moveTo(m + Math.cos(a) * r, m + Math.sin(a) * r); else c.quadraticCurveTo(m + Math.cos(a) * r, m + Math.sin(a) * r, m + Math.cos(b) * r2, m + Math.sin(b) * r2); } c.fill(); break; }
      case 'cloud': for (let i = 0; i < 42; i++) { const a = R() * TAU, r = R() * m * .52; soft(m + Math.cos(a) * r, m + Math.sin(a) * r * .8, m * (.2 + R() * .3), .34); } break;
      case 'smoke': for (let i = 0; i < 90; i++) { const t = R(), a = t * 9; soft(m + Math.cos(a) * m * t * .62, m + Math.sin(a) * m * t * .62, m * (.08 + .22 * R()), .2); } break;
      case 'leaf': leaf(m, m, N * .94, N * .52, 0); break;
      case 'leaves': for (let i = 0; i < 9; i++) { const [x, y] = inC(.6); c.globalAlpha = .75 + R() * .25; leaf(x, y, N * (.24 + R() * .16), N * .14, R() * TAU); } break;
      case 'grass': for (let i = 0; i < 16; i++) { const x = m + (R() - .5) * N * .5, d = (R() - .5) * N * .6, hh = N * (.5 + R() * .42), w = 3 + R() * 5; c.globalAlpha = .6 + R() * .4; c.beginPath(); c.moveTo(x - w, N * .97); c.quadraticCurveTo(x, N - hh * .6, clamp(x + d, 6, N - 6), N * .97 - hh); c.quadraticCurveTo(x + w, N - hh * .5, x + w, N * .97); c.fill(); } break;
      case 'petal': c.beginPath(); c.moveTo(m, N * .96); c.bezierCurveTo(-N * .1, m, N * .2, N * .02, m, N * .12); c.bezierCurveTo(N * .8, N * .02, N * 1.1, m, m, N * .96); c.fill(); break;
      case 'flower': for (let i = 0; i < 5; i++) { c.save(); c.translate(m, m); c.rotate(i * TAU / 5); c.globalAlpha = .85; c.beginPath(); c.ellipse(0, -m * .52, m * .3, m * .43, 0, 0, TAU); c.fill(); c.restore(); } c.globalCompositeOperation = 'destination-out'; dot(m, m, m * .15, .8); c.globalCompositeOperation = 'source-over'; break;
      case 'star': { const p = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? m * .4 : m * .95; p.push([m + Math.cos(a) * r, m + Math.sin(a) * r]); } poly(p); break; }
      case 'spark': { const p = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? m * .1 : m * .97; p.push([m + Math.cos(a) * r, m + Math.sin(a) * r]); } poly(p); soft(m, m, m * .5, .8); break; }
      case 'snow': c.lineWidth = 9; for (let i = 0; i < 6; i++) { c.save(); c.translate(m, m); c.rotate(i * TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -m * .92); for (const t of [.4, .62, .8]) { c.moveTo(0, -m * t); c.lineTo(m * .2, -m * (t + .15)); c.moveTo(0, -m * t); c.lineTo(-m * .2, -m * (t + .15)); } c.stroke(); c.restore(); } break;
      case 'bubble': { const g = c.createRadialGradient(m, m, m * .55, m, m, m * .95); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(.8, 'rgba(255,255,255,.5)'); g.addColorStop(.93, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, N, N); soft(m * .65, m * .6, m * .24, 1); break; }
      case 'ring': c.lineWidth = m * .16; c.beginPath(); c.arc(m, m, m * .84, 0, TAU); c.stroke(); break;
      case 'heart': c.beginPath(); c.moveTo(m, N * .9); c.bezierCurveTo(-N * .2, N * .45, N * .15, -N * .05, m, N * .28); c.bezierCurveTo(N * .85, -N * .05, N * 1.2, N * .45, m, N * .9); c.fill(); break;
      case 'hatch': c.beginPath(); c.arc(m, m, m * .95, 0, TAU); c.clip(); c.lineWidth = 7; for (let i = -N; i < N * 2; i += 26) { c.globalAlpha = .7 + R() * .3; c.beginPath(); c.moveTo(i, N); c.lineTo(i + N, 0); c.stroke(); } break;
      case 'dots': for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { const X = (x + .5) * N / 6, Y = (y + .5) * N / 6; if (Math.hypot(X - m, Y - m) < m * .95) dot(X, Y, N / 17); } break;
      case 'sponge': c.beginPath(); c.arc(m, m, m * .9, 0, TAU); c.fill(); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { const [x, y] = inC(1); dot(x, y, 2 + Math.pow(R(), 3) * 20, .5 + R() * .5); } c.globalCompositeOperation = 'source-over'; break;
      case 'hair': for (let i = 0; i < 26; i++) dot(N * .06 + i / 25 * N * .88 + R() * 4, m + (R() - .5) * 10, 1 + R() * 2.4, .5 + R() * .5); break;
      case 'fur': for (let i = 0; i < 40; i++) { const x = N * .15 + R() * N * .7; c.globalAlpha = .4 + R() * .6; c.lineWidth = 1.5 + R() * 3; c.beginPath(); c.moveTo(x, N * .9); c.quadraticCurveTo(x + (R() - .5) * 30, m, x + (R() - .5) * 90, N * (.05 + R() * .35)); c.stroke(); } break;
      case 'rock': for (let i = 0; i < 30; i++) { const [x, y] = inC(.72); c.globalAlpha = .3 + R() * .5; const p = [], n = 5, r = 16 + R() * 34; for (let j = 0; j < n; j++) { const a = j / n * TAU + R(); p.push([x + Math.cos(a) * r, y + Math.sin(a) * r * .7]); } poly(p); } break;
      case 'needle': for (let i = 0; i < 34; i++) { const t = i / 33, y = N * (.05 + t * .88), s = i % 2 ? 1 : -1; c.lineWidth = 3; c.beginPath(); c.moveTo(m, y); c.lineTo(m + s * m * (.3 + .5 * t) * (.8 + R() * .3), y + N * .1); c.stroke(); } c.lineWidth = 5; c.beginPath(); c.moveTo(m, 8); c.lineTo(m, N - 6); c.stroke(); break;
      case 'feather': for (let i = 0; i < 70; i++) { const t = i / 69, y = N * (.06 + t * .8), w = Math.sin(t * Math.PI * .9 + .15) * m * .55, s = i % 2 ? 1 : -1; c.globalAlpha = .55 + R() * .4; c.lineWidth = 3.5; c.beginPath(); c.moveTo(m, y + 14); c.quadraticCurveTo(m + s * w * .5, y + 8, m + s * w, y - 14 * R()); c.stroke(); } c.globalAlpha = 1; c.lineWidth = 4; c.beginPath(); c.moveTo(m, 10); c.lineTo(m, N - 5); c.stroke(); break;
      case 'rain': for (let i = 0; i < 16; i++) { const x = R() * N, y = R() * N * .7; c.globalAlpha = .4 + R() * .6; c.lineWidth = 2 + R() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 12, y + N * .22); c.stroke(); } break;
      case 'cross': c.fillRect(m - 14, 6, 28, N - 12); c.fillRect(6, m - 14, N - 12, 28); break;
      case 'web': c.lineWidth = 3; for (let i = 0; i < 7; i++) { let a = i / 7 * TAU + R(), x = m, y = m; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 9; j++) { a += (R() - .5) * 1.1; x += Math.cos(a) * m * .115; y += Math.sin(a) * m * .115; c.lineTo(x, y); if (R() < .3) { c.lineTo(x + (R() - .5) * 50, y + (R() - .5) * 50); c.moveTo(x, y); } } c.stroke(); } break;
    }
  },
  canvas(k) { const N = this.N, cv = mkCanvas(N, N), c = cv.getContext('2d'); if (this.custom[k]) { c.drawImage(this.custom[k], 0, 0, N, N); return cv; } if (k === 'round') { c.fillStyle = '#fff'; c.beginPath(); c.arc(N / 2, N / 2, N / 2 - 4, 0, TAU); c.fill(); } else { let s = 7; for (const ch of k) s = s * 31 + ch.charCodeAt(0) | 0; this.paint(k, c, N, rng(s)); } return cv; },
  get(k) { if (k === 'round') return null; if (this.cache[k]) return this.cache[k]; return this.cache[k] = lumTex(this.canvas(k), true, false); },
};
/* 캔버스(검정 위 흰색/알파) → R8 텍스처 */
function lumTex(cv, mip, repeat) {
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, n = cv.width * cv.height, u = new Uint8Array(n);
  for (let i = 0; i < n; i++) u[i] = d[i * 4] * d[i * 4 + 3] / 255; return E.mk(cv.width, cv.height, 'r8', { data: u, mip, repeat });
}
/* 질감 생성: 이어 붙는 512×512 */
const Grains = {
  cache: {}, custom: {}, N: 512,
  names: { paper: '종이', rough: '거친 종이', canvas: '캔버스 천', linen: '리넨', noise: '고운 알갱이', char: '목탄결', speck: '반점', water: '물 번짐', wood: '나뭇결', stone: '돌', cells: '세포', hatch: '빗금', cross: '교차 빗금', dots: '망점', lines: '가로줄', brush: '붓결', crack: '갈라짐', cloud: '구름', knit: '뜨개', grunge: '그런지' },
  gen(k) {
    const N = this.N, u = new Float32Array(N * N); let s = 11; for (const c of k) s = s * 33 + c.charCodeAt(0) | 0; const R = rng(s);
    const layer = (cx, cy) => { const g = new Float32Array(cx * cy).map(() => R()); return (x, y) => { const X = x / N * cx, Y = y / N * cy, i = Math.floor(X), j = Math.floor(Y); let f = X - i, e = Y - j; f = f * f * (3 - 2 * f); e = e * e * (3 - 2 * e); const a = g[(j % cy) * cx + i % cx], b = g[(j % cy) * cx + (i + 1) % cx], c = g[((j + 1) % cy) * cx + i % cx], d = g[((j + 1) % cy) * cx + (i + 1) % cx]; return a + (b - a) * f + (c - a) * e + (a - b - c + d) * f * e; }; };
    const fbm = (c, o, ax = 1) => { const L = []; for (let i = 0; i < o; i++) L.push(layer(Math.min(N, c * ax << i), Math.min(N, c << i))); return (x, y) => { let v = 0, a = .5, t = 0; for (const l of L) { v += l(x, y) * a; t += a; a *= .62; } return v / t; }; };
    let f; const T = TAU / N;
    switch (k) {
      case 'paper': { const a = fbm(48, 3), b = layer(256, 256); f = (x, y) => a(x, y) * .65 + b(x, y) * .35; break; }
      case 'rough': { const a = fbm(28, 4), b = layer(200, 200); f = (x, y) => clamp((a(x, y) * .7 + b(x, y) * .3 - .5) * 1.8 + .5); break; }
      case 'canvas': { const n = layer(256, 256); f = (x, y) => { const a = Math.sin(x * T * 64), b = Math.sin(y * T * 64), o = (Math.floor(x / 8) + Math.floor(y / 8)) % 2; return clamp(.5 + (o ? Math.abs(a) - .35 : Math.abs(b) - .35) * .6 + (n(x, y) - .5) * .4); }; break; }
      case 'linen': { const a = layer(24, 256), b = layer(256, 24); f = (x, y) => a(x, y) * .5 + b(x, y) * .5; break; }
      case 'noise': f = () => R(); break;
      case 'char': { const a = fbm(64, 3, 1), b = fbm(9, 3); f = (x, y) => clamp((a(x, y) - .5) * 2.4 + .3 + b(x, y) * .4); break; }
      case 'speck': { const a = layer(128, 128); f = (x, y) => a(x, y) > .72 ? 0 : 1; break; }
      case 'water': { const a = fbm(5, 5); f = (x, y) => { const v = a(x, y); return clamp(.35 + v * .7 + .35 * Math.pow(Math.abs(Math.sin(v * 16)), 12)); }; break; }
      case 'wood': { const a = fbm(4, 3), b = layer(16, 256); f = (x, y) => clamp(.5 + .3 * Math.sin((y + a(x, y) * 90) * T * 22) + (b(x, y) - .5) * .6); break; }
      case 'stone': { const a = fbm(12, 5); f = (x, y) => clamp((Math.abs(a(x, y) - .5) * 5)); break; }
      case 'cells': case 'crack': { const n = k === 'cells' ? 90 : 34, P = []; for (let i = 0; i < n; i++) P.push([R() * N, R() * N]); f = (x, y) => { let a = 1e9, b = 1e9; for (const p of P) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; } const e = Math.sqrt(b) - Math.sqrt(a); return k === 'cells' ? clamp(e / 22) : clamp(e / 5); }; break; }
      case 'hatch': { const n = layer(64, 64); f = (x, y) => clamp(.5 + Math.sin((x + y) * T * 40) * .7 + (n(x, y) - .5) * .8); break; }
      case 'cross': f = (x, y) => clamp(.6 + Math.max(Math.sin((x + y) * T * 32), Math.sin((x - y) * T * 32)) * .7 - .3); break;
      case 'dots': f = (x, y) => { const c = 32, X = (x % c) / c - .5, Y = (y % c) / c - .5; return clamp((.34 - Math.hypot(X, Y)) * 12); }; break;
      case 'lines': f = (x, y) => clamp(.5 + Math.sin(y * T * 48) * 1.4); break;
      case 'brush': { const a = layer(6, 256), b = layer(20, 512); f = (x, y) => clamp(a(x, y) * .65 + b(x, y) * .45 - .05); break; }
      case 'cloud': { const a = fbm(4, 6); f = (x, y) => clamp((a(x, y) - .5) * 1.9 + .5); break; }
      case 'knit': f = (x, y) => { const c = 32, X = (x % c) / c, Y = ((y + (X < .5 ? X : 1 - X) * 40) % c) / c; return clamp(Math.sin(Y * Math.PI) * 1.2 * Math.abs(Math.sin(X * TAU)) + .2); }; break;
      case 'grunge': { const a = fbm(6, 6), b = fbm(60, 2); f = (x, y) => clamp((a(x, y) - .47) * 5 + .5) * (.6 + .4 * b(x, y)); break; }
      default: f = () => 1;
    }
    const o = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] = f(x, y) * 255; return o;
  },
  canvas(k, S = 96) { const cv = mkCanvas(S, S), c = cv.getContext('2d'); if (this.custom[k]) { c.drawImage(this.custom[k], 0, 0, S, S); return cv; } const g = this.gen(k), id = c.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = g[y * 2 * this.N + x * 2], i = (y * S + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } c.putImageData(id, 0, 0); return cv; },
  get(k) { if (!k) return null; if (this.cache[k]) return this.cache[k]; if (this.custom[k]) return this.cache[k] = lumTex(this.custom[k], true, true); return this.cache[k] = E.mk(this.N, this.N, 'r8', { data: this.gen(k), repeat: true, mip: true }); },
};

/* ───── 기본 브러시 라이브러리 ───── */
const SETS = {
  '스케치': { stream: .12, b: [
    ['4B 연필', { shape: 'chalk', spacing: .08, rotRnd: 1, grain: 'paper', gd: .9, gs: 1.1, flow: .8, pOp: .75, pSize: .25, tiltS: 1.6, tiltO: .5, max: 28, size: .3 }],
    ['HB 샤프', { hard: .7, spacing: .08, grain: 'paper', gd: .6, flow: .9, pOp: .6, pSize: .2, max: 10, size: .3 }],
    ['색연필', { shape: 'chalk', spacing: .09, rotRnd: 1, grain: 'rough', gd: .95, gs: .9, flow: .75, pOp: .6, pSize: .3, tiltS: 1.5, max: 34 }],
    ['뭉툭한 흑연', { shape: 'char', spacing: .07, follow: 0, rotRnd: .15, azim: 1, grain: 'char', gd: .9, flow: .4, pOp: .7, tiltS: 1.2, max: 70 }],
    ['러프 스케치', { shape: 'bristle', spacing: .05, rotRnd: .3, grain: 'paper', gd: .55, flow: .95, pOp: .35, pSize: .5, max: 22 }],
    ['제도용 연필', { hard: .9, spacing: .06, grain: 'noise', gd: .3, flow: .9, pOp: .35, pSize: .1, stream: .5, max: 8 }],
    ['파랑 밑그림', { hard: .5, spacing: .1, grain: 'paper', gd: .6, flow: .45, pOp: .5, pSize: .3, max: 18, oMax: .6 }],
    ['크레용', { shape: 'chalk', spacing: .09, rotRnd: 1, grain: 'canvas', gd: .9, gs: .8, flow: .75, pOp: .35, pSize: .2, max: 60 }],
    ['왁스 색연필', { shape: 'sponge', spacing: .08, rotRnd: 1, grain: 'rough', gd: .85, flow: .6, pOp: .4, jD: .08, max: 40 }],
    ['볼펜', { hard: .95, spacing: .05, flow: .85, pOp: .4, pSize: .15, jOp: .15, max: 9, size: .3 }],
    ['낙서용 심', { shape: 'char', spacing: .06, rotRnd: .6, grain: 'noise', gd: .5, flow: .85, pSize: .5, max: 18 }]] },
  '잉크': { stream: .45, b: [
    ['매끈 펜', { hard: .96, spacing: .03, pSize: .75, tIn: .3, tOut: .5, max: 50, size: .3 }],
    ['스튜디오 펜', { hard: .97, spacing: .03, pSize: .55, stream: .7, tIn: .2, tOut: .35, max: 40, size: .3 }],
    ['일정한 선', { hard: .97, spacing: .03, pSize: 0, stream: .5, max: 60, size: .22 }],
    ['지펜', { hard: .97, spacing: .03, pSize: .95, stream: .4, tIn: .5, tOut: .8, max: 34, size: .34 }],
    ['둥근펜', { hard: .96, spacing: .03, pSize: .85, stream: .35, tIn: .35, tOut: .5, max: 14 }],
    ['마른 잉크', { shape: 'bristle', spacing: .03, follow: 1, pSize: .7, stream: .4, grain: 'rough', gd: .75, gc: 2.4, max: 60 }],
    ['번진 잉크', { hard: .75, spacing: .05, pSize: .7, grain: 'water', gd: .45, burn: .5, max: 60, jSize: .08 }],
    ['거친 테두리', { shape: 'blot', spacing: .05, rotRnd: 1, pSize: .7, max: 50 }],
    ['붓펜', { hard: .93, spacing: .025, pSize: 1, stream: .55, tIn: .5, tOut: 1.2, round: .75, rot: .6, max: 90 }],
    ['만화 말풍선', { hard: .98, spacing: .03, pSize: .1, stream: .8, max: 26 }],
    ['점선', { hard: .97, spacing: 1.9, pSize: 0, stream: .6, max: 40, size: .25 }],
    ['긴 점선', { shape: 'square', spacing: 2.2, follow: 1, round: .3, pSize: 0, stream: .6, max: 60, size: .25 }],
    ['초극세 펜', { hard: 1, spacing: .1, pSize: .5, stream: .4, max: 5, min: .3 }]] },
  '캘리그라피': { stream: .75, b: [
    ['모노라인', { hard: .97, spacing: .03, pSize: 0, max: 60, size: .3 }],
    ['굵기 붓글씨', { hard: .95, spacing: .025, pSize: 1, tOut: .4, max: 80, size: .4 }],
    ['평펜 45°', { shape: 'square', round: .18, rot: -.785, spacing: .02, pSize: .1, max: 80, size: .4 }],
    ['평펜 30°', { shape: 'square', round: .14, rot: -.52, spacing: .02, pSize: .1, max: 90, size: .4 }],
    ['분필 글씨', { shape: 'chalk', spacing: .06, rotRnd: 1, grain: 'rough', gd: .9, pSize: .4, max: 60, size: .4 }],
    ['먹 붓', { shape: 'bristle', spacing: .025, follow: .4, pSize: .95, tOut: .9, grain: 'brush', gmode: 'move', gd: .25, max: 120, size: .4 }],
    ['갈필', { shape: 'dry', spacing: .02, follow: 1, pSize: .9, tOut: .8, flow: .85, spO: .3, max: 130, size: .4 }],
    ['네온 글씨', { hard: .4, spacing: .04, pSize: .2, blend: 'add', flow: .5, max: 50, size: .35 }],
    ['그림자 펜', { shape: 'diamond', rot: .785, spacing: .02, pSize: .35, max: 80, size: .35 }],
    ['스프레이 글씨', { hard: .1, spacing: .05, pSize: .3, grain: 'noise', gd: .6, max: 90, size: .35 }]] },
  '페인팅': { stream: .15, b: [
    ['둥근 유화붓', { shape: 'bristle', spacing: .04, follow: 1, mix: 1, charge: .55, pull: .55, pSize: .4, flow: .75, max: 160 }],
    ['납작 유화붓', { shape: 'flat', spacing: .025, follow: 1, rot: 1.571, mix: 1, charge: .6, pull: .6, pSize: .2, flow: .8, max: 200 }],
    ['과슈', { shape: 'sponge', spacing: .05, rotRnd: 1, pSize: .3, grain: 'canvas', gd: .3, flow: .85, max: 140 }],
    ['아크릴', { shape: 'flat', spacing: .025, follow: 1, rot: 1.571, pSize: .3, flow: .9, grain: 'brush', gmode: 'move', gd: .35, max: 180 }],
    ['마른 붓질', { shape: 'dry', spacing: .025, follow: 1, pSize: .3, flow: .75, spO: .25, grain: 'canvas', gd: .7, max: 200 }],
    ['두꺼운 임파스토', { shape: 'bristle', spacing: .035, follow: 1, mix: 1, charge: .75, pull: .35, burn: .5, jL: .05, jD: .05, max: 160 }],
    ['블렌딩 붓', { hard: .2, spacing: .05, mix: 1, charge: .12, pull: .7, flow: .7, pSize: .2, max: 200 }],
    ['팔레트 나이프', { shape: 'square', round: .22, follow: 1, rot: 1.571, spacing: .02, mix: 1, charge: .5, pull: .8, max: 200 }],
    ['스펀지', { shape: 'sponge', spacing: .35, rotRnd: 1, scatter: .15, flow: .7, pOp: .4, max: 220 }],
    ['부채붓', { shape: 'fan', spacing: .03, follow: 1, rot: 1.571, flow: .7, pSize: .3, max: 220 }],
    ['매트 채색', { hard: .8, spacing: .05, pSize: .35, pOp: .3, grain: 'paper', gd: .25, render: 'glaze', max: 200 }],
    ['점묘', { hard: .85, spacing: .7, scatter: 1, count: 2, jSize: .5, jH: .04, jL: .1, jD: .1, max: 60 }]] },
  '수채': { stream: .2, b: [
    ['번지는 수채', { hard: .55, spacing: .06, render: 'glaze', flow: .9, wet: .8, grain: 'water', gd: .35, gs: .6, pSize: .4, pOp: .3, oMax: .8, max: 220, size: .4 }],
    ['맑은 수채', { hard: .7, spacing: .05, render: 'glaze', flow: .6, wet: .7, grain: 'paper', gd: .3, pSize: .45, max: 240, size: .4 }],
    ['물 얼룩', { shape: 'blot', spacing: .25, rotRnd: 1, jSize: .4, render: 'glaze', flow: .8, wet: 1, grain: 'water', gd: .4, max: 260, size: .4 }],
    ['수채 납작붓', { shape: 'flat', spacing: .025, follow: 1, rot: 1.571, render: 'glaze', flow: .85, wet: .5, grain: 'rough', gd: .5, max: 240, size: .4 }],
    ['젖은 번짐', { shape: 'cloud', spacing: .12, rotRnd: 1, flow: .16, grain: 'water', gd: .5, max: 320, size: .4 }],
    ['수채 점', { shape: 'splat', spacing: 1.2, scatter: .9, rotRnd: 1, jSize: .6, flow: .55, wet: .5, max: 160 }],
    ['과립 안료', { hard: .5, spacing: .06, render: 'glaze', flow: .85, wet: .4, grain: 'char', gd: .8, gs: 1.4, max: 220, size: .4 }],
    ['마른 수채', { shape: 'bristle', spacing: .025, follow: 1, render: 'glaze', flow: .8, grain: 'rough', gd: 1, max: 200, size: .4 }],
    ['물로 섞기', { hard: .3, spacing: .06, mix: 1, charge: 0, pull: .75, flow: .5, max: 220 }],
    ['먹물 농담', { shape: 'bristle', spacing: .03, follow: 1, render: 'glaze', flow: .95, wet: .45, pSize: .8, pOp: .4, grain: 'water', gd: .3, max: 200, size: .4 }]] },
  '에어브러시': { stream: 0, b: [
    ['부드러운 에어', { hard: 0, spacing: .06, flow: .12, pFlow: .7, pSize: 0, max: 500, size: .4 }],
    ['중간 에어', { hard: .4, spacing: .05, flow: .2, pFlow: .7, pSize: 0, max: 400, size: .35 }],
    ['단단한 에어', { hard: .85, spacing: .04, flow: .5, pFlow: .6, pSize: 0, max: 300, size: .3 }],
    ['딱딱한 채색', { hard: .97, spacing: .04, pSize: .2, max: 300, size: .3 }],
    ['고운 분무', { shape: 'spray', spacing: .12, rotRnd: 1, flow: .3, pFlow: .5, pSize: .1, max: 400 }],
    ['굵은 분무', { shape: 'spray', spacing: .3, rotRnd: 1, scatter: .25, flow: .7, max: 300 }],
    ['노이즈 에어', { hard: 0, spacing: .06, flow: .25, grain: 'noise', gd: .9, max: 400 }],
    ['스프레이 캔', { hard: .1, spacing: .05, flow: .35, grain: 'noise', gd: .55, gs: .7, pSize: .1, max: 260 }]] },
  '목탄·파스텔': { stream: 0, b: [
    ['버드나무 목탄', { shape: 'char', spacing: .05, azim: 1, grain: 'char', gd: 1, flow: .5, pOp: .6, tiltS: 1.2, max: 120 }],
    ['압축 목탄', { shape: 'chalk', spacing: .06, rotRnd: 1, grain: 'rough', gd: .9, flow: .8, pOp: .5, max: 80 }],
    ['목탄 블록', { shape: 'square', round: .4, follow: .0, spacing: .04, grain: 'char', gd: 1, flow: .6, pOp: .7, max: 240 }],
    ['소프트 파스텔', { shape: 'chalk', spacing: .07, rotRnd: 1, grain: 'paper', gd: .8, flow: .5, pOp: .4, jD: .04, max: 150 }],
    ['오일 파스텔', { shape: 'sponge', spacing: .05, rotRnd: 1, grain: 'canvas', gd: .8, mix: 1, charge: .7, pull: .4, max: 120 }],
    ['분필', { shape: 'chalk', spacing: .08, rotRnd: 1, grain: 'rough', gd: 1, gc: 2, flow: .8, max: 90 }],
    ['칠판 가루', { shape: 'spray', spacing: .08, rotRnd: 1, grain: 'rough', gd: .7, flow: .8, max: 180 }],
    ['콩테', { shape: 'char', spacing: .05, rotRnd: .2, grain: 'canvas', gd: .85, flow: .75, pOp: .5, max: 70 }],
    ['번진 목탄', { shape: 'smoke', spacing: .1, rotRnd: 1, grain: 'paper', gd: .6, flow: .2, max: 260 }]] },
  '마커': { stream: .35, b: [
    ['알코올 마커', { shape: 'square', round: .45, rot: -.6, spacing: .03, render: 'glaze', flow: .6, blend: 'multiply', pSize: 0, max: 140, size: .35 }],
    ['둥근 마커', { hard: .93, spacing: .04, render: 'glaze', flow: .65, blend: 'multiply', pSize: .1, max: 100, size: .35 }],
    ['형광펜', { shape: 'square', round: .3, rot: -.2, spacing: .03, render: 'glaze', flow: .5, blend: 'multiply', pSize: 0, max: 100, size: .4 }],
    ['다 쓴 마커', { shape: 'flat', spacing: .03, follow: .2, render: 'glaze', flow: .8, grain: 'rough', gd: .8, pSize: 0, max: 120, size: .35 }],
    ['사인펜', { hard: .95, spacing: .04, render: 'glaze', flow: .92, burn: .3, pSize: .15, max: 30, size: .4 }],
    ['페인트 마커', { hard: .96, spacing: .04, pSize: .05, flow: .98, max: 70, size: .35 }],
    ['붓 마커', { hard: .92, spacing: .03, render: 'glaze', flow: .7, blend: 'multiply', pSize: .9, tOut: .5, max: 110, size: .4 }],
    ['겹침 마커', { shape: 'square', round: .5, follow: 1, spacing: .04, flow: .12, pSize: 0, max: 140, size: .35 }]] },
  '자연': { stream: .1, b: [
    ['흩날리는 잎', { shape: 'leaf', spacing: .8, scatter: 1.2, rotRnd: 1, jSize: .5, jH: .04, jL: .15, jD: .2, round: .7, max: 120 }],
    ['나뭇잎 무리', { shape: 'leaves', spacing: .3, scatter: .5, rotRnd: 1, jSize: .3, jH: .03, jL: .12, jD: .22, max: 220 }],
    ['풀밭', { shape: 'grass', spacing: .22, rotRnd: .08, jSize: .4, jH: .03, jL: .12, jD: .2, flip: true, max: 220 }],
    ['솔가지', { shape: 'needle', spacing: .45, follow: 1, rot: 1.571, jSize: .2, jD: .2, flip: true, max: 200 }],
    ['꽃잎', { shape: 'petal', spacing: .9, scatter: 1.3, rotRnd: 1, jSize: .6, jH: .03, jL: .15, round: .8, max: 90 }],
    ['들꽃', { shape: 'flower', spacing: 1, scatter: 1.3, rotRnd: 1, jSize: .5, jH: .12, jL: .1, max: 110 }],
    ['뭉게구름', { shape: 'cloud', spacing: .16, scatter: .25, rotRnd: 1, jSize: .5, flow: .25, pFlow: .5, max: 420 }],
    ['안개', { shape: 'cloud', spacing: .12, rotRnd: 1, flow: .06, grain: 'cloud', gd: .6, max: 600 }],
    ['연기', { shape: 'smoke', spacing: .1, rotRnd: 1, jSize: .4, flow: .14, max: 360 }],
    ['바위', { shape: 'rock', spacing: .12, rotRnd: .5, jD: .2, jL: .12, flow: .8, grain: 'stone', gd: .4, max: 240 }],
    ['눈 내림', { hard: .4, spacing: 1.4, scatter: 3, count: 2, jSize: .8, jOp: .5, max: 40, size: .3 }],
    ['빗줄기', { shape: 'rain', spacing: .7, scatter: .8, jOp: .5, flow: .6, max: 300 }],
    ['나무껍질', { shape: 'dry', spacing: .03, follow: 1, grain: 'wood', gd: .9, max: 160 }],
    ['물방울', { shape: 'bubble', spacing: 1.1, scatter: 1.2, jSize: .7, max: 110 }],
    ['깃털', { shape: 'feather', spacing: 1, scatter: .8, rotRnd: 1, jSize: .4, max: 160 }]] },
  '빛·효과': { stream: .1, b: [
    ['은은한 빛', { hard: 0, spacing: .06, flow: .15, blend: 'add', pSize: .2, max: 400 }],
    ['네온', { hard: .3, spacing: .04, flow: .5, blend: 'add', pSize: .2, stream: .6, max: 60, size: .4 }],
    ['반짝이', { shape: 'spark', spacing: 1, scatter: 1.6, jSize: .8, rotRnd: .06, blend: 'add', jOp: .4, max: 120 }],
    ['별가루', { hard: .6, spacing: .6, scatter: 2.6, count: 3, jSize: .9, jOp: .6, blend: 'add', max: 22, size: .4 }],
    ['별', { shape: 'star', spacing: 1.2, scatter: 1.3, rotRnd: 1, jSize: .6, jH: .06, max: 90 }],
    ['성운', { shape: 'cloud', spacing: .14, rotRnd: 1, flow: .12, jH: .08, blend: 'add', grain: 'cloud', gd: .5, max: 420 }],
    ['보케', { shape: 'bubble', spacing: 1.2, scatter: 2, jSize: .7, jH: .05, flow: .35, blend: 'add', max: 200 }],
    ['불꽃', { shape: 'smoke', spacing: .1, rotRnd: 1, jSize: .5, flow: .3, jH: .05, jL: .1, blend: 'add', max: 200 }],
    ['빛줄기', { hard: 0, round: .06, spacing: .05, follow: 1, flow: .3, blend: 'add', tIn: .6, tOut: 1, max: 300 }],
    ['눈송이', { shape: 'snow', spacing: 1.2, scatter: 1.6, rotRnd: 1, jSize: .7, max: 80 }],
    ['하트', { shape: 'heart', spacing: 1.1, scatter: 1, rotRnd: .15, jSize: .5, jH: .03, max: 80 }]] },
  '텍스처': { stream: 0, b: [
    ['캔버스 천', { hard: .8, spacing: .06, grain: 'canvas', gd: 1, gc: 2, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['리넨', { hard: .8, spacing: .06, grain: 'linen', gd: 1, gc: 2.4, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['나뭇결', { hard: .9, spacing: .06, grain: 'wood', gd: 1, gc: 1.6, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['돌', { hard: .8, spacing: .06, grain: 'stone', gs: 1.6, gd: 1, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['그런지', { hard: .7, spacing: .06, grain: 'grunge', gs: 1.6, gd: 1, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['갈라진 벽', { hard: .9, spacing: .06, grain: 'crack', gs: 2.6, gd: 1, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['망점', { hard: .97, spacing: .06, grain: 'dots', gs: 1.6, gd: 1, gc: 1, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['빗금', { hard: .97, spacing: .06, grain: 'hatch', gd: 1, gc: 1.6, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['교차 빗금', { hard: .97, spacing: .06, grain: 'cross', gd: 1, gc: 1.6, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['가로줄', { hard: .97, spacing: .06, grain: 'lines', gd: 1, gc: 1, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['비늘', { hard: .97, spacing: .06, grain: 'cells', gs: 2.6, gd: 1, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['뜨개', { hard: .97, spacing: .06, grain: 'knit', gd: 1, render: 'glaze', flow: .8, max: 400, size: .5 }],
    ['물감 튀김', { shape: 'splat', spacing: .9, scatter: 1, rotRnd: 1, jSize: .7, max: 200 }],
    ['균열', { shape: 'web', spacing: .8, rotRnd: 1, jSize: .4, max: 260 }]] },
  '인물·머리': { stream: .4, b: [
    ['머릿결', { shape: 'hair', spacing: .012, follow: 1, rot: 1.571, pSize: .8, tIn: .4, tOut: .9, flow: .8, max: 120 }],
    ['잔머리', { hard: .9, spacing: .05, pSize: .9, tIn: .6, tOut: 1.2, max: 8 }],
    ['굵은 머리', { shape: 'flat', spacing: .02, follow: 1, rot: 1.571, pSize: .9, tIn: .4, tOut: 1, grain: 'brush', gmode: 'move', gd: .4, max: 160 }],
    ['속눈썹', { hard: .95, spacing: .03, pSize: 1, tIn: .1, tOut: 1.4, max: 16 }],
    ['피부 질감', { shape: 'spray', spacing: .3, rotRnd: 1, flow: .12, jOp: .4, max: 260 }],
    ['볼터치', { hard: 0, spacing: .07, flow: .08, grain: 'paper', gd: .3, max: 420 }],
    ['털', { shape: 'fur', spacing: .16, follow: 1, rot: 1.571, jSize: .3, jD: .12, jL: .08, flip: true, max: 160 }],
    ['주근깨', { hard: .6, spacing: 1.2, scatter: 2.4, jSize: .8, jOp: .5, max: 16 }]] },
  '도구·픽셀': { stream: 0, b: [
    ['1픽셀 펜', { shape: 'square', spacing: 1, pSize: 0, min: 1, max: 1, px: 1 }],
    ['픽셀 펜', { shape: 'square', spacing: .25, pSize: 0, min: 1, max: 32, px: 1, size: .3 }],
    ['딱딱한 지우개', { hard: .97, spacing: .04, pSize: .3, max: 200, size: .35 }],
    ['부드러운 지우개', { hard: .1, spacing: .05, flow: .35, pSize: .2, max: 400, size: .35 }],
    ['납작 도장', { shape: 'square', spacing: .04, follow: 1, pSize: 0, max: 200 }],
    ['삼각 도장', { shape: 'tri', spacing: 1.05, follow: 1, rot: 1.571, pSize: 0, max: 140 }],
    ['고리 줄', { shape: 'ring', spacing: .7, pSize: 0, max: 100 }],
    ['재봉선', { hard: .95, shape: 'square', round: .28, spacing: 1.5, follow: 1, pSize: 0, stream: .6, max: 40 }],
    ['하프톤 도장', { shape: 'dots', spacing: .9, pSize: 0, max: 200 }],
    ['십자수', { shape: 'cross', rot: .785, spacing: .95, pSize: 0, max: 50 }]] },
};
const Lib = {
  sets: [], recent: [], byId: {},
  builtin() { return Object.entries(SETS).map(([name, s], i) => ({ id: 'b' + i, name, builtin: true, brushes: s.b.map(([n, o], j) => mkBrush({ stream: s.stream, ...o, name: n }, `b${i}_${j}`)) })); },
  index() { this.byId = {}; for (const s of this.sets) for (const b of s.brushes) this.byId[b.id] = b; },
  async load() {
    this.sets = this.builtin(); const sv = await DB.get('kv', 'brushes').catch(() => null);
    if (sv) {
      for (const [k, v] of Object.entries(sv.shapes || {})) Shapes.custom[k] = await dataCanvas(v);
      for (const [k, v] of Object.entries(sv.grains || {})) Grains.custom[k] = await dataCanvas(v);
      this.index(); for (const [id, o] of Object.entries(sv.edits || {})) if (this.byId[id]) Object.assign(this.byId[id], o);
      const hide = new Set(sv.hidden || []); for (const s of this.sets) s.brushes = s.brushes.filter(b => !hide.has(b.id));
      for (const [sid, arr] of Object.entries(sv.added || {})) { const s = this.sets.find(x => x.id === sid); s && s.brushes.unshift(...arr.map(b => mkBrush(b, b.id))); }
      this.sets.unshift(...(sv.user || []).map(s => ({ ...s, brushes: s.brushes.map(b => mkBrush(b, b.id)) }))); this.recent = sv.recent || [];
      this.edits = sv.edits || {}; this.hidden = sv.hidden || [];
    } else { this.edits = {}; this.hidden = []; }
    this.index();
  },
  save: debounce(() => {
    const added = {}; for (const s of Lib.sets) if (s.builtin) { const a = s.brushes.filter(b => !b.id.startsWith('b') || !/^b\d+_\d+$/.test(b.id)); if (a.length) added[s.id] = a; }
    const ser = m => Object.fromEntries(Object.entries(m).map(([k, c]) => [k, c.toDataURL()]));
    DB.set('kv', 'brushes', { edits: Lib.edits, hidden: Lib.hidden, added, user: Lib.sets.filter(s => !s.builtin), recent: Lib.recent, shapes: ser(Shapes.custom), grains: ser(Grains.custom) });
  }, 500),
  edited(b) { if (/^b\d+_\d+$/.test(b.id)) { const { id, ...r } = b; this.edits[b.id] = r; } delete Preview.cache[b.id]; this.save(); },
  original(id) { for (const s of this.builtin()) for (const b of s.brushes) if (b.id === id) return b; return null; },
  setOf(b) { return this.sets.find(s => s.brushes.includes(b)); },
  use(b) { this.recent = [b.id, ...this.recent.filter(i => i !== b.id)].slice(0, 16); this.save(); },
};
const dataCanvas = url => new Promise((ok, no) => { const i = new Image; i.onload = () => { const c = mkCanvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); ok(c); }; i.onerror = no; i.src = url; });
