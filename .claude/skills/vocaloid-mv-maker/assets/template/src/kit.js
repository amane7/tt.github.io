'use strict';
/* ============================================================
   MV kit — look helpers: カメラ、キャラクターの置き方、背景、小道具
   shots.js のカット雛形と、custom.js の手書きシーンの両方から使う。
   ============================================================ */
const hv = (h, v) => VERT ? v : h;                       // 16:9 と 9:16 で値を切り替える
function cam(ctx, zoom = 1, rot = 0, cx = W / 2, cy = H / 2, dx = 0, dy = 0) { ctx.translate(cx + dx, cy + dy); ctx.rotate(rot); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy); }

/* ---------- キャラクター ---------- */
const roleOf = n => (SPR[n] && SPR[n].meta.role) || 'bust';
const sprNames = () => Object.keys(ART_META).filter(n => SPR[n]);          // 台帳（art.json）の順。読み込み順に左右されない
const sprByRole = r => sprNames().filter(n => roleOf(n) === r);
function faceOf(name) { return FACE[name] || (roleOf(name) === 'full' ? { ex: .5, ey: .16, fw: .3 } : { ex: .5, ey: .45, fw: .5 }); }
/* 顔を基準に置く。o: {fx,fy,fw} = 目の中心の画面座標と顔幅(px)。どんな構図の絵でも同じ見え方になる。
   下が切れている絵（バストアップ等）は、切れ目が画面内に出ないように fyMax まで下げ、足りなければ拡大する。
   他: rot,flip,a,ol,sh,sil,tint（spr と同じ）, cover:false で上の補正を切る, topMin: 頭上がこの y より上に出ないよう下げる（fyCap: 顔がこの y より下に行くなら縮める）。戻り値 = 実際に置いた {fx,fy,fw,k,top,bottom,left,right} */
function chrGeom(name, o) {
  const s = SPR[name], f = faceOf(name); let k = o.fw / (s.w * f.fw), fy = o.fy;
  if (s.meta.cutB && o.cover !== false) {
    const need = H + 24 - (1 - f.ey) * s.h * k;                       // 切れ目を隠すのに必要な目の高さ
    if (fy < need) { fy = Math.min(need, o.fyMax ?? H * hv(.62, .70)); if (fy < need - .5) k = (H + 24 - fy) / ((1 - f.ey) * s.h); }
  }
  if (o.topMin != null && fy - f.ey * s.h * k < o.topMin) {            // 頭のてっぺんを topMin より下に（上の歌詞と重ねない）
    // 下げすぎて顔が fyCap より下に行くなら縮める（ただし下の切れ目が出ない大きさまで）
    if (o.fyCap != null && o.topMin + f.ey * s.h * k > o.fyCap) k = Math.min(k, Math.max((o.fyCap - o.topMin) / (f.ey * s.h), s.meta.cutB && o.cover !== false ? (H + 24 - o.topMin) / s.h : 0));
    fy = o.topMin + f.ey * s.h * k;
  }
  const fx = o.fx, w = s.w * k, h = s.h * k, fl = o.flip ? -1 : 1;
  return { fx, fy, k, fw: s.w * f.fw * k, top: fy - f.ey * h, bottom: fy + (1 - f.ey) * h, left: fx - (fl > 0 ? f.ex : 1 - f.ex) * w, right: fx + (fl > 0 ? 1 - f.ex : f.ex) * w, h, w };
}
function chr(ctx, name, o) {
  const f = faceOf(name), g = chrGeom(name, o);
  spr(ctx, name, Object.assign({}, o, { x: g.fx, y: g.fy, ax: f.ex, ay: f.ey, sc: g.k * (o.sc || 1), h: null }));
  return g;
}
/* 全身を足元基準で置く。o: {x, y(足元), h} */
function chrFull(ctx, name, o) { spr(ctx, name, o); const s = SPR[name], f = faceOf(name), k = o.h / s.h; return { fx: o.x + (f.ex - .5) * s.w * k * (o.flip ? -1 : 1), fy: o.y - (1 - f.ey) * o.h, fw: s.w * f.fw * k, k, top: o.y - o.h, bottom: o.y }; }
function sticker(ctx, name, o) { return chr(ctx, name, Object.assign({ ol: [16, '#fffdf6'], sh: [16, 18, rgba(C.base, .28)] }, o)); }
/* 目元カットイン（斜めの帯の中に目元を大きく）。o: {x,y,w,h,skew,zoom(=顔幅px),bg,half,border,bw,rot,flip,tint,sil,dx,dy} */
function eyeBand(ctx, name, o) {
  const f = faceOf(name), s = SPR[name], sk = o.skew || 0;
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot || 0);
  ctx.beginPath(); ctx.moveTo(-o.w / 2 + sk, -o.h / 2); ctx.lineTo(o.w / 2 + sk, -o.h / 2); ctx.lineTo(o.w / 2 - sk, o.h / 2); ctx.lineTo(-o.w / 2 - sk, o.h / 2); ctx.closePath();
  if (o.bg) { ctx.fillStyle = o.bg; ctx.fill(); }
  ctx.save(); ctx.clip();
  if (o.half) { ctx.save(); ctx.translate(-W / 2, -H / 2); halftone(ctx, o.half, 1, 900, .5); ctx.restore(); }
  const k = o.zoom / (s.w * f.fw);
  spr(ctx, name, { x: o.dx || 0, y: o.dy || 0, ax: f.ex, ay: f.ey, sc: k, flip: o.flip, tint: o.tint, sil: o.sil });
  ctx.restore();
  if (o.border) { ctx.lineWidth = o.bw || 10; ctx.strokeStyle = o.border; ctx.stroke(); }
  ctx.restore();
}
/* 影の中で光る目（シルエットの上に重ねる）。g = chr() の戻り値 */
function glowEyes(ctx, g, color, pulse = 0) {
  const d = g.fw * .2;
  for (const sg of [-1, 1]) { glow(ctx, g.fx + sg * d, g.fy, g.fw * (.2 + pulse * .04), color, .95); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(g.fx + sg * d, g.fy, g.fw * .068, g.fw * .04, -.15 * sg, 0, TAU); ctx.fill(); }
}
/* 夜のスプライト：暗く沈めて、光源 L={x,y,r,a} の側だけ暖色で照らす。draw(ctx2, extra) はキャラクターを1体描く関数 */
function nightLit(ctx, draw, dark, L) {
  draw(ctx, {});
  if (dark > 0) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; draw(ctx, { sil: mix(C.base, '#3a3a8a', .35), a: dark, ol: null, sh: null, tint: null }); ctx.restore(); }
  if (L && L.a > 0.005) {
    tctx.save(); tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.globalAlpha = 1; tctx.globalCompositeOperation = 'source-over'; tctx.clearRect(0, 0, W, H);
    draw(tctx, { sil: '#ffffff', a: 1, ol: null, sh: null, tint: null });
    tctx.globalCompositeOperation = 'source-in';
    const g = tctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r); g.addColorStop(0, 'rgba(255,220,150,1)'); g.addColorStop(.45, 'rgba(255,150,80,.5)'); g.addColorStop(1, 'rgba(255,110,60,0)');
    tctx.fillStyle = g; tctx.fillRect(0, 0, W, H); tctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= sat(L.a); ctx.drawImage(TMP, 0, 0); ctx.restore();
  }
}

/* ---------- タイトル ----------
   ロゴ画像（スプライト名 logo）があればそれを、無ければ SONG.title を文字で組む。
   o: {x,y(中心),w(幅),t0,dt,ol,sh,alpha}  左から短冊に分けて順に叩き込む。戻り値 {w,h} */
function titleMark(ctx, t, o) {
  const S = window.SONG || {}, t0 = o.t0 ?? -9, dt = o.dt ?? .06, N = 8;
  ctx.save(); ctx.globalAlpha *= o.alpha ?? 1; let out;
  if (SPR.logo) {
    const s = SPR.logo, k = o.w / s.w, w = s.w * k, h = s.h * k;
    const whole = () => spr(ctx, 'logo', { x: o.x, y: o.y, ax: .5, ay: .5, sc: k, ol: o.ol, sh: o.sh });
    if (t - (t0 + N * dt) > .22) whole();
    else for (let i = 0; i < N; i++) {
      const age = t - (t0 + i * dt); if (age < 0) continue;
      const xa = o.x - w / 2 + w * i / N - (i === 0 ? 200 : 0), xb = o.x - w / 2 + w * (i + 1) / N + (i === N - 1 ? 200 : 0), mx = o.x - w / 2 + w * (i + .5) / N, pop = lerp(1.9, 1, E.outE(prog(age, 0, .2)));
      ctx.save(); ctx.globalAlpha *= prog(age, 0, .05); ctx.translate(mx, o.y); ctx.scale(pop, pop); ctx.translate(-mx, -o.y);
      ctx.beginPath(); ctx.rect(xa, o.y - h, xb - xa, h * 2); ctx.clip(); whole(); ctx.restore();
    }
    out = { w, h };
  } else {
    const str = S.title || 'TITLE', f = S.titleFont || (/^[\x00-\x7f]+$/.test(str) ? 'anton' : 'dela'), size = Math.min(o.w / textW(f, 1, str, .02), o.maxS || 420);
    block(ctx, t, { x: o.x, y: o.y - size * .52, align: 'c', anim: 'slam', nolint: true, rows: [[[str, { f, s: size, c: o.c || C.white, o: o.oc || C.ink, ow: size * .13, sh: [size * .06, size * .06, o.shc || C.key], tr: .02, t: t0 + .07, dt }]]] });
    out = { w: textW(f, size, str, .02), h: size };
  }
  ctx.restore(); return out;
}

/* ---------- 背景 ---------- */
function darkBg(ctx, t, o = {}) {                       // 暗い基調
  grad(ctx, o.c0 || mix(C.base, '#000000', .32), o.c1 || C.deep);
  if (o.stripes !== false) { ctx.save(); ctx.globalAlpha = o.stripeA ?? .06; stripes(ctx, o.stripeC || C.keyL, 120, t * (o.stripeV ?? 60)); ctx.restore(); }
  if (o.half !== false) halftone(ctx, o.halfC || C.key, o.halfDir ?? 3, o.halfSize ?? hv(640, 900), (o.halfA ?? .55) * (0.75 + .25 * beatPulse(t)));
  if (o.half2) halftone(ctx, o.half2, 2, 420, .35);
}
function sketchBg(ctx, t, tint, header) {               // 紙の世界（スケッチブック）
  paperBg(ctx, tint || C.paper);
  dotGrid(ctx, rgba(C.base, .16), 54, 2);
  for (let i = 0; i < Math.ceil(H / 84); i++) { const y = 46 + i * 84; ctx.fillStyle = rgba(C.ink, .22); rrect(ctx, 4, y + 6, 74, 22, 11); ctx.fill(); ctx.fillStyle = mix(C.ink, '#444444', .3); rrect(ctx, -10, y, 80, 20, 10); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(4, y + 3, 54, 3); ctx.fillStyle = rgba(C.ink, .5); ctx.beginPath(); ctx.arc(92, y + 10, 9, 0, TAU); ctx.fill(); }
  if (header) { const y = hv(82, 236); label(ctx, header, 150, y, { f: 'bebas', s: hv(34, 30), c: rgba(C.ink, .75), tr: .08 }); ctx.fillStyle = rgba(C.ink, .6); ctx.fillRect(150, y + 14, W - 300, 3); }
}
function chorusBg(ctx, t, o = {}) {                     // サビ：集中線＋網点
  const kp = kick(t);
  fill(ctx, o.base || C.deep);
  sunburst(ctx, o.cx ?? W / 2, o.cy ?? H * .55, o.n || 32, t * (o.rv ?? .25), null, o.ray || rgba(C.base2, .55));
  if (o.half !== false) halftone(ctx, o.half || C.key, 3, hv(720, 1000), (o.halfA ?? .75) * (.7 + .3 * kp));
  if (o.half2 !== false) halftone(ctx, o.half2 || C.base2, 2, 520, .6);
}
function hudBg(ctx, t, o = {}) {                        // 計器・モニター風
  grad(ctx, o.c0 || mix(C.base, '#000000', .45), C.deep);
  ctx.save(); ctx.strokeStyle = rgba(C.base2, .32); ctx.lineWidth = 2; ctx.beginPath();
  const off = (t * 40) % 96; for (let x = -off; x < W; x += 96) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = 0; y < H; y += 96) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke(); ctx.restore();
  const m = hv(40, 36), top = hv(40, 190), bot = hv(H - 40, 1640);
  hudCorners(ctx, m, top, W - m * 2, bot - top, 60, rgba(C.keyL, .7), 5);
  ruler(ctx, m + 20, top + 4, W - m * 2 - 40, t * 260, rgba(C.acc, .75), true, 22);
  label(ctx, o.tag || 'REC.SYS', m + 30, bot - 22, { f: 'dot', s: 30, c: rgba(C.keyL, .9) });
  label(ctx, 'REC ' + (t).toFixed(2), W - m - 250, bot - 22, { f: 'dot', s: 30, c: rgba(C.accL, .9) });
  if (Math.floor(t * 2) % 2) { ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(W - m - 270, bot - 32, 9, 0, TAU); ctx.fill(); }
}

/* ---------- 小道具 ---------- */
function speechBox(ctx, x, y, w, h, rot, fillc, strokec, tail = 1) {   // 吹き出し（外野の声）
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = fillc; ctx.strokeStyle = strokec; ctx.lineWidth = 6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-w / 2 + 18, -h / 2); ctx.lineTo(w / 2 - 18, -h / 2); ctx.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + 18); ctx.lineTo(w / 2, h / 2 - 18); ctx.quadraticCurveTo(w / 2, h / 2, w / 2 - 18, h / 2);
  ctx.lineTo(tail * w * .18 + 34, h / 2); ctx.lineTo(tail * w * .22, h / 2 + 40); ctx.lineTo(tail * w * .18 - 20, h / 2);
  ctx.lineTo(-w / 2 + 18, h / 2); ctx.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - 18); ctx.lineTo(-w / 2, -h / 2 + 18); ctx.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + 18, -h / 2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}
function halfShift(ctx, ang, dist, cx = W / 2, cy = H / 2) {            // 画面を直線で切って片側をずらす（斬撃）
  if (Math.abs(dist) < .5) return;
  tctx.globalCompositeOperation = 'copy'; tctx.drawImage(SC, 0, 0); tctx.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, R = 3000;
  ctx.beginPath(); ctx.moveTo(cx - dx * R, cy - dy * R); ctx.lineTo(cx + dx * R, cy + dy * R); ctx.lineTo(cx + dx * R + nx * R, cy + dy * R + ny * R); ctx.lineTo(cx - dx * R + nx * R, cy - dy * R + ny * R); ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.drawImage(TMP, dx * dist, dy * dist); ctx.restore();
}
function slashLine(ctx, t, t0, cx, cy, ang, color = '#fff', len = 2800, lw = 26) {
  const k = prog(t, t0, t0 + .09); if (k <= 0) return; const a = 1 - prog(t, t0 + .12, t0 + .5);
  if (a <= 0) return; ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.globalAlpha = a; ctx.fillStyle = color;
  const x1 = lerp(-len / 2, len / 2, E.outC(k)); ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(x1, -lw / 2 * (1 - prog(t, t0 + .1, t0 + .5))); ctx.lineTo(x1 + 60, 0); ctx.lineTo(x1, lw / 2 * (1 - prog(t, t0 + .1, t0 + .5))); ctx.closePath(); ctx.fill(); ctx.restore();
}
function ticker(ctx, str, y, h, off, o = {}) {                          // 流れる文字の帯
  ctx.save(); ctx.fillStyle = o.bg || C.ink; ctx.translate(0, y); if (o.rot) { ctx.translate(W / 2, 0); ctx.rotate(o.rot); ctx.translate(-W / 2, 0); }
  ctx.fillRect(-200, -h / 2, W + 400, h);
  const fk = o.f || 'dela', size = h * .62; ctx.font = fontStr(fk, size); ctx.textBaseline = 'alphabetic'; ctx.fillStyle = o.c || C.accL;
  const w = Math.max(40, ctx.measureText(str).width); let x = -(((off % w) + w) % w) - 200;
  for (; x < W + 200; x += w) ctx.fillText(str, x, size * .36);
  ctx.restore();
}
function hazard(ctx, y, h, off) { ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, h); ctx.clip(); ctx.fillStyle = C.acc; ctx.fillRect(0, y, W, h); ctx.fillStyle = C.ink; for (let x = -200 + (off % 80); x < W + 200; x += 80) { ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + 40, y + h); ctx.lineTo(x + 40 + h, y); ctx.lineTo(x + h, y); ctx.closePath(); ctx.fill(); } ctx.restore(); }
function tagLabel(ctx, str, x, y, size, rot, bg, fg) {                  // 角丸の札
  if (size < 2) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.font = fontStr('zk', size); const w = ctx.measureText(str).width + size * .8, h = size * 1.5;
  ctx.fillStyle = rgba(C.ink, .4); rrect(ctx, -w / 2 + size * .09, -h / 2 + size * .11, w, h, h * .2); ctx.fill();
  ctx.fillStyle = bg; rrect(ctx, -w / 2, -h / 2, w, h, h * .2); ctx.fill(); ctx.strokeStyle = fg; ctx.lineWidth = Math.max(2, size * .07); ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(str, 0, size * .36); ctx.restore();
}
function maru(ctx, x, y, rx, ry, color, lw, k, rot = -.12) {             // 手書きのマル
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath();
  const n = 40, m = Math.ceil(n * sat(k) * 1.08);
  for (let i = 0; i <= m; i++) { const a = -Math.PI * .62 + i / n * TAU, w = 1 + i / n * .06; const px = Math.cos(a) * rx * w, py = Math.sin(a) * ry * w; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
  ctx.stroke(); ctx.restore();
}
function splat(ctx, x, y, r, seed, color, k = 1) {                       // インクはね
  if (k <= 0) return; const s = E.outE(sat(k * 2.5)); ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = color; ctx.beginPath();
  const n = 13;
  for (let i = 0; i <= n; i++) {
    const a = i / n * TAU, rad = r * (.74 + rnd(seed, i % n) * .5), px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else { const a0 = (i - .5) / n * TAU, rc = r * (.5 + rnd(seed, 50 + i) * .22); ctx.quadraticCurveTo(Math.cos(a0) * rc, Math.sin(a0) * rc, px, py); }
  }
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 10; i++) { const a = rnd(seed, 100 + i) * TAU, d = r * (1.2 + rnd(seed, 120 + i) * 1.0), r2 = r * (.05 + rnd(seed, 140 + i) * .13); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r2, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function spotCone(ctx, x, yF, wTop, wBot, color, a) {                    // スポットライト
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= a;
  const g = ctx.createLinearGradient(0, 0, 0, yF); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - wTop / 2, -10); ctx.lineTo(x + wTop / 2, -10); ctx.lineTo(x + wBot / 2, yF); ctx.lineTo(x - wBot / 2, yF); ctx.closePath(); ctx.fill();
  ctx.fillStyle = color; ctx.globalAlpha *= .45; ctx.beginPath(); ctx.ellipse(x, yF, wBot / 2, wBot * .09, 0, 0, TAU); ctx.fill(); ctx.restore();
}
function doodleSmile(ctx, x, y, r, color, k) {                           // 落書きのニコちゃん
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * sat(k * 1.6)); ctx.stroke();
  if (k > .55) { ctx.beginPath(); ctx.arc(x - r * .34, y - r * .2, 3, 0, TAU); ctx.arc(x + r * .34, y - r * .2, 3, 0, TAU); ctx.fillStyle = color; ctx.fill(); }
  if (k > .7) { ctx.beginPath(); ctx.arc(x, y + r * .05, r * .5, .15 * Math.PI, (.15 + .7 * sat((k - .7) / .3)) * Math.PI); ctx.stroke(); }
  ctx.restore();
}
