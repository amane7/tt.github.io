'use strict';
/* ============================================================
   MV kit — core: timing, math, text, sprites, motifs
   すべて「時刻 t の純関数」で描く（フレーム単位で再現可能）。この層は曲に依存しない。
   ============================================================ */
const VERT = new URLSearchParams(location.search).has('v'); // ?v = 9:16 ショート版
const W = VERT ? 1080 : 1920, H = VERT ? 1920 : 1080;
const TM = window.TIMING, BEAT = TM.beat, BAR = BEAT * 4, BAR0 = TM.bar0, DUR = TM.dur;
const bar = k => BAR0 + k * BAR;                 // 小節 k の頭の時刻
const LY = TM.lines;
/* 配色は「役割」で持つ。曲ごとに SONG.palette で key / acc / base などを差し替える（setPalette が派生色を作る）。
   key=主役の色  acc=差し色  base=暗い地の色  pop=3色目  ink=文字と輪郭の黒  paper=紙の白 */
const C = {
  key: '#E6007E', acc: '#D4AF37', base: '#2A1B3D', pop: '#6fe3c6',
  ink: '#14101c', black: '#08060c', paper: '#F4EEDD', grey: '#8A8D91', white: '#ffffff', red: '#ff2a55'
};
const _hex = c => { c = c.replace('#', ''); if (c.length === 3) c = c.replace(/./g, m => m + m); return [0, 2, 4].map(i => parseInt(c.substr(i, 2), 16)); };
const mix = (a, b, k) => { const x = _hex(a), y = _hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const rgba = (c, a) => { const x = _hex(c); return `rgba(${x[0]},${x[1]},${x[2]},${(+a).toFixed(3)})`; };
function setPalette(p = {}) {
  Object.assign(C, p);
  const d = (k, v) => { if (!(k in p)) C[k] = v; };
  d('keyL', mix(C.key, '#ffffff', .38)); d('keyD', mix(C.key, '#000000', .42));
  d('accL', mix(C.acc, '#ffffff', .45)); d('accD', mix(C.acc, '#000000', .42));
  d('base2', mix(mix(C.base, '#ffffff', .16), C.key, .10)); d('base3', mix(C.base, '#000000', .42)); d('deep', mix(C.base, '#000000', .72));
  d('paper2', mix(C.paper, C.ink, .12));
}
setPalette();

/* ---------- math ---------- */
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
const lerp = (a, b, k) => a + (b - a) * k;
const prog = (t, a, b) => sat((t - a) / (b - a));
const frac = x => x - Math.floor(x);
const TAU = Math.PI * 2;
const E = {
  lin: x => x,
  inQ: x => x * x, outQ: x => 1 - (1 - x) * (1 - x),
  inC: x => x * x * x, outC: x => 1 - Math.pow(1 - x, 3),
  ioC: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,
  outE: x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x),
  inE: x => x <= 0 ? 0 : Math.pow(2, 10 * x - 10),
  outB: x => { const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
  outB2: x => { const c = 3.2; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
  outEl: x => x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - .75) * TAU / 3) + 1,
  bounce: x => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; }
};
function hash(n) { n = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B); n ^= n >>> 13; n = Math.imul(n, 0xC2B2AE35); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
const rnd = (seed, i = 0) => hash(seed * 7919 + i * 104729 + 17);
const rr = (seed, i, a, b) => a + (b - a) * rnd(seed, i);
function noise(x, seed = 0) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(rnd(seed, i), rnd(seed, i + 1), u) * 2 - 1; }
function fbm(x, seed = 0) { return noise(x, seed) * .6 + noise(x * 2.1, seed + 9) * .3 + noise(x * 4.3, seed + 21) * .1; }

/* ---------- audio-reactive ---------- */
function env(name, t) { const a = TM.env[name], x = t * TM.fps_env, i = Math.floor(x); if (i < 0) return 0; if (i >= a.length - 1) return 0; return a[i] + (a[i + 1] - a[i]) * (x - i); }
function lastOnset(list, t) { let lo = 0, hi = list.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (list[m][0] <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
function kick(t, decay = .16) { const i = lastOnset(TM.kick, t); if (i < 0) return 0; return Math.exp(-(t - TM.kick[i][0]) / decay); }
function snare(t, decay = .12) { const i = lastOnset(TM.snare, t); if (i < 0) return 0; return Math.exp(-(t - TM.snare[i][0]) / decay) * sat(TM.snare[i][1] / 12); }
const beatPos = t => (t - TM.beat0) / BEAT;
const barPos = t => (t - BAR0) / BAR;
function beatPulse(t, decay = .18, div = 1) { const p = frac(beatPos(t) * div); return Math.exp(-p * BEAT / div / decay); }
const beatIdx = (t, div = 1) => Math.floor(beatPos(t) * div + 1e-6);
function hit(t, t0, decay = .25) { return t < t0 ? 0 : Math.exp(-(t - t0) / decay); }

/* ---------- lyrics ---------- */
const lineText = i => LY[i].chars.map(c => c[0]).join('');
function sub(i, str, nth = 0) {
  const text = lineText(i); let idx = -1;
  for (let k = 0; k <= nth; k++) { idx = text.indexOf(str, idx + 1); if (idx < 0) throw new Error(`sub: "${str}" not in line ${i} "${text}"`); }
  const ch = LY[i].chars; return { t0: ch[idx][1], t1: ch[idx + str.length - 1][1], idx, n: str.length };
}
const ct = (i, str, nth = 0) => sub(i, str, nth).t0;   // その文字が歌われる時刻

/* ---------- fonts ---------- */
const FONTS = {
  dela: ['Dela Gothic One', 400], reg: ['Reggae One', 400], min: ['Shippori Mincho B1', 800], zk: ['Zen Kaku Gothic New', 900],
  zkm: ['Zen Kaku Gothic New', 500], dot: ['DotGothic16', 400], anton: ['Anton', 400], bebas: ['Bebas Neue', 400],
  boku: ['Yuji Boku', 400], potta: ['Potta One', 400], rock: ['RocknRoll One', 400]
};
const fontStr = (key, size) => { const f = FONTS[key]; return `${f[1]} ${size}px "${f[0]}"`; };
const _cw = new Map(); let _mctx = null;
function cw(key, ch) { // 文字幅（em単位）
  const k = key + ch; let v = _cw.get(k);
  if (v === undefined) { if (!_mctx) _mctx = document.createElement('canvas').getContext('2d'); _mctx.font = fontStr(key, 200); v = _mctx.measureText(ch).width / 200; _cw.set(k, v); }
  return v;
}
const textW = (key, size, str, tr = 0) => { let w = 0; for (const ch of str) w += cw(key, ch) * size + tr * size; return w - tr * size; };

/* ---------- char animations ---------- */
function charAnim(kind, age, seed) {
  const A = { a: 1, s: 1, sx: 1, dx: 0, dy: 0, rot: 0 };
  switch (kind) {
    case 'pop': { const k = E.outB(prog(age, 0, .16)); A.s = lerp(.2, 1, k); A.a = prog(age, 0, .04); break; }
    case 'slam': { const k = E.outE(prog(age, 0, .22)); A.s = lerp(2.6, 1, k); A.a = prog(age, 0, .05); break; }
    case 'rise': { const k = E.outC(prog(age, 0, .28)); A.dy = lerp(.55, 0, k); A.a = prog(age, 0, .1); break; }
    case 'drop': { const k = E.bounce(prog(age, 0, .4)); A.dy = lerp(-1.1, 0, k); A.a = prog(age, 0, .05); break; }
    case 'fade': { A.a = prog(age, 0, .35); break; }
    case 'soft': { const k = E.outC(prog(age, 0, .6)); A.a = k; A.dy = lerp(.18, 0, k); break; }
    case 'side': { const k = E.outE(prog(age, 0, .3)); A.dx = lerp(-.8, 0, k); A.a = prog(age, 0, .08); break; }
    case 'spin': { const k = E.outB(prog(age, 0, .3)); A.rot = lerp(-1.2, 0, k) * (rnd(seed) > .5 ? 1 : -1); A.s = lerp(.3, 1, k); A.a = prog(age, 0, .05); break; }
    case 'squash': { const k = E.outEl(prog(age, 0, .5)); A.sx = lerp(1.7, 1, k); A.s = lerp(.5, 1, k); A.a = prog(age, 0, .04); break; }
    case 'type': default: break;
  }
  return A;
}

/* ---------- text block ----------
   rows: [ [ [str,style], ... ], ... ]   style: {f,s,c,o,ow,bg,bgc,pad,tr,sx,sh,ml,mr,dy,rot,t,dt,k(anim)}
   opts: {i,x,y,align,lh,anim,exit,lead,tEnd,hold,ghost,jit,seed,rot,scale,fitW,st,dry}
*/
function block(ctx, t, o) {
  const line = o.i != null ? LY[o.i] : null, chars = line ? line.chars : null, text = line ? lineText(o.i) : '';
  let cursor = o.cur || 0; const lead = o.lead ?? .07;
  const tEnd = (o.tEnd ?? (line ? line.end : 1e9)) + (o.hold || 0);
  const rows = []; let maxW = 0;
  for (const row of o.rows) {
    const spans = []; let wsum = 0, maxS = 0;
    for (const sp of row) {
      const str = sp[0], st = Object.assign({}, o.st || {}, sp[1] || {});
      const size = st.s || 100, fk = st.f || 'dela', tr = (st.tr || 0) * size;
      const idx = (chars && st.t == null) ? text.indexOf(str, cursor) : -1;
      const glyphs = []; let x = (st.pad || 0) * size;
      for (let k = 0; k < str.length; k++) {
        const ch = str[k], w = cw(fk, ch) * size * (st.sx || 1);
        let tc;
        if (st.t != null) tc = st.t + (st.dt || 0) * k;
        else if (idx >= 0) tc = chars[idx + k][1];
        else tc = chars ? chars[Math.min(cursor, chars.length - 1)][1] : 0;
        glyphs.push({ ch, x, w, t: tc - lead }); x += w + tr;
      }
      if (idx >= 0) cursor = idx + str.length;
      const wspan = x - tr + (st.pad || 0) * size;
      const x0 = wsum + (st.ml || 0) * size;
      spans.push({ glyphs, st, size, fk, w: wspan, x0, str });
      wsum = x0 + wspan + (st.mr || 0) * size; maxS = Math.max(maxS, size * (st.lhk || 1));
    }
    rows.push({ spans, w: wsum, h: maxS, bg: spans.some(s => s.st.bg) }); maxW = Math.max(maxW, wsum);
  }
  const lh = o.lh ?? 1.12; let K = o.scale || 1;
  const lhOf = r => r.bg ? Math.max(lh, 1.2) : lh;      // 札（bg）のある行は、札の下端が次の行にかぶらないよう行送りを広げる
  if (o.fitW) K *= (o.fit === 'exact' ? o.fitW / maxW : Math.min(1, o.fitW / maxW));
  if (o.fitH) { let hh = 0; rows.forEach((r, n) => { hh += r.h * (n < rows.length - 1 ? lhOf(r) : 1); }); if (hh * K > o.fitH) K = o.fitH / hh; }
  const info = { rows: [], w: maxW * K, h: 0, K };
  let yy = 0;
  for (const r of rows) {
    const rx = o.align === 'c' ? -r.w / 2 : o.align === 'r' ? -r.w : 0; const base = yy + r.h * .88;
    const ri = { x: o.x + rx * K, y: o.y + yy * K, w: r.w * K, h: r.h * K, base: o.y + base * K, spans: [] };
    for (const s of r.spans) ri.spans.push({ x: o.x + (rx + s.x0) * K, y: o.y + (base - s.size * .88) * K, w: s.w * K, h: s.size * K, base: o.y + base * K, t0: s.glyphs[0].t, t1: s.glyphs[s.glyphs.length - 1].t, str: s.str });
    info.rows.push(ri); r._rx = rx; r._base = base; yy += r.h * lhOf(r);
  }
  info.h = (yy - (rows.length ? rows[rows.length - 1].h * (lhOf(rows[rows.length - 1]) - 1) : 0)) * K; info.cur = cursor;
  if (o.dry) return info;
  if (window.LINT && !o.rot && !o.nolint) lintBox(t, o, info);
  // exit
  let exA = 1, exDy = 0, exDx = 0; const ex = o.exit || 'cut';
  if (t >= tEnd) {
    const age = t - tEnd;
    if (ex === 'cut') return info;
    if (ex === 'fade') { exA = 1 - prog(age, 0, o.exitDur || .25); }
    else if (ex === 'up') { const k = E.inC(prog(age, 0, o.exitDur || .22)); exA = 1 - k; exDy = -80 * k; }
    else if (ex === 'down') { const k = E.inC(prog(age, 0, o.exitDur || .22)); exA = 1 - k; exDy = 80 * k; }
    else if (ex === 'left') { const k = E.inC(prog(age, 0, o.exitDur || .2)); exA = 1 - k; exDx = -260 * k; }
    else if (ex === 'right') { const k = E.inC(prog(age, 0, o.exitDur || .2)); exA = 1 - k; exDx = 260 * k; }
    if (exA <= 0) return info;
  }
  const anim = o.anim || 'pop', seed = o.seed ?? (o.i ?? 0) * 31 + 7, jit = o.jit || 0;
  ctx.save();
  ctx.translate(o.x + exDx, o.y + exDy); if (o.rot) ctx.rotate(o.rot); ctx.scale(K, K);
  const baseAlpha = ctx.globalAlpha * exA * (o.alpha ?? 1);
  ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  let gi = 0;
  for (const r of rows) {
    for (const s of r.spans) {
      const st = s.st, size = s.size, sx0 = r._rx + s.x0, by = r._base + (st.dy || 0) * size;
      ctx.font = fontStr(s.fk, size);
      // ラベル背景：歌われた分だけ伸びる
      if (st.bg) {
        let rev = 0; for (const g of s.glyphs) if (t >= g.t) rev = g.x + g.w;
        if (rev > 0) {
          const k = st.bgFull ? 1 : 1; const wbox = (st.bgFull ? s.w : rev + (st.pad || 0) * size);
          const a0 = E.outE(prog(t - s.glyphs[0].t, 0, .18));
          ctx.globalAlpha = baseAlpha; ctx.fillStyle = st.bg;
          const bh = size * (st.bgh || 1.16), byy = by - size * .9 - (bh - size * 1.16) / 2 + size * (st.bgdy || 0);
          ctx.save(); if (st.bgsk) { ctx.transform(1, 0, st.bgsk, 1, -st.bgsk * (byy + bh / 2), 0); }
          ctx.fillRect(sx0, byy + bh * (1 - a0) / 2, wbox * k, bh * a0); ctx.restore();
        }
      }
      for (const g of s.glyphs) {
        gi++;
        const age = t - g.t;
        if (age < 0) {
          if (o.ghost) { ctx.globalAlpha = baseAlpha * (o.ghostA ?? .22); ctx.lineWidth = Math.max(1.5, size * .012); ctx.strokeStyle = o.ghost; ctx.strokeText(g.ch, sx0 + g.x, by); }
          continue;
        }
        const A = charAnim(st.k || anim, age, seed + gi);
        const jr = jit ? (rnd(seed, gi) - .5) * jit : 0, jy = jit ? (rnd(seed, gi + 99) - .5) * jit * size * .5 : 0;
        ctx.save();
        ctx.translate(sx0 + g.x + g.w / 2 + A.dx * size, by - size * .36 + A.dy * size + jy);
        ctx.rotate(A.rot + jr + (st.rot || 0)); ctx.scale(A.s * A.sx * (st.sx || 1), A.s); if (st.sk) ctx.transform(1, 0, st.sk, 1, 0, 0);
        ctx.globalAlpha = baseAlpha * A.a * (st.a ?? 1);
        const gx = -g.w / 2 / (st.sx || 1), gy = size * .36;
        if (st.sh) { ctx.fillStyle = st.sh[2]; ctx.fillText(g.ch, gx + st.sh[0], gy + st.sh[1]); if (st.o) { ctx.lineWidth = st.ow || size * .1; ctx.strokeStyle = st.sh[2]; ctx.strokeText(g.ch, gx + st.sh[0], gy + st.sh[1]); } }
        if (st.o) { ctx.lineWidth = st.ow || size * .1; ctx.strokeStyle = st.o; ctx.strokeText(g.ch, gx, gy); }
        if (st.c !== 'none') { ctx.fillStyle = typeof st.c === 'function' ? st.c(gi, age) : (st.c || C.white); ctx.fillText(g.ch, gx, gy); }
        ctx.restore();
      }
    }
  }
  ctx.restore();
  return info;
}

/* はみ出し検査（tools/check.mjs が使う）。歌詞ブロックが安全枠の外に出たら記録する。 */
const SAFE = VERT ? { x0: 40, x1: W - 40, y0: 150, y1: 1560 } : { x0: 40, x1: W - 40, y0: 30, y1: H - 30 };
function lintBox(t, o, info) {
  for (const r of info.rows) {
    if (r.w < 2) continue;
    const bad = r.x < SAFE.x0 - 1 ? 'left' : r.x + r.w > SAFE.x1 + 1 ? 'right' : r.y < SAFE.y0 - 1 ? 'top' : r.y + r.h > SAFE.y1 + 1 ? 'bottom' : null;
    if (bad) window.LINT.push({ t: +t.toFixed(2), i: o.i ?? -1, side: bad, text: r.spans.map(s => s.str).join(''), box: [r.x, r.y, r.w, r.h].map(Math.round) });
  }
}

/* ---------- vertical text (縦書き) ---------- */
const V_ROT = new Set('ー―—…〜～「」『』（）()─-–');
const V_PUNCT = new Set('、。，．');
const V_SMALL = new Set('っゃゅょぁぃぅぇぉッャュョァィゥェォ');
function vtext(ctx, t, o) { // o: {i, cols:[str,...], x,y,size,f,c,gap,lsp,anim,lead,tEnd,exit,st:{str:{c,..}}}
  const line = o.i != null ? LY[o.i] : null, chars = line ? line.chars : null, text = line ? lineText(o.i) : '';
  let cursor = o.cur || 0; const size = o.size || 60, fk = o.f || 'min', lsp = o.lsp ?? 1.08, gap = o.gap ?? 1.5, lead = o.lead ?? .1;
  const tEnd = (o.tEnd ?? (line ? line.end : 1e9)) + (o.hold || 0);
  let exA = 1; if (t >= tEnd) { if ((o.exit || 'fade') === 'cut') return; exA = 1 - prog(t - tEnd, 0, o.exitDur || .5); if (exA <= 0) return; }
  ctx.save(); ctx.font = fontStr(fk, size); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  const baseA = ctx.globalAlpha * exA; let gi = 0;
  o.cols.forEach((col, ci) => {
    const str = Array.isArray(col) ? col[0] : col, cst = Array.isArray(col) ? col[1] || {} : {};
    const idx = chars ? text.indexOf(str, cursor) : -1; if (idx >= 0) cursor = idx + str.length;
    const cx = o.x - ci * size * gap + (cst.dx || 0), cy0 = o.y + (cst.dy || 0); let k2 = 0;
    for (let k = 0; k < str.length; k++) {
      const ch = str[k]; gi++;
      const tc = (o.t != null ? o.t + (o.dt || 0) * gi : idx >= 0 ? chars[idx + k][1] : 0) - lead, age = t - tc;
      const cyc = cy0 + k2 * size * lsp + size * .5; k2 += V_PUNCT.has(ch) ? .55 : 1;
      if (age < 0) continue;
      const A = charAnim(o.anim || 'soft', age, gi);
      ctx.save(); ctx.globalAlpha = baseA * A.a; ctx.translate(cx + A.dx * size, cyc + A.dy * size); ctx.scale(A.s, A.s);
      const col2 = cst.c || o.c || C.paper;
      if (V_ROT.has(ch)) { ctx.rotate(Math.PI / 2); if (o.o) { ctx.lineWidth = o.ow || size * .1; ctx.strokeStyle = o.o; ctx.strokeText(ch, 0, size * .36); } ctx.fillStyle = col2; ctx.fillText(ch, 0, size * .36); }
      else {
        let ox = 0, oy = 0; if (V_PUNCT.has(ch)) { ox = size * .62; oy = -size * .58; } else if (V_SMALL.has(ch)) { ox = size * .1; oy = -size * .1; }
        if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = size * .5; }
        if (o.o) { ctx.lineWidth = o.ow || size * .1; ctx.strokeStyle = o.o; ctx.strokeText(ch, ox, size * .36 + oy); }
        ctx.fillStyle = col2; ctx.fillText(ch, ox, size * .36 + oy);
      }
      ctx.restore();
    }
  });
  ctx.restore();
}
/* simple one-shot label */
function label(ctx, str, x, y, o = {}) {
  const size = o.s || 28, fk = o.f || 'bebas';
  ctx.save(); ctx.font = fontStr(fk, size); ctx.textBaseline = 'alphabetic'; ctx.textAlign = o.align || 'left'; ctx.globalAlpha *= o.a ?? 1;
  if (o.rot) { ctx.translate(x, y); ctx.rotate(o.rot); x = 0; y = 0; }
  if (o.tr) { try { ctx.letterSpacing = (o.tr * size) + 'px'; } catch (e) { } }
  if (o.o) { ctx.lineJoin = 'round'; ctx.lineWidth = o.ow || size * .12; ctx.strokeStyle = o.o; ctx.strokeText(str, x, y); }
  ctx.fillStyle = o.c || C.white; ctx.fillText(str, x, y);
  ctx.restore();
}

/* ---------- sprites ---------- */
const SPR = {}, FACE = {};   // FACE[name] = {ex,ey,fw}: 目の中心と顔幅（基準枠に対する比率）
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function loadImg(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('img ' + src)); im.src = src; }); }
let ART_META = {};
/* スプライト = 実ビットマップ c ＋「基準枠」(w,h)。レイアウト（アンカー・高さ・顔の位置）は基準枠に対する比率で指定し、
   bx,by は基準枠の原点から見たビットマップの左上。絵が枠からはみ出していてもレイアウトは変わらない。 */
async function loadSprite(name, maxH) {
  const im = await loadImg(`../assets/art/${name}.png`);
  const m = ART_META[name] || {}, ref = m.ref || [0, 0, im.width, im.height];
  let w = im.width, h = im.height, src = im; const k = Math.min(1, maxH / h);
  // step-down for quality
  while (h * .5 > maxH) { const c = mk(w / 2, h / 2); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); src = c; w = c.width; h = c.height; }
  const c = mk(im.width * k, im.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
  SPR[name] = { c, w: ref[2] * k, h: ref[3] * k, bx: -ref[0] * k, by: -ref[1] * k, face: m.face, meta: m, sil: new Map(), ol: new Map() };
}
function silhouette(name, color) {
  const s = SPR[name]; let c = s.sil.get(color);
  if (!c) { c = mk(s.c.width, s.c.height); const x = c.getContext('2d'); x.drawImage(s.c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); s.sil.set(color, c); }
  return c;
}
function outlineOf(name, r, color) {
  const s = SPR[name], key = r + color; let c = s.ol.get(key);
  if (!c) {
    c = mk(s.c.width + r * 2 + 4, s.c.height + r * 2 + 4); const x = c.getContext('2d'); const n = 28;
    for (let i = 0; i < n; i++) { const a = i / n * TAU; x.drawImage(s.c, r + 2 + Math.cos(a) * r, r + 2 + Math.sin(a) * r); }
    x.drawImage(s.c, r + 2, r + 2);
    // harden alpha
    x.globalCompositeOperation = 'source-over'; for (let i = 0; i < 2; i++) x.drawImage(c, 0, 0);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); s.ol.set(key, c);
  }
  return c;
}
/* o: {x,y,h,sc,ax,ay,rot,flip,a,ol:[r,color],sh:[dx,dy,color],sil:color,tint:[color,alpha,mode]} */
function spr(ctx, name, o) {
  const s = SPR[name]; const k = (o.h ? o.h / s.h : 1) * (o.sc || 1);
  ctx.save(); ctx.translate(o.x, o.y); if (o.rot) ctx.rotate(o.rot); ctx.scale(k * (o.flip ? -1 : 1) * (o.sxk || 1), k * (o.syk || 1));
  ctx.globalAlpha *= (o.a ?? 1); ctx.imageSmoothingQuality = 'high';
  const ax = (o.ax ?? .5) * s.w - s.bx, ay = (o.ay ?? 1) * s.h - s.by;
  if (o.sh) { const f = (o.flip ? -1 : 1); ctx.drawImage(o.ol ? outlineOf(name, o.ol[0], o.sh[2]) : silhouette(name, o.sh[2]), -ax + o.sh[0] / k * f - (o.ol ? o.ol[0] + 2 : 0), -ay + o.sh[1] / k - (o.ol ? o.ol[0] + 2 : 0)); }
  if (o.ol) { const r = o.ol[0]; ctx.drawImage(outlineOf(name, r, o.ol[1]), -ax - r - 2, -ay - r - 2); }
  if (o.sil) ctx.drawImage(silhouette(name, o.sil), -ax, -ay);
  else {
    ctx.drawImage(s.c, -ax, -ay);
    if (o.tint) { ctx.globalAlpha *= o.tint[1]; ctx.globalCompositeOperation = o.tint[2] || 'source-over'; ctx.drawImage(silhouette(name, o.tint[0]), -ax, -ay); }
  }
  ctx.restore();
}

/* ---------- textures ---------- */
const TEX = {};
function buildTextures() {
  // film grain tiles
  TEX.grain = [];
  for (let n = 0; n < 6; n++) {
    const c = mk(480, 270), x = c.getContext('2d'), d = x.createImageData(480, 270);
    for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (hash(i + n * 999983) - .5) * 150; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); TEX.grain.push(c);
  }
  // paper fibre
  { const c = mk(960, 540), x = c.getContext('2d'), d = x.createImageData(960, 540);
    for (let i = 0; i < d.data.length; i += 4) { const p = i / 4, xx = p % 960, yy = (p / 960) | 0; const v = 249 + (hash(p) - .5) * 20 + noise(xx * .02 + yy * .013, 5) * 5 + noise(yy * .05, 8) * 3; d.data[i] = v; d.data[i + 1] = v - 3; d.data[i + 2] = v - 12; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); TEX.paper = c; }
  // halftone gradient (left dense -> right none), 1024x1024, 45deg grid
  TEX.half = halftoneTex(1024, 1024, 18);
  TEX.halfFine = halftoneTex(1024, 1024, 11);
  // scanlines
  { const c = mk(4, 4), x = c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, 2, 4, 2); TEX.scan = c; }
  // soft glow sprite
  { const c = mk(256, 256), x = c.getContext('2d'); const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(.6, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); TEX.glow = c; }
}
function halftoneTex(w, h, pitch) {
  const c = mk(w, h), x = c.getContext('2d'); x.fillStyle = '#fff';
  const n = Math.ceil(Math.max(w, h) * 1.5 / pitch);
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const px = (i + j) * pitch * .7071 + w / 2, py = (i - j) * pitch * .7071 + h / 2;
    if (px < -pitch || py < -pitch || px > w + pitch || py > h + pitch) continue;
    const r = pitch * .72 * Math.pow(1 - sat(px / w), 1.1); if (r < .4) continue;
    x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
  }
  return c;
}
const _tint = new Map();
function tinted(tex, color) { const k = tex + color; let c = _tint.get(k); if (!c) { const s = TEX[tex]; c = mk(s.width, s.height); const x = c.getContext('2d'); x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); _tint.set(k, c); } return c; }
/* halftone band: dir 0=dense at left,1=dense right,2=dense top,3=dense bottom */
function halftone(ctx, color, dir, size, alpha = 1, fine = false) {
  const tex = tinted(fine ? 'halfFine' : 'half', color); ctx.save(); ctx.globalAlpha *= alpha;
  if (dir === 0) ctx.drawImage(tex, 0, 0, size, H);
  else if (dir === 1) { ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(tex, 0, 0, size, H); }
  else if (dir === 2) { ctx.translate(W, 0); ctx.rotate(Math.PI / 2); ctx.drawImage(tex, 0, 0, size, W); }
  else { ctx.translate(0, H); ctx.rotate(-Math.PI / 2); ctx.drawImage(tex, 0, 0, size, W); }
  ctx.restore();
}
function glow(ctx, x, y, r, color, alpha = 1, mode = 'lighter') {
  ctx.save(); ctx.globalCompositeOperation = mode; ctx.globalAlpha *= alpha; ctx.drawImage(tinted('glow', color), x - r, y - r, r * 2, r * 2); ctx.restore();
}

/* ---------- backgrounds ---------- */
function fill(ctx, color) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); }
function grad(ctx, c0, c1, vertical = true) { const g = vertical ? ctx.createLinearGradient(0, 0, 0, H) : ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function radial(ctx, x, y, r, c0, c1) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function paperBg(ctx, tint = C.paper) {
  ctx.drawImage(TEX.paper, 0, 0, W, H);
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = tint; ctx.fillRect(0, 0, W, H); ctx.restore();
}
function dotGrid(ctx, color, pitch = 48, r = 2, ox = 0, oy = 0, alpha = 1) {
  ctx.save(); ctx.fillStyle = color; ctx.globalAlpha *= alpha;
  for (let y = ((oy % pitch) + pitch) % pitch - pitch; y < H + pitch; y += pitch) for (let x = ((ox % pitch) + pitch) % pitch - pitch; x < W + pitch; x += pitch) ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
function sunburst(ctx, cx, cy, n, rot, c0, c1, R = 2400) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
  if (c0) { ctx.fillStyle = c0; ctx.fillRect(-R, -R, R * 2, R * 2); }
  ctx.fillStyle = c1; const da = TAU / n;
  for (let i = 0; i < n; i += 2) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, i * da, (i + 1) * da); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
function speedLines(ctx, cx, cy, n, seed, color, inner = 420, jitter = 160, wmax = 26) {
  ctx.save(); ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = (i + rnd(seed, i) * .8) / n * TAU, w = rr(seed, i + 500, .2, 1) * wmax / 1000, r0 = inner + rnd(seed, i + 900) * jitter, R = 1500;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * .7);
    ctx.lineTo(cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R); ctx.lineTo(cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function stripes(ctx, color, pitch, off, angle = -Math.PI / 4, wk = .5) {
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(angle); ctx.fillStyle = color; const R = 1300;
  for (let x = -R - pitch + (((off % pitch) + pitch) % pitch); x < R; x += pitch) ctx.fillRect(x, -R, pitch * wk, R * 2);
  ctx.restore();
}
/* perspective checker floor */
function checker(ctx, o) { // {hy, f, camH, scroll, c0, c1, cols, rows, tile, cx, fade}
  const hy = o.hy ?? 520, f = o.f ?? 900, camH = o.camH ?? 300, tile = o.tile ?? 220, cx = o.cx ?? W / 2, rows = o.rows ?? 14, cols = o.cols ?? 12, sc = o.scroll || 0, sx = o.sx || 0;
  const zoff = ((sc % (tile * 2)) + tile * 2) % (tile * 2); const k0 = Math.floor(sc / tile);
  const P = (x, z) => [cx + x * f / z, hy + camH * f / z];
  ctx.save();
  for (let r = rows; r >= 0; r--) {
    const z0 = Math.max(60, (r) * tile - (sc % tile + tile) % tile + 120), z1 = z0 + tile; if (z0 <= 60 && r > 0) continue;
    for (let c = -cols; c < cols; c++) {
      const par = ((r + k0 + c + Math.floor(sx)) % 2 + 2) % 2; const x0 = c * tile + (frac(sx) * -tile), x1 = x0 + tile;
      const a = P(x0, z0), b = P(x1, z0), d = P(x0, z1), e = P(x1, z1);
      if (Math.max(a[0], b[0], d[0], e[0]) < -50 || Math.min(a[0], b[0], d[0], e[0]) > W + 50) continue;
      ctx.fillStyle = par ? o.c0 : o.c1; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(e[0], e[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill();
    }
  }
  if (o.fade) { const g = ctx.createLinearGradient(0, hy, 0, hy + 320); g.addColorStop(0, o.fade); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, hy - 2, W, 324); }
  ctx.restore();
}

/* ---------- particles (stateless) ---------- */
/* embers rising: o {n,seed,color,x0,x1,y0,rise,size,alpha,life} */
function embers(ctx, t, o) {
  ctx.save(); ctx.globalCompositeOperation = o.mode || 'lighter';
  const n = o.n || 60, life = o.life || 3.2;
  for (let i = 0; i < n; i++) {
    const ph = rnd(o.seed, i) * life, age = frac((t + ph) / life) * life, k = age / life, gen = Math.floor((t + ph) / life);
    const s = o.seed + gen * 13 + i;
    const x = lerp(o.x0 ?? 0, o.x1 ?? W, rnd(s, 1)) + Math.sin(age * rr(s, 2, 1, 3) + rnd(s, 3) * 9) * rr(s, 4, 10, 60);
    const y = (o.y0 ?? H + 20) - (o.rise || 700) * rr(s, 5, .4, 1) * k * (1 + k * .3);
    const sz = (o.size || 5) * rr(s, 6, .4, 1.4) * (1 - k * .6);
    const a = (o.alpha ?? 1) * Math.sin(Math.PI * Math.min(1, k * 1.15)) * (0.6 + 0.4 * Math.sin(age * 23 + i));
    if (a <= 0.01) continue;
    ctx.globalAlpha = a; ctx.fillStyle = Array.isArray(o.color) ? o.color[i % o.color.length] : (o.color || C.accL);
    if (o.sq) { ctx.save(); ctx.translate(x, y); ctx.rotate(age * rr(s, 7, -3, 3)); ctx.fillRect(-sz, -sz, sz * 2, sz * 2); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(x, y, sz, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}
/* burst from a point at time t0 */
function burst(ctx, t, o) { // {t0,x,y,n,seed,speed,life,color,size,grav,streak}
  const age = t - o.t0, life = o.life || .8; if (age < 0 || age > life * 1.3) return;
  ctx.save(); ctx.globalCompositeOperation = o.mode || 'lighter'; ctx.lineCap = 'round';
  for (let i = 0; i < (o.n || 40); i++) {
    const s = o.seed + i, a = rnd(s, 1) * TAU, sp = (o.speed || 900) * rr(s, 2, .25, 1), lf = life * rr(s, 3, .5, 1.3), k = age / lf; if (k > 1) continue;
    const d = sp * (1 - Math.pow(1 - k, 2.4)) * lf * .9, d0 = sp * (1 - Math.pow(1 - Math.max(0, k - .08), 2.4)) * lf * .9;
    const gx = (o.grav || 0) * age * age * .5;
    const x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d * (o.ky || 1) + gx, x0 = o.x + Math.cos(a) * d0, y0 = o.y + Math.sin(a) * d0 * (o.ky || 1) + gx * .8;
    ctx.globalAlpha = (1 - k) * (o.alpha ?? 1); const col = Array.isArray(o.color) ? o.color[i % o.color.length] : (o.color || C.accL);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = (o.size || 4) * rr(s, 4, .4, 1.2) * (1 - k * .5);
    if (o.streak === false) { ctx.beginPath(); ctx.arc(x, y, ctx.lineWidth, 0, TAU); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke(); }
  }
  ctx.restore();
}
/* 線香花火の火花：分岐する松葉 */
function sparkler(ctx, t, o) { // {x,y,power(0..1+),seed,scale,color}
  const pw = o.power ?? 1; if (pw <= 0) return; const sc = o.scale || 1;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const rate = 26 * Math.min(2.2, pw), life = .34, back = Math.ceil(rate * life * 1.6) + 2, n0 = Math.floor(t * rate);
  for (let j = 0; j < back; j++) {
    const i = n0 - j, tb = (i + rnd(o.seed, i) * .9) / rate, age = t - tb; if (age < 0 || age > life * 1.5) continue;
    const s = o.seed + i * 3, a = rnd(s, 1) * TAU, len = rr(s, 2, 70, 190) * sc * (0.55 + pw * .45), k = age / life;
    const hx = Math.cos(a), hy = Math.sin(a) * .92 + .06;
    if (k < 1) {
      const d1 = len * E.outC(k), d0 = len * E.outC(Math.max(0, k - .32));
      ctx.globalAlpha = (1 - k * .7); ctx.strokeStyle = k < .35 ? '#fff6d8' : (o.color || C.accL); ctx.lineWidth = lerp(2.6, 1.1, k) * sc;
      ctx.beginPath(); ctx.moveTo(o.x + hx * d0, o.y + hy * d0); ctx.lineTo(o.x + hx * d1, o.y + hy * d1); ctx.stroke();
    }
    // 松葉（分岐）
    const k2 = (age - life * .55) / (life * .7);
    if (k2 > 0 && k2 < 1 && rnd(s, 9) < .25 + pw * .5) {
      const bx = o.x + hx * len * .93, by = o.y + hy * len * .93, nb = 3 + Math.floor(rnd(s, 10) * 4);
      for (let b = 0; b < nb; b++) {
        const a2 = a + rr(s, 20 + b, -1.25, 1.25), l2 = rr(s, 40 + b, 26, 78) * sc * (0.6 + pw * .4), e1 = l2 * E.outC(k2), e0 = l2 * E.outC(Math.max(0, k2 - .4));
        ctx.globalAlpha = (1 - k2) * .95; ctx.strokeStyle = b % 2 ? '#ffb347' : '#ffe9a8'; ctx.lineWidth = 1.4 * sc;
        ctx.beginPath(); ctx.moveTo(bx + Math.cos(a2) * e0, by + Math.sin(a2) * e0); ctx.lineTo(bx + Math.cos(a2) * e1, by + Math.sin(a2) * e1); ctx.stroke();
      }
    }
  }
  ctx.restore();
}
/* スタイライズした炎：細長い炎の舌を重ねた層 */
function flames(ctx, t, o) { // {y,h,colors[],seed,speed,n,pad,alpha}
  const cols = o.colors || [C.base2, C.key, C.acc, C.accL]; const base = o.y ?? H, n = o.n || 19;
  ctx.save(); ctx.globalAlpha *= o.alpha ?? 1;
  cols.forEach((col, li) => {
    const hh = (o.h || 400) * (1 - li * .17), sp = (o.speed || 1) * (1 + li * .22), body = hh * .26, y0 = base - body;
    ctx.fillStyle = col; ctx.beginPath(); ctx.rect(-40, y0 - 2, W + 80, body + 60 + (o.pad || 0));
    for (let i = -1; i <= n; i++) {
      const s = o.seed + li * 100 + i;
      const x = (i + .5 + (rnd(s, 1) - .5) * .8) / n * W + Math.sin(t * sp * 1.1 + i * 1.7) * 14;
      const ph = frac(t * sp * rr(s, 3, .5, .95) + rnd(s, 5));           // 伸びて → ちぎれる
      const hv = (hh - body) * (.3 + .7 * Math.sin(Math.PI * Math.pow(ph, .7))) * rr(s, 7, .62, 1.12) * (.9 + .1 * Math.sin(t * sp * 11 + i * 2.3));
      const w = Math.max(W / n * 1.35, hv * rr(s, 2, .36, .5));
      const sway = Math.sin(t * sp * 2.9 + rnd(s, 6) * TAU) * w * .42 + w * .16 * (rnd(s, 8) < .5 ? -1 : 1);
      ctx.moveTo(x - w / 2, y0 + 2);
      ctx.bezierCurveTo(x - w * .6, y0 - hv * .34, x - w * .2 + sway * .2, y0 - hv * .62, x + sway, y0 - hv);
      ctx.bezierCurveTo(x + sway * .7 + w * .08, y0 - hv * .7, x + w * .66, y0 - hv * .4, x + w / 2, y0 + 2);
      ctx.closePath();
      // ちぎれた火の粉
      if (ph > .55 && rnd(s, 9) < .6) {
        const k = (ph - .55) / .45, fx = x + sway * 1.4, fy = y0 - hv - k * hh * .34 - 14, r = w * .14 * (1 - k);
        ctx.moveTo(fx, fy - r * 2.1); ctx.quadraticCurveTo(fx + r * 1.25, fy, fx, fy + r); ctx.quadraticCurveTo(fx - r * 1.25, fy, fx, fy - r * 2.1); ctx.closePath();
      }
    }
    ctx.fill();
  });
  ctx.restore();
}

/* ---------- zipper ----------
   水平ジッパー。x<sx 側が開いている。gap(x) を返す関数で上下の歯列を描く */
function zipGap(x, sx, G, D) { if (x >= sx) return 0; return G * E.outQ(sat((sx - x) / D)); }
function zipper(ctx, o) { // {x0,x1,y,sx,G,D,pitch,tooth,tape,cTooth,cTape,cDark,slider,t}
  const pitch = o.pitch || 26, th = o.tooth || 15, tape = o.tape || 34, y = o.y;
  const gap = x => zipGap(x, o.sx, o.G, o.D);
  ctx.save();
  // tape (fabric)
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    for (let x = o.x0; x <= o.x1; x += 12) { const yy = y + sgn * gap(x) / 2; if (x === o.x0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
    for (let x = o.x1; x >= o.x0; x -= 12) { ctx.lineTo(x, y + sgn * (gap(x) / 2 + tape)); }
    ctx.closePath(); ctx.fillStyle = o.cTape || '#1d1329'; ctx.fill();
    // stitch line
    ctx.setLineDash([10, 8]); ctx.strokeStyle = o.cStitch || 'rgba(212,175,55,.55)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = o.x0; x <= o.x1; x += 12) { const yy = y + sgn * (gap(x) / 2 + tape * .62); if (x === o.x0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
    ctx.stroke(); ctx.setLineDash([]);
  }
  // teeth
  const n0 = Math.floor(o.x0 / pitch), n1 = Math.ceil(o.x1 / pitch);
  for (let n = n0; n <= n1; n++) {
    for (const sgn of [-1, 1]) {
      const x = n * pitch + (sgn > 0 ? pitch / 2 : 0); if (x < o.x0 || x > o.x1) continue;
      const g = gap(x), g2 = gap(x + 6), ang = Math.atan2(sgn * (g2 - g) / 2, 6);
      const yy = y + sgn * g / 2;
      ctx.save(); ctx.translate(x, yy); ctx.rotate(ang);
      const hh = th * 1.15, ww = pitch * .62, oy = sgn > 0 ? -hh * .42 : -hh * .58; // closed teeth interlock around the centre line
      ctx.fillStyle = o.cDark || '#7a5d12'; rrect(ctx, -ww / 2, oy + 2, ww, hh, 4); ctx.fill();
      ctx.fillStyle = o.cTooth || C.acc; rrect(ctx, -ww / 2, oy, ww, hh - 3, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(-ww / 2 + 3, oy + 2, ww - 6, 2.5);
      ctx.restore();
    }
  }
  // slider
  if (o.slider !== false && o.sx > o.x0 - 60 && o.sx < o.x1 + 80) {
    const sw = 78, shh = 64, sxx = o.sx + 8; ctx.save(); ctx.translate(sxx, y);
    ctx.fillStyle = '#5d460c'; rrect(ctx, -sw * .45, -shh / 2 + 4, sw, shh, 12); ctx.fill();
    const g = ctx.createLinearGradient(0, -shh / 2, 0, shh / 2); g.addColorStop(0, '#fbe58f'); g.addColorStop(.5, C.acc); g.addColorStop(1, '#9a7a1c'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-sw * .45, -shh / 2); ctx.lineTo(sw * .35, -shh * .34); ctx.quadraticCurveTo(sw * .55, 0, sw * .35, shh * .34); ctx.lineTo(-sw * .45, shh / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-sw * .36, -shh / 2 + 6, sw * .6, 4);
    // pull tab
    const sway = Math.sin((o.t || 0) * 7) * .22 + .5; ctx.rotate(sway); ctx.fillStyle = '#5d460c'; rrect(ctx, -11, 2, 26, 92, 9); ctx.fill(); ctx.fillStyle = C.acc; rrect(ctx, -13, 0, 26, 88, 9); ctx.fill();
    ctx.fillStyle = '#3a2b08'; rrect(ctx, -6, 52, 12, 26, 5); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(-9, 6, 4, 40);
    ctx.restore();
  }
  ctx.restore();
}
function zipClip(ctx, o) { // interior opening path
  const gap = x => zipGap(x, o.sx, o.G, o.D); ctx.beginPath();
  for (let x = o.x0; x <= o.sx; x += 10) { const yy = o.y - gap(x) / 2; if (x === o.x0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
  ctx.lineTo(o.sx, o.y);
  for (let x = o.sx; x >= o.x0; x -= 10) ctx.lineTo(x, o.y + gap(x) / 2);
  ctx.closePath();
}
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); }

/* ---------- small motifs ---------- */
function stitch(ctx, x, y, s, color, lw = 4, rot = 0) { // ×印の縫い目
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(s, s); ctx.moveTo(s, -s); ctx.lineTo(-s, s); ctx.stroke(); ctx.restore();
}
function stitchRow(ctx, x0, y0, x1, y1, n, s, color, k = 1, lw = 4) { // 縫い目の列：k=描画進捗
  const m = Math.floor(n * sat(k) + 1e-6);
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw * .7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(lerp(x0, x1, sat(k)), lerp(y0, y1, sat(k))); ctx.stroke(); ctx.restore();
  const a = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 0; i < m; i++) { const u = (i + .5) / n; stitch(ctx, lerp(x0, x1, u), lerp(y0, y1, u), s, color, lw, a); }
}
function star4(ctx, x, y, r, color, rot = 0, thin = .16) { // キラッ
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, rad = i % 2 ? r * thin : r; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
  ctx.closePath(); ctx.fill(); ctx.restore();
}
function ring(ctx, x, y, r, color, lw) { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.stroke(); ctx.restore(); }
function impact(ctx, t, t0, x, y, color = C.white, R = 500, dur = .35) { const k = prog(t, t0, t0 + dur); if (k <= 0 || k >= 1) return; ring(ctx, x, y, R * E.outE(k), color, 22 * (1 - k)); }
function scribble(ctx, x0, y0, x1, y1, amp, n, color, lw, k = 1, seed = 1) { // 手書きの打ち消し線
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
  const m = Math.max(1, Math.floor(n * sat(k)));
  for (let i = 0; i <= m; i++) { const u = i / n, x = lerp(x0, x1, u) + (rnd(seed, i) - .5) * amp * .4, y = lerp(y0, y1, u) + (i % 2 ? amp : -amp) * (0.6 + rnd(seed, i + 40) * .6); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
  ctx.stroke(); ctx.restore();
}
function marker(ctx, x, y, w, h, color, k = 1, skew = -.12) { // 蛍光ペン
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = color; ctx.transform(1, 0, skew, 1, 0, 0);
  ctx.fillRect(x - skew * y, y, w * sat(k), h); ctx.restore();
}
function torn(ctx, pts, seed, amp = 14, step = 22) { // ちぎれた縁のパス（pts: polygon; 辺ごとにギザギザ）
  ctx.beginPath(); let first = true;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / step)), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
    for (let k = 0; k < n; k++) { const u = k / n, j = a[2] === 0 ? 0 : (rnd(seed + i * 77, k) - .5) * 2 * amp; const x = lerp(a[0], b[0], u) + nx * j, y = lerp(a[1], b[1], u) + ny * j; if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y); }
  }
  ctx.closePath();
}
function tape(ctx, x, y, w, h, rot, color = rgba(C.key, .55)) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = color; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-w / 2, -h / 2, w, h * .3); ctx.restore(); }
function pawn(ctx, x, y, s, color, horns = false) { // チェスの駒（ポーン）
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(-58, 0); ctx.lineTo(58, 0); ctx.lineTo(52, -22); ctx.lineTo(34, -30); ctx.quadraticCurveTo(22, -90, 20, -118); ctx.lineTo(34, -126); ctx.lineTo(34, -138); ctx.lineTo(18, -142);
  ctx.arc(0, -172, 36, Math.PI * .32, Math.PI * .68 + Math.PI * 2 - Math.PI, true); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -172, 36, 0, TAU); ctx.fill(); ctx.fillRect(-34, -142, 68, 16);
  ctx.beginPath(); ctx.moveTo(-20, -118); ctx.quadraticCurveTo(-22, -90, -34, -30); ctx.lineTo(34, -30); ctx.quadraticCurveTo(22, -90, 20, -118); ctx.closePath(); ctx.fill();
  if (horns) { for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sg * 18, -200); ctx.quadraticCurveTo(sg * 58, -214, sg * 46, -262); ctx.quadraticCurveTo(sg * 30, -228, sg * 4, -206); ctx.closePath(); ctx.fill(); } }
  ctx.restore();
}
function mask(ctx, x, y, s, color, eye = C.black, crack = 0, seed = 3) { // 偽善の仮面
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-150, -150); ctx.quadraticCurveTo(0, -200, 150, -150); ctx.quadraticCurveTo(178, 10, 96, 150); ctx.quadraticCurveTo(0, 230, -96, 150); ctx.quadraticCurveTo(-178, 10, -150, -150); ctx.closePath(); ctx.fill();
  ctx.fillStyle = eye;
  for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sg * 30, -46); ctx.quadraticCurveTo(sg * 72, -86, sg * 112, -52); ctx.quadraticCurveTo(sg * 74, -22, sg * 30, -46); ctx.closePath(); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(-72, 60); ctx.quadraticCurveTo(0, 132, 72, 60); ctx.quadraticCurveTo(0, 96, -72, 60); ctx.closePath(); ctx.fill();
  if (crack > 0) {
    ctx.strokeStyle = eye; ctx.lineWidth = 7; ctx.lineJoin = 'miter'; ctx.beginPath(); let px = 20, py = -190; ctx.moveTo(px, py); const n = 9, m = Math.ceil(n * sat(crack));
    for (let i = 0; i < m; i++) { px += (rnd(seed, i) - .5) * 90; py += 46; ctx.lineTo(px, py); } ctx.stroke();
    if (crack > .5) { ctx.beginPath(); ctx.moveTo(40, -90); ctx.lineTo(110, -120 + rnd(seed, 30) * 20); ctx.moveTo(-10, 20); ctx.lineTo(-90, 10); ctx.stroke(); }
  }
  ctx.restore();
}
function arrowLine(ctx, x0, y0, x1, y1, color, lw, head = 26, k = 1) {
  const xe = lerp(x0, x1, sat(k)), ye = lerp(y0, y1, sat(k)), a = Math.atan2(y1 - y0, x1 - x0);
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(xe, ye); ctx.stroke();
  for (const [px, py, aa] of [[xe, ye, a], [x0, y0, a + Math.PI]]) { ctx.beginPath(); ctx.moveTo(px + Math.cos(aa) * head, py + Math.sin(aa) * head); ctx.lineTo(px + Math.cos(aa + 2.5) * head * .8, py + Math.sin(aa + 2.5) * head * .8); ctx.lineTo(px + Math.cos(aa - 2.5) * head * .8, py + Math.sin(aa - 2.5) * head * .8); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
function hudCorners(ctx, x, y, w, h, s, color, lw = 4) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath();
  ctx.moveTo(x, y + s); ctx.lineTo(x, y); ctx.lineTo(x + s, y); ctx.moveTo(x + w - s, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + s);
  ctx.moveTo(x + w, y + h - s); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - s, y + h); ctx.moveTo(x + s, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - s); ctx.stroke(); ctx.restore();
}
function ruler(ctx, x, y, len, off, color, horizontal = true, unit = 20) {
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2; ctx.font = fontStr('dot', 18); ctx.textAlign = 'center'; ctx.beginPath();
  const st = -(((off % (unit * 10)) + unit * 10) % (unit * 10));
  for (let d = st, i = 0; d < len; d += unit, i++) {
    if (d < 0) continue; const big = i % 10 === 0, mid = i % 5 === 0, L = big ? 34 : mid ? 22 : 12;
    if (horizontal) { ctx.moveTo(x + d, y); ctx.lineTo(x + d, y + L); } else { ctx.moveTo(x, y + d); ctx.lineTo(x + L, y + d); }
    if (big) { const v = Math.round((d + off) / unit / 10); if (horizontal) ctx.fillText(String(v), x + d, y + 54); else ctx.fillText(String(v), x + 52, y + d + 6); }
  }
  ctx.stroke(); ctx.restore();
}

/* ---------- post FX ---------- */
const FX = {};
function fxReset() { Object.assign(FX, { sx: 0, sy: 0, zoom: 1, rot: 0, rgb: 0, glitch: 0, gseed: 0, flash: 0, flashC: '#fff', bloom: .22, grain: .055, vig: .35, scan: 0, lb: 0, dark: 0, sat: 1 }); }
function shake(t, amp, freq = 30, seed = 1) { FX.sx += noise(t * freq, seed) * amp; FX.sy += noise(t * freq, seed + 77) * amp; }
