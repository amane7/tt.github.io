'use strict';
/* ============ helpers for bridge / finale ============ */
/* 夜のスプライト：暗く沈めて、光源(L)の側だけ暖色で照らす */
function nightSpr(ctx, name, o, dark, L) {
  spr(ctx, name, o);
  const base = Object.assign({}, o, { ol: null, sh: null, tint: null });
  if (dark > 0) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; spr(ctx, name, Object.assign({}, base, { sil: '#2b1d4a', a: dark })); ctx.restore(); }
  if (L && L.a > 0.005) {
    tctx.save(); tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.globalAlpha = 1; tctx.globalCompositeOperation = 'source-over'; tctx.clearRect(0, 0, W, H);
    spr(tctx, name, Object.assign({}, base, { sil: '#ffffff', a: 1 }));
    tctx.globalCompositeOperation = 'source-in';
    const g = tctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r); g.addColorStop(0, 'rgba(255,220,150,1)'); g.addColorStop(.45, 'rgba(255,150,80,.5)'); g.addColorStop(1, 'rgba(255,110,60,0)');
    tctx.fillStyle = g; tctx.fillRect(0, 0, W, H); tctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= sat(L.a); ctx.drawImage(TMP, 0, 0); ctx.restore();
  }
}
/* 線香花火：こより＋火球＋火花 */
function senko(ctx, t, o) { // {x,y,top,dx,bead,power,seed,scale,ember}
  const x = o.x, y = o.y, br = o.bead ?? 16, x0 = x + (o.dx || 0), y0 = o.top ?? -20, ye = o.yEnd ?? y;
  ctx.save(); ctx.lineCap = 'round';
  const g = ctx.createLinearGradient(0, y0, 0, ye); g.addColorStop(0, '#b43c82'); g.addColorStop(.55, '#e7b85c'); g.addColorStop(.93, '#8a5a2a'); g.addColorStop(1, '#2a1a14');
  ctx.strokeStyle = g; ctx.lineWidth = o.lw || 7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(lerp(x0, x, .35), lerp(y0, ye, .6), x, ye - 6); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.setLineDash([10, 14]); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(lerp(x0, x, .35), lerp(y0, ye, .6), x, ye - 6); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  if (o.ember > 0) glow(ctx, x, ye, 26, '#ff7a2a', o.ember);
  if (br > 0.5) {
    const fl = 1 + .12 * Math.sin(t * 31) + .08 * Math.sin(t * 53);
    glow(ctx, x, y, br * 8 * fl, '#ff8a2c', .85); glow(ctx, x, y, br * 3.4, '#fff0c0', 1);
    ctx.fillStyle = '#ffcf70'; ctx.beginPath(); ctx.arc(x, y, br, 0, TAU); ctx.fill(); ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(x - br * .18, y - br * .2, br * .55, 0, TAU); ctx.fill();
  }
  if (o.power > 0.01) sparkler(ctx, t, { x, y, power: o.power, seed: o.seed || 61, scale: o.scale || 1 });
}
function bandaid(ctx, x, y, w, rot, k = 1) {
  if (k <= 0) return; const h = w * .32, s = E.outB(sat(k)); ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(20,16,28,.4)'; rrect(ctx, -w / 2 + 7, -h / 2 + 9, w, h, h / 2); ctx.fill();
  ctx.fillStyle = '#f0c49a'; rrect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = '#fbe6cc'; rrect(ctx, -w * .17, -h / 2 + 5, w * .34, h - 10, 6); ctx.fill();
  ctx.fillStyle = 'rgba(140,90,50,.55)'; for (const sg of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { ctx.beginPath(); ctx.arc(sg * (w * .26 + i * w * .06), (j - .5) * h * .38, Math.max(2, w * .012), 0, TAU); ctx.fill(); }
  ctx.restore();
}
function tagLabel(ctx, str, x, y, size, rot, bg, fg) {
  if (size < 2) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.font = fontStr('zk', size); const w = ctx.measureText(str).width + size * .8, h = size * 1.5;
  ctx.fillStyle = 'rgba(20,16,28,.4)'; rrect(ctx, -w / 2 + size * .09, -h / 2 + size * .11, w, h, h * .2); ctx.fill();
  ctx.fillStyle = bg; rrect(ctx, -w / 2, -h / 2, w, h, h * .2); ctx.fill(); ctx.strokeStyle = fg; ctx.lineWidth = Math.max(2, size * .07); ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(str, 0, size * .36); ctx.restore();
}
function splat(ctx, x, y, r, seed, color, k = 1) { // 泥はね
  if (k <= 0) return; const s = E.outE(sat(k * 2.5)); ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = color; ctx.beginPath();
  const n = 13;
  for (let i = 0; i <= n; i++) {
    const a = i / n * TAU, rad = r * (.74 + rnd(seed, i % n) * .5), px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else { const a0 = (i - .5) / n * TAU, rc = r * (.5 + rnd(seed, 50 + i) * .22); ctx.quadraticCurveTo(Math.cos(a0) * rc, Math.sin(a0) * rc, px, py); }
  }
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 10; i++) { const a = rnd(seed, 100 + i) * TAU, d = r * (1.2 + rnd(seed, 120 + i) * 1.0), r2 = r * (.05 + rnd(seed, 140 + i) * .13); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r2, 0, TAU); ctx.fill(); }
  for (let i = 0; i < 3; i++) { const dx = (rnd(seed, 200 + i) - .5) * r * 1.1, len = r * (.5 + rnd(seed, 210 + i) * 1.3) * sat((k - .15) * .8), w = r * (.08 + rnd(seed, 220 + i) * .07); ctx.fillRect(dx - w / 2, 0, w, r * .55 + len); ctx.beginPath(); ctx.arc(dx, r * .55 + len, w * .85, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function maru(ctx, x, y, rx, ry, color, lw, k, rot = -.12) { // 手書きのマル
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath();
  const n = 40, m = Math.ceil(n * sat(k) * 1.08);
  for (let i = 0; i <= m; i++) { const a = -Math.PI * .62 + i / n * TAU, w = 1 + i / n * .06; const px = Math.cos(a) * rx * w, py = Math.sin(a) * ry * w; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
  ctx.stroke(); ctx.restore();
}
function spotCone(ctx, x, yF, wTop, wBot, color, a) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= a;
  const g = ctx.createLinearGradient(0, 0, 0, yF); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - wTop / 2, -10); ctx.lineTo(x + wTop / 2, -10); ctx.lineTo(x + wBot / 2, yF); ctx.lineTo(x - wBot / 2, yF); ctx.closePath(); ctx.fill();
  ctx.fillStyle = color; ctx.globalAlpha *= .45; ctx.beginPath(); ctx.ellipse(x, yF, wBot / 2, wBot * .09, 0, 0, TAU); ctx.fill(); ctx.restore();
}
function seats(ctx, y, n, color, off = 0) { ctx.save(); ctx.fillStyle = color; const w = W / n; for (let i = -1; i <= n; i++) { rrect(ctx, i * w + off + w * .1, y, w * .8, 240, w * .22); ctx.fill(); } ctx.restore(); }
function ellRing(ctx, x, y, r, ky, color, lw) { ctx.save(); ctx.translate(x, y); ctx.scale(1, ky); ring(ctx, 0, 0, r, color, lw / Math.sqrt(ky)); ctx.restore(); }

/* ============================================================
   BRIDGE  98.34 – 120.50   線香花火
   ============================================================ */
scene(bar(53), LY[34].start - .03, (ctx, t) => { // L31–33
  const T0 = bar(53), tIg = 99.22, tHik = ct(32, '光') - .07, tDrop = ct(33, 'ぽ') - .06;
  const sxp = 840, sy = 500, floor = 905;
  const lit = prog(t, tIg, tIg + .7), dying = E.ioC(prog(t, tHik + .95, tDrop - .12));
  let pw = lit * (.6 + .2 * Math.sin(t * 1.9) + .18 * fbm(t * 3.1, 4)) + hit(t, tHik, .8) * 1.5; pw *= 1 - dying * .9;
  const fall = t - tDrop, dropped = fall >= 0, tl = Math.sqrt((floor - sy) / 1250), landed = fall >= tl, after = landed ? fall - tl : 0;
  if (dropped) pw = 0;
  const by = dropped ? Math.min(floor, sy + 1250 * fall * fall) : sy + Math.sin(t * 41) * 1.8 * dying;
  const beadR = !dropped ? lerp(10, 23, dying) * lit : landed ? 21 * Math.max(0, 1 - after / 1.5) : 23;
  const light = dropped ? (landed ? .4 * Math.max(0, 1 - after / .8) : .5) : lit * (.42 + pw * .42) * (.92 + .08 * Math.sin(t * 37));
  ctx.save(); cam(ctx, 1.02 + prog(t, T0, LY[34].start) * .07, 0, 1000, 520);
  fill(ctx, '#050308');
  radial(ctx, sxp, by, 1000, `rgba(140,66,30,${(.55 * light).toFixed(3)})`, 'rgba(0,0,0,0)');
  // 水面のほのかな照り返し
  if (light > .01) { ctx.save(); ctx.translate(sxp, floor + 46); ctx.scale(1, .1); glow(ctx, 0, 0, 620, '#ff9a3c', light * .7); ctx.restore(); }
  ctx.fillStyle = 'rgba(255,190,120,.10)'; ctx.fillRect(0, floor + 44, W, 2);
  nightSpr(ctx, 'profile', { x: 1500, y: H + 190, h: 1200 }, dropped ? lerp(.86, .95, sat(after)) : .86, { x: sxp, y: by, r: 1250, a: light * 1.15 });
  if (lit > 0 && !dropped) embers(ctx, t, { n: 26, seed: 13, color: ['#ffcf70', '#ff9a3c'], size: 3.5, rise: 260, alpha: .5 * lit * (1 - dying), life: 4 });
  senko(ctx, t, { x: sxp, y: by, yEnd: sy, top: -30, dx: 70, bead: beadR, power: pw, seed: 61, scale: 1.05 + hit(t, tHik, .8) * .5, ember: dropped ? Math.max(0, .8 - fall * .5) : 0 });
  if (landed) {
    for (let n = 0; n < 3; n++) { const a = after - n * .2; if (a > 0 && a < 1.5) { const k = a / 1.5; ellRing(ctx, sxp, floor + 8, 26 + E.outC(k) * 380, .2, `rgba(255,205,140,${(.75 * (1 - k)).toFixed(3)})`, 5 * (1 - k) + 1.5); } }
    burst(ctx, t, { t0: tDrop + tl, x: sxp, y: floor, n: 16, seed: 77, speed: 420, life: .55, color: ['#ffd27a', '#fff'], size: 3, grav: 1000, ky: .55 });
  }
  const gl = 'rgba(255,170,90,.55)';
  vtext(ctx, t, { i: 31, x: 560, y: 190, size: 96, gap: 1.55, cols: ['そうして、', ['線香花火の', { c: C.gold2 }], 'ように'], tEnd: LY[32].start - .28, exitDur: .22, glow: gl });
  vtext(ctx, t, { i: 32, x: 560, y: 190, size: 96, gap: 1.55, cols: ['ただ', '刹那に', ['光って', { c: C.gold2 }]], tEnd: tDrop - .5, exitDur: .35, glow: gl });
  vtext(ctx, t, { i: 33, x: 640, y: 215, size: 132, cols: ['ぽとりと'], anim: 'drop', lead: .06, tEnd: LY[34].start - .3, exitDur: .22 });
  vtext(ctx, t, { i: 33, x: 455, y: 200, size: 86, gap: 1.6, cols: ['落ちていく', 'だけだとしても'], tEnd: LY[34].start - .3, exitDur: .22, c: '#cfc6d8' });
  ctx.restore();
  FX.lb = 96 * E.outC(prog(t, T0 + .4, T0 + 1.3)); FX.vig = .72; FX.bloom = .5 + hit(t, tHik, .6) * .2; FX.grain = .085; FX.rgb += 1 + hit(t, tHik, .3) * 5;
  FX.flash = Math.max(FX.flash, hit(t, tHik, .18) * .35); FX.flashC = '#fff3c4'; shake(t, hit(t, tDrop + tl, .25) * 5);
});
scene(LY[34].start - .03, LY[36].start - .03, (ctx, t) => { // L34 ねぇ、わたしがわたしを / L35 余すことなく燃やしきれたなら
  const ts = LY[34].start, tB = LY[35].start - .03, two = t >= tB, tM = ct(35, '燃') - .07;
  const g = E.inQ(prog(t, tB, LY[35].end)), ig = E.outC(prog(t, ts, ts + .6)), hM = hit(t, tM, .5);
  const cx = W / 2, cy = 420;
  ctx.save(); cam(ctx, lerp(1.16, 1, E.ioC(prog(t, ts, LY[35].end))) + hit(t, 111.98, .4) * .02, 0, cx, 560);
  fill(ctx, '#050308');
  radial(ctx, cx, cy, 520 + g * 1500, `rgba(247,196,104,${(.16 * ig + g * .62).toFixed(3)})`, 'rgba(0,0,0,0)');
  if (two) sunburst(ctx, cx, cy, 36, t * .12, null, `rgba(255,240,200,${(g * .13).toFixed(3)})`);
  glow(ctx, cx, cy, 150 * ig + g * 760, C.gold2, .85); glow(ctx, cx, cy, 60 * ig + g * 320, '#fff', .9);
  sparkler(ctx, t, { x: cx, y: cy, power: ig * (.5 + g * 2.3 + hM * .9), seed: 71, scale: 1 + g * 3 + hM * .4 });
  if (two) embers(ctx, t, { n: 70, seed: 15, color: ['#ffcf70', '#fff', C.mag], size: 5, rise: 900, alpha: g });
  // 背中：逆光
  const B = { x: cx, y: H + 330, h: 1250 };
  ctx.save(); ctx.globalAlpha = .3 * ig + g * .6; spr(ctx, 'back', Object.assign({}, B, { sil: '#ffbf73', ol: [5, '#ffbf73'] })); ctx.restore();
  nightSpr(ctx, 'back', B, .84 - g * .2, null);
  const gl = 'rgba(255,170,90,.55)';
  if (!two) vtext(ctx, t, { i: 34, x: 1500, y: 240, size: 108, gap: 1.5, cols: ['ねぇ、', ['わたしが', { dx: -700 }], ['わたしを', { dx: -700 }]], tEnd: tB - .22, exitDur: .2, glow: gl });
  else {
    vtext(ctx, t, { i: 35, x: 1570, y: 200, size: 104, gap: 1.5, cols: ['余すこと', 'なく'], glow: gl, o: 'rgba(8,6,12,.7)', ow: 12 });
    vtext(ctx, t, { i: 35, x: 520, y: 170, size: 136, gap: 1.45, cols: [['燃やし', { c: C.gold2 }], 'きれたなら'], anim: 'pop', o: 'rgba(8,6,12,.75)', ow: 16 });
  }
  ctx.restore();
  FX.lb = lerp(96, 56, g); FX.vig = .7 - g * .2; FX.bloom = .5 + g * .2; FX.grain = .08; FX.rgb += 1 + g * 3 + hM * 6; shake(t, g * 7 + hM * 8);
  FX.flash = Math.max(FX.flash, g * g * .16, hit(t, ts - .03, .2) * .25); FX.flashC = '#fff3c4';
});
scene(LY[36].start - .03, LY[37].start - .03, (ctx, t) => { // L36 きっとその最期の瞬間は（時間が止まる）
  const ts = LY[36].start, a = t - ts, tS = 300 + a * .075, lx = 850, ly = 500;
  ctx.save(); cam(ctx, 1.03 + a * .014, 0, 950, 520);
  grad(ctx, '#2c1532', '#0a0610'); radial(ctx, lx, ly, 1200, 'rgba(255,186,104,.6)', 'rgba(0,0,0,0)');
  glow(ctx, lx, ly, 560, C.gold2, .8); glow(ctx, lx, ly, 210, '#fff', .95);
  sparkler(ctx, tS, { x: lx, y: ly, power: 2.2, seed: 81, scale: 3.6 });
  for (let n = 0; n < 16; n++) { const an = rnd(33, n) * TAU, d = 240 + rnd(34, n) * 760 + a * 14; star4(ctx, lx + Math.cos(an) * d, ly + Math.sin(an) * d * .7, (14 + rnd(35, n) * 26) * (.75 + .25 * Math.sin(t * 5 + n * 1.7)), n % 3 ? '#fff3c4' : '#fff', .3 + n, .12); }
  nightSpr(ctx, 'profile', { x: 1480, y: H + 330, h: 1560, ol: [6, '#ffe2ad'] }, .5, { x: lx, y: ly, r: 1500, a: .85 });
  const sz = 118, gp = 1.5;
  vtext(ctx, t, { i: 36, x: 640, y: 150, size: sz, gap: gp, anim: 'soft', o: 'rgba(8,6,12,.8)', ow: 14,
    cols: ['きっと', 'その', ['最期の', { c: C.gold2, dx: sz * gp, dy: sz * 1.08 * 2 }], ['瞬間は', { dx: sz * gp, c: '#fff' }]] });
  ctx.restore();
  FX.lb = 56; FX.vig = .5; FX.bloom = .6; FX.grain = .075; FX.rgb += 2; FX.flash = Math.max(FX.flash, hit(t, ts - .03, .25) * .7); FX.flashC = '#fff3c4';
});
scene(LY[37].start - .03, bar(65), (ctx, t) => { // L37 どうか、満ち足りた気持ちでありますように（夜明け）
  const ts = LY[37].start, k = prog(t, ts, bar(65)), kp = kick(t), tMi = ct(37, '満') - .07;
  ctx.save(); cam(ctx, 1 + kp * .012 + k * .05, 0, 1300, 520);
  fill(ctx, C.paper); radial(ctx, 1400, 500, 1500, 'rgba(255,255,255,.95)', 'rgba(247,223,126,.5)');
  sunburst(ctx, 1400, 500, 40, t * .1, null, 'rgba(255,255,255,.55)'); halftone(ctx, C.gold, 3, 520, .5); halftone(ctx, C.pink, 0, 520, .22);
  embers(ctx, t, { n: 70, seed: 91, color: [C.mag, C.gold, C.ink], size: 6, rise: 900, alpha: .75, mode: 'source-over' });
  for (let n = 0; n < 4; n++) { const tb = TM.beat0 + (beatIdx(t) - n) * BEAT; impact(ctx, t, tb, 1400, 560, 'rgba(255,255,255,.75)', 1300, .7); }
  spr(ctx, 'front', { x: 1440, y: 2110, h: 2100 * (1 + kp * .01), ol: [10, C.white], sh: [-30, 22, C.gold] });
  const B = { i: 37, x: 100, y: 150, lh: 1.14, anim: 'soft', rows: [
    [['どうか、', { f: 'min', s: 116, c: C.ink }]],
    [['満ち足りた', { f: 'min', s: 184, c: C.ink }]],
    [['気持ちで', { f: 'min', s: 150, c: C.ink }]],
    [['ありますように', { f: 'min', s: 132, c: C.mag }]] ] };
  const inf = block(ctx, t, Object.assign({ dry: true }, B)), r1 = inf.rows[1];
  marker(ctx, r1.x - 10, r1.base - 54, r1.w + 30, 62, 'rgba(255,95,176,.42)', E.outC(prog(t, tMi + .2, tMi + 1.2)));
  block(ctx, t, B);
  ctx.restore();
  FX.lb = 56 * (1 - E.outC(prog(t, ts - .03, ts + .35))); FX.vig = .18; FX.bloom = .3 + k * .2; FX.rgb += 1 + kp * 2;
  FX.flash = Math.max(FX.flash, hit(t, ts - .03, .3) * .85, E.inC(prog(t, 119.5, bar(65))) * .97);
});
/* ---- BREAK  120.50 – 122.34  白 → 闇、「わたしは」 ---- */
scene(bar(65), bar(66), (ctx, t) => {
  const T0 = bar(65), k = prog(t, T0 + .2, bar(66));
  fill(ctx, C.black);
  burst(ctx, t, { t0: T0, x: W / 2, y: 560, n: 130, seed: 23, speed: 2300, life: 1.5, color: [C.gold2, '#fff', C.pink], size: 5, grav: 500 });
  glow(ctx, W / 2, 700, 90 + k * 170, C.gold2, .5 * k); sparkler(ctx, t, { x: W / 2, y: 700, power: k > 0 ? .3 + k * 1.3 : 0, seed: 12, scale: .8 + k * .7 });
  ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(W / 2, 700, 7 + k * 7, 0, TAU); ctx.fill();
  block(ctx, t, { i: 38, x: W / 2, y: 330, align: 'c', anim: 'soft', tEnd: bar(66), rows: [[['わたしは', { f: 'min', s: 150, c: C.paper, tr: .12 }]]] });
  FX.flash = Math.max(FX.flash, hit(t, T0, .3) * .97); FX.vig = .7; FX.bloom = .5; FX.grain = .08; FX.zoom = 1 + k * .05;
});

/* ============================================================
   FINAL CHORUS 1  122.34 – 144.50
   ============================================================ */
const F1 = { T0: bar(66), tPre: 0, hot: true };
scene(bar(66), LY[40].start - .03, (ctx, t) => chorusA(ctx, t, 38, 39, F1));
scene(LY[40].start - .03, LY[41].start - .03, (ctx, t) => { // L40 傷だらけのプライドも
  const ts = LY[40].start, tP = ct(40, 'プ') - .07, kp = kick(t), hP = hit(t, tP, .3), h0 = hit(t, ts, .3);
  ctx.save(); cam(ctx, 1 + kp * .014 + h0 * .03, -.012);
  grad(ctx, '#3a1040', '#0d0714'); halftone(ctx, C.mag, 1, 900, .6); stripes(ctx, 'rgba(255,255,255,.045)', 90, t * 260, -.6, .4);
  for (let n = 0; n < 7; n++) { const k = prog(t, ts + n * .12, ts + n * .12 + .25); if (k > 0) stitchRow(ctx, 60 + rnd(61, n) * 900, 620 + rnd(62, n) * 380, 420 + rnd(63, n) * 1300, 560 + rnd(64, n) * 480, 5 + n % 4, 20, n % 2 ? 'rgba(255,95,176,.5)' : 'rgba(247,223,126,.45)', k, 6); }
  spr(ctx, 'ex_smirk', { x: 1500, y: H + 250, h: 1330 * (1 + h0 * .06), ol: [12, C.white], sh: [-28, 22, C.mag], rot: .03 + Math.sin(t * 3) * .008 });
  const info = block(ctx, t, { i: 40, x: 90, y: 110, lh: 1.08, anim: 'slam', rows: [
    [['傷だらけ', { f: 'dela', s: 250, c: C.white, sh: [12, 12, C.mag] }], ['の', { f: 'dela', s: 120, c: C.pink, ml: .06 }]],
    [['プライド', { f: 'dela', s: 240, c: C.gold2, o: C.ink, ow: 22, sh: [12, 12, C.ink] }], ['も', { f: 'dela', s: 130, c: C.white, ml: .06 }]] ] });
  const r0 = info.rows[0], r1 = info.rows[1];
  stitchRow(ctx, r0.x + 10, r0.base - 60, r0.x + 1010, r0.base - 150, 11, 17, C.ink, prog(t, ts + .25, ts + .7), 7);
  bandaid(ctx, r0.x + 200, r0.y + 40, 230, -.5, prog(t, ts + .4, ts + .6)); bandaid(ctx, r0.x + 800, r0.base + 4, 200, .35, prog(t, ts + .62, ts + .82));
  bandaid(ctx, r1.x + 905, r1.y + 40, 170, -.4, prog(t, tP + .45, tP + .65));
  impact(ctx, t, tP, r1.x + 480, r1.y + 120, C.gold2, 900, .4);
  ctx.restore(); shake(t, h0 * 14 + hP * 16); FX.rgb += 2 + kp * 4 + hP * 8; FX.flash = Math.max(FX.flash, hit(t, ts - .03, .1) * .6); FX.bloom = .24; FX.vig = .45;
});
scene(LY[41].start - .03, LY[42].start - .03, (ctx, t) => { // L41 報われない優しさも全部抱いて
  const ts = LY[41].start, tY = ct(41, '優') - .07, tG = ct(41, '全') - .07, tH = ct(41, '抱') - .07, kp = kick(t), hH = hit(t, tH, .35), bp = beatPulse(t, .15);
  ctx.save(); cam(ctx, 1 + kp * .014 + hH * .04, 0);
  grad(ctx, '#ff7cc0', C.mag); sunburst(ctx, 1480, 560, 30, t * .3, null, 'rgba(255,255,255,.16)'); halftone(ctx, '#8a004b', 3, 640, .7); halftone(ctx, '#fff', 2, 380, .35);
  const px = 1480, pcx = px - 10, pcy = 640;
  spr(ctx, 'front', { x: px, y: 2050, h: 2000 * (1 + hH * .05 + bp * .01), ol: [10, C.white], sh: [-30, 22, C.ink] });
  const tags = [['偽善者', 300, 560, C.ink, '#fff'], ['嫌われもの', 760, 880, '#fff', C.ink], ['嘘つき', 1000, 470, C.mag, '#fff'], ['ピエロ', 240, 900, C.gold2, C.ink], ['不満', 1160, 930, C.paper, C.ink], ['エゴ', 620, 640, C.ink, C.gold2], ['痛み', 1040, 720, '#fff', C.mag], ['泥', 470, 760, '#5a4636', '#fff']];
  const kg = E.ioC(prog(t, tG, tH + .04));
  tags.forEach((tg, n) => {
    const a = t - (ts + n * .07); if (a < 0) return; const an = n / tags.length * TAU + .4;
    const x1 = pcx + Math.cos(an) * 150, y1 = pcy + Math.sin(an) * 120 + 40, x = lerp(tg[1], x1, kg) + (1 - kg) * Math.sin(t * 3 + n) * 10, y = lerp(tg[2], y1, kg) + (1 - kg) * Math.cos(t * 2.6 + n) * 8;
    tagLabel(ctx, tg[0], x, y, 66 * lerp(1, .62, kg) * E.outB(sat(a / .18)) * (1 + hH * .2), (rnd(41, n) - .5) * .5, tg[3], tg[4]);
  });
  const info = block(ctx, t, { i: 41, x: 90, y: 80, lh: 1.1, anim: 'pop', rows: [
    [['報われない', { f: 'zk', s: 112, c: '#5a1a44' }]],
    [['優しさ', { f: 'potta', s: 220, c: C.white, o: C.ink, ow: 22, sh: [10, 10, C.ink], k: 'squash' }], ['も', { f: 'dela', s: 120, c: C.ink, ml: .06 }]] ] });
  scribble(ctx, info.rows[0].x - 10, info.rows[0].base - 40, info.rows[0].x + info.rows[0].w + 20, info.rows[0].base - 44, 7, 12, '#5a1a44', 7, prog(t, ts + .3, ts + .55), 4);
  block(ctx, t, { i: 41, x: 80, y: 760, anim: 'slam', rows: [[['報われない優しさも', { s: 1, c: 'none' }]], [['全部', { f: 'dela', s: 170, c: C.ink, sh: [8, 8, C.white] }], ['抱いて', { f: 'dela', s: 240, c: C.gold2, o: C.ink, ow: 24, sh: [12, 12, C.ink], ml: .06 }]]] });
  impact(ctx, t, tH, pcx, pcy, C.white, 1000, .45); burst(ctx, t, { t0: tH, x: pcx, y: pcy, n: 50, seed: 44, speed: 1500, life: .8, color: ['#fff', C.gold2], size: 6, mode: 'source-over' });
  ctx.restore(); shake(t, hH * 20); FX.rgb += 2 + kp * 4 + hH * 10; FX.flash = Math.max(FX.flash, hit(t, ts - .03, .1) * .6, hit(t, tH, .1) * .6); FX.bloom = .22; FX.vig = .35;
});
scene(LY[42].start - .03, LY[43].start - .03, (ctx, t) => { // L42 不格好でもいい、泥だらけでもいい
  const ts = LY[42].start, tD = ct(42, '泥') - .07, two = t >= tD, kp = kick(t);
  ctx.save(); cam(ctx, 1 + kp * .012, two ? .01 : -.01);
  if (!two) {
    const tI = ct(42, 'い') - .07, h0 = hit(t, ts, .3);
    sketchBg(ctx, t, '#fbf4e2', 'NOTE // BUKAKKOU = OK');
    sticker(ctx, 'ex_prank', { x: 1440, y: H + 170, h: 1150 * (1 + h0 * .06), rot: .04 + Math.sin(beatPos(t) * Math.PI) * .02 });
    const info = block(ctx, t, { i: 42, x: 170, y: 120, lh: 1.02, anim: 'squash', jit: .05, rows: [
      [['不', { f: 'reg', s: 300, c: C.ink, rot: -.09 }], ['格', { f: 'boku', s: 350, c: C.mag, rot: .07, dy: .06, ml: -.02 }], ['好', { f: 'potta', s: 270, c: C.ink, rot: -.05, dy: -.08, ml: .02 }]],
      [['でも', { f: 'zk', s: 140, c: C.ink }], ['いい', { f: 'dela', s: 260, c: C.mag, ml: .14, sh: [10, 10, C.gold], k: 'slam' }]] ] });
    const sp = info.rows[1].spans[1]; maru(ctx, sp.x + sp.w / 2, sp.y + sp.h * .56, sp.w * .66, sp.h * .62, C.ink, 12, prog(t, tI + .2, tI + .5));
    marker(ctx, info.rows[0].x, info.rows[0].base - 20, info.rows[0].w, 46, 'rgba(247,223,126,.9)', prog(t, ts + .3, ts + .7));
  } else {
    const tI = ct(42, 'い', 2) - .07, hD = hit(t, tD, .3), hI = hit(t, tI, .3);
    fill(ctx, C.gold2); sunburst(ctx, 1380, 560, 30, t * .4, null, 'rgba(255,255,255,.35)'); halftone(ctx, '#c8961e', 3, 640, .7);
    const mud = '#3b2a22', sps = [[420, 300, 210, 0], [1080, 760, 170, .46], [150, 965, 130, .64], [1620, 240, 190, .72], [820, 180, 120, .96], [1500, 860, 160, 1.14]];
    sps.slice(0, 3).forEach((s, n) => splat(ctx, s[0], s[1], s[2], 300 + n, mud, (t - tD - s[3]) / .5));
    spr(ctx, 'front', { x: 1420, y: 2000, h: 1950 * (1 + hI * .05), ol: [10, C.white], sh: [-30, 22, C.ink], rot: Math.sin(beatPos(t) * Math.PI) * .02 });
    sps.slice(3).forEach((s, n) => splat(ctx, s[0], s[1], s[2], 310 + n, mud, (t - tD - s[3]) / .5));
    block(ctx, t, { i: 42, x: 90, y: 250, lh: 1.04, anim: 'slam', rows: [[['不格好でもいい、', { s: 1, c: 'none' }]],
      [['泥', { f: 'reg', s: 340, c: mud, o: C.white, ow: 26, sh: [12, 12, C.white] }], ['だらけ', { f: 'dela', s: 210, c: C.ink, ml: .04, sh: [9, 9, C.white] }]],
      [['でも', { f: 'zk', s: 140, c: C.ink, o: C.white, ow: 18 }], ['いい', { f: 'dela', s: 300, c: C.mag, ml: .12, sh: [12, 12, C.white], o: C.ink, ow: 24 }]] ] });
    const inf = block(ctx, t, { i: 42, x: 90, y: 250, lh: 1.04, dry: true, rows: [[['不格好でもいい、', { s: 1 }]], [['泥', { f: 'reg', s: 340 }], ['だらけ', { f: 'dela', s: 210, ml: .04 }]], [['でも', { f: 'zk', s: 140 }], ['いい', { f: 'dela', s: 300, ml: .12 }]]] });
    const sp = inf.rows[2].spans[1]; maru(ctx, sp.x + sp.w / 2, sp.y + sp.h * .56, sp.w * .68, sp.h * .64, C.white, 14, prog(t, tI + .25, tI + .55));
    shake(t, hD * 20 + hI * 14); FX.flash = Math.max(FX.flash, hit(t, tD, .1) * .7);
  }
  ctx.restore(); FX.rgb += 2 + kp * 4; FX.flash = Math.max(FX.flash, hit(t, ts - .03, .1) * .6); FX.bloom = .18; FX.vig = .3;
});
scene(LY[43].start - .03, LY[44].start - .03, (ctx, t) => { // L43 今日も願いを込めて
  const ts = LY[43].start, tN = ct(43, '願') - .07, tK = ct(43, '込') - .07, kp = kick(t), hN = hit(t, tN, .4), hK = hit(t, tK, .3);
  const mx = 1500, my = 430;
  ctx.save(); cam(ctx, 1 + kp * .012 + hN * .03, 0);
  grad(ctx, '#25103a', '#07050c'); halftone(ctx, C.purple2, 2, 600, .7); halftone(ctx, C.mag, 3, 520, .5);
  glow(ctx, mx, my, 520 + hK * 200, C.gold2, .55 + hK * .3); glow(ctx, mx, my, 200, '#fff', .5 + hK * .4);
  // 願いの星がマイクへ吸い込まれていく
  for (let n = 0; n < 34; n++) { const k = frac((t - ts) * .95 + rnd(51, n)), an = rnd(52, n) * TAU, d = (1 - E.inQ(k)) * (700 + rnd(53, n) * 900); star4(ctx, mx + Math.cos(an + k * 1.2) * d, my + Math.sin(an + k * 1.2) * d * .8, (10 + rnd(54, n) * 30) * (1 - k * .7), [C.gold2, '#fff', C.pink][n % 3], t * 2 + n, .14); }
  spr(ctx, 'mic', { x: mx - 250, y: my + 850, h: 1000 * (1 + hK * .06), rot: .3, ol: [10, C.white], sh: [-22, 18, C.mag], ax: .5, ay: 1 });
  block(ctx, t, { i: 43, x: 90, y: 130, lh: 1.02, anim: 'slam', rows: [
    [['今日も', { f: 'dela', s: 130, c: C.white }]],
    [['願い', { f: 'dela', s: 400, c: C.gold2, sh: [16, 16, C.mag], o: C.ink, ow: 26, lhk: .92 }], ['を', { f: 'dela', s: 150, c: C.white, ml: .04 }]],
    [['込めて', { f: 'dela', s: 220, c: C.white, sh: [11, 11, C.mag], k: 'pop' }]] ] });
  impact(ctx, t, tN, 480, 480, C.gold2, 900, .45); impact(ctx, t, tK, mx, my, '#fff', 700, .4);
  ctx.restore(); shake(t, hN * 16 + hK * 10); FX.rgb += 2 + kp * 4 + hN * 8; FX.flash = Math.max(FX.flash, hit(t, ts - .03, .1) * .6); FX.bloom = .34; FX.vig = .5;
});
function dancePose(b) { const P = [['front', 0, -200, -.07], ['front', 1, 0, .06], ['back', 0, 200, -.05], ['front', 1, 0, .08], ['front', 0, 200, .07], ['back', 1, 0, -.06], ['front', 1, -200, .05], ['front', 0, 0, -.08]]; return P[((b % 8) + 8) % 8]; }
scene(LY[44].start - .03, bar(78), (ctx, t) => { // L44 無様に、人知れず踊ってみせましょう
  const ts = LY[44].start, tH = ct(44, '人') - .07, tO = ct(44, '踊') - .07, tMs = ct(44, 'み') - .07, kp = kick(t), dance = t >= tO;
  const rise = E.inQ(prog(t, 143.3, bar(78)));
  const cx = W / 2, fy = 1000, cols = [C.mag, C.gold2, C.mint, '#fff'];
  ctx.save(); cam(ctx, 1 + kp * .012 + rise * .06, 0, cx, 800);
  grad(ctx, '#140a20', '#050308');
  const bpos = beatPos(t), b = Math.floor(bpos + 1e-6), f = frac(bpos), lc = dance ? cols[((b % 4) + 4) % 4] : '#fff3d6';
  if (dance) { for (let n = 0; n < 5; n++) { const lx = cx + (n - 2) * 420, sw = Math.sin(t * 2.2 + n * 1.3) * 260; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .1 + .1 * kp; ctx.fillStyle = cols[(n + b) % 4]; ctx.beginPath(); ctx.moveTo(lx - 18, -10); ctx.lineTo(lx + 18, -10); ctx.lineTo(lx + sw + 150, H); ctx.lineTo(lx + sw - 150, H); ctx.closePath(); ctx.fill(); ctx.restore(); } }
  spotCone(ctx, cx, fy, 120, dance ? 1150 : 760, lc, (dance ? .3 + kp * .1 : .34) * E.outC(prog(t, ts, ts + .15)));
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(cx, fy + 6, 230, 34, 0, 0, TAU); ctx.fill();
  if (!dance) {
    spr(ctx, 'front', { x: cx, y: fy + 6, h: 880 * (1 + beatPulse(t, .15) * .01), ol: [7, C.white], sh: [-14, 8, C.purple2] });
  } else {
    const hop = -Math.sin(Math.min(1, f * 1.3) * Math.PI) * 70, kin = E.outE(sat(f / .22)), p = dancePose(b), pp = dancePose(b - 1);
    for (let j = 3; j >= 1; j--) { const q = dancePose(b - j); ctx.save(); ctx.globalAlpha = (.5 - j * .11) * (1 - f * .35); spr(ctx, q[0], { x: cx + q[2], y: fy + 6, h: 880, flip: q[1], rot: q[3], sil: [C.mag, C.gold, C.mint][j - 1] }); ctx.restore(); }
    spr(ctx, p[0], { x: cx + lerp(pp[2], p[2], kin), y: fy + 6 + hop, h: 880 * (1 + (1 - kin) * .07), flip: p[1], rot: p[3] * (1 + (1 - kin) * .9), ol: [7, C.white], sh: [-16, 10, C.mag] });
    for (let n = 0; n < 3; n++) { const tb = TM.beat0 + (b - n) * BEAT; ellRing(ctx, cx, fy + 6, 60 + E.outC(prog(t, tb, tb + .5)) * 520, .16, `rgba(255,255,255,${(.5 * (1 - prog(t, tb, tb + .5))).toFixed(3)})`, 6); }
    embers(ctx, t, { n: 50, seed: 55, color: cols, size: 6, rise: 900, alpha: .7 });
  }
  // 無人の客席
  if (t < tMs + .1) { seats(ctx, 1000, 9, '#0d0816', 20); seats(ctx, 1040, 8, '#07040c', -60); }
  block(ctx, t, { i: 44, x: 90, y: 120, rot: -.05, anim: 'drop', jit: .12, rows: [[['無様に', { f: 'reg', s: 210, c: C.white, sh: [10, 10, C.mag] }], ['、', { f: 'reg', s: 120, c: C.white }]]] });
  block(ctx, t, { i: 44, x: W - 80, y: 150, align: 'r', anim: 'fade', rows: [[['無様に、', { s: 1, c: 'none' }]], [['人知れず', { f: 'min', s: 100, c: '#b9b2c6', tr: .1 }]]] });
  if (t > tH && !dance) label(ctx, '— NO AUDIENCE —', W - 84, 310, { f: 'dot', s: 34, c: 'rgba(185,178,198,.7)', align: 'right', a: prog(t, tH + .3, tH + .6) });
  block(ctx, t, { i: 44, x: 80, y: 470, anim: 'squash', rows: [[['無様に、人知れず', { s: 1, c: 'none' }]], [['踊って', { f: 'dela', s: 300, c: (gi) => cols[gi % 3], o: C.ink, ow: 26, sh: [13, 13, C.ink] }]]] });
  const kr = E.outE(prog(t, tMs, tMs + .2));
  if (kr > 0) { ctx.save(); ctx.translate(W / 2, 975); ctx.rotate(-.025); ctx.fillStyle = C.ink; ctx.fillRect(-1100 * kr, -82, 2200 * kr, 190); ctx.fillStyle = C.mag; ctx.fillRect(-1100 * kr, -94, 2200 * kr, 8); ctx.restore();
    block(ctx, t, { i: 44, x: W - 90, y: 900, align: 'r', rot: -.025, anim: 'pop', rows: [[['無様に、人知れず踊って', { s: 1, c: 'none' }]], [['みせましょう', { f: 'dela', s: 146, c: C.white, tr: .02 }]]] }); }
  ctx.restore();
  shake(t, hit(t, tO, .25) * 16 + rise * 12); FX.rgb += 2 + kp * 4 + rise * 12; FX.bloom = .3 + rise * .2; FX.vig = dance ? .5 : .7;
  FX.flash = Math.max(FX.flash, hit(t, ts - .03, .1) * .5, hit(t, tO, .1) * .7, E.inC(prog(t, bar(78) - .35, bar(78))) * .8);
});

/* ============================================================
   FINAL CHORUS 2  144.50 – 166.65   金色・最大出力
   ============================================================ */
const F2 = { T0: bar(78), tPre: null, hot: true, gold: true };
scene(bar(78), LY[47].start - .03, (ctx, t) => chorusA(ctx, t, 45, 46, F2));
scene(LY[47].start - .03, LY[48].start - .03, (ctx, t) => chorusKoma(ctx, t, 47, F2));
scene(LY[48].start - .03, LY[49].start - .03, (ctx, t) => chorusBuki(ctx, t, 48, F2));
scene(LY[49].start - .03, LY[50].start - .03, (ctx, t) => chorusAzayaka(ctx, t, 49, F2));
scene(LY[50].start - .03, LY[51].start - .05, (ctx, t) => chorusSou(ctx, t, 50, F2));
scene(LY[51].start - .05, bar(90), (ctx, t) => titleHit(ctx, t, LY[51].start - .05, { seed: 19 }));

/* ============================================================
   OUTRO  166.65 – 185.11
   ============================================================ */
scene(bar(90), LY[53].start - .03, (ctx, t) => { // L52 ぽとりと落ちる、その瞬間まで
  const T0 = bar(90), ts = LY[52].start, tS = ct(52, 'そ') - .07, kp = kick(t), hS = hit(t, tS, .4), bp = beatPulse(t, .15);
  const sxp = 900, sy = 470, sw = prog(t, ts, tS), pw = 1.1 + kp * .5 + hS * 1.2 + prog(t, tS, LY[52].end) * .7;
  ctx.save(); cam(ctx, 1 + kp * .014 + hit(t, T0, .3) * .05, 0, 1000, 520);
  darkBg(ctx, t, { c0: '#22102e', c1: '#07050c', halfA: .6 });
  radial(ctx, sxp, sy, 1100, `rgba(200,96,40,${(.38 + kp * .1).toFixed(3)})`, 'rgba(0,0,0,0)');
  nightSpr(ctx, 'profile', { x: 1520, y: H + 210, h: 1250, ol: [8, '#ffe2ad'] }, .55, { x: sxp, y: sy, r: 1400, a: .75 + kp * .15 });
  embers(ctx, t, { n: 60, seed: 19, color: ['#ffcf70', '#fff', C.mag], size: 5, rise: 800, alpha: .8 });
  senko(ctx, t, { x: sxp, y: sy + Math.sin(t * 43) * 2 * sw, top: -30, dx: 80, bead: 17 + sw * 9 + bp * 2, power: pw, seed: 63, scale: 1.5 + hS * .5 });
  vtext(ctx, t, { i: 52, x: 520, y: 150, size: 112, gap: 1.5, cols: ['ぽとりと', '落ちる、'], anim: 'drop', lead: .06, tEnd: 1e9, o: 'rgba(8,6,12,.8)', ow: 14 });
  block(ctx, t, { i: 52, x: 90, y: 760, anim: 'slam', rows: [[['その', { f: 'dela', s: 130, c: C.white, sh: [8, 8, C.ink] }], ['瞬間', { f: 'dela', s: 230, c: C.gold2, o: C.ink, ow: 22, sh: [12, 12, C.mag], ml: .05 }], ['まで', { f: 'dela', s: 150, c: C.white, sh: [8, 8, C.ink], ml: .05 }]]] });
  ctx.restore(); shake(t, hit(t, T0, .3) * 18 + hS * 12); FX.rgb += 2 + kp * 4 + hS * 8; FX.bloom = .42; FX.vig = .55; FX.flash = Math.max(FX.flash, hit(t, T0, .15) * .8);
});
scene(LY[53].start - .03, LY[54].start - .03, (ctx, t) => { // L53 嘘も、エゴも、ぜんぶ抱きしめて
  const ts = LY[53].start, tE = ct(53, 'エ') - .07, tZ = ct(53, 'ぜ') - .07, tH = ct(53, '抱') - .07, kp = kick(t), bp = beatPulse(t, .15);
  const card = (x, y, w, h, rot, bg, str, f, size, fg, sc = 1) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc); ctx.fillStyle = 'rgba(8,6,12,.5)'; ctx.fillRect(-w / 2 + 18, -h / 2 + 22, w, h); ctx.fillStyle = bg; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.strokeStyle = C.white; ctx.lineWidth = 12; ctx.strokeRect(-w / 2, -h / 2, w, h); label(ctx, str, 0, size * .36, { f, s: size, c: fg, align: 'center' }); ctx.restore(); };
  ctx.save(); cam(ctx, 1 + kp * .014, 0);
  if (t < tH) {
    fill(ctx, '#0a0710'); stripes(ctx, 'rgba(255,255,255,.035)', 90, t * 300, -.6, .4); halftone(ctx, C.purple2, 3, 600, .7);
    const kz = E.ioC(prog(t, tZ, tH)), k1 = E.outE(prog(t, ts, ts + .22)), k2 = E.outE(prog(t, tE, tE + .22));
    const h1 = hit(t, ts, .3), h2 = hit(t, tE, .3);
    if (k1 > 0) card(lerp(lerp(-500, 500, k1), 760, kz), lerp(520, 600, kz), 760, 760, -.06 + kz * .1, C.mag, '嘘', 'dela', 560, C.white, (1 + h1 * .1) * lerp(1, .52, kz));
    if (k2 > 0) card(lerp(lerp(W + 500, 1420, k2), 1160, kz), lerp(560, 600, kz), 800, 660, .05 - kz * .1, C.gold, 'エゴ', 'dela', 340, C.ink, (1 + h2 * .1) * lerp(1, .52, kz));
    if (t >= tZ) block(ctx, t, { i: 53, x: W / 2, y: 60, align: 'c', anim: 'slam', rows: [[['嘘も、エゴも、', { s: 1, c: 'none' }]], [['ぜんぶ', { f: 'dela', s: 250, c: C.white, sh: [12, 12, C.mag], tr: .06 }]]] });
    else { if (t > ct(53, 'も') - .07) label(ctx, 'も、', 880, 900, { f: 'dela', s: 130, c: C.white }); if (t > ct(53, 'も', 1) - .07) label(ctx, 'も、', 1700, 940, { f: 'dela', s: 130, c: C.white }); }
    shake(t, h1 * 18 + h2 * 18); FX.flash = Math.max(FX.flash, hit(t, ts - .03, .1) * .6, hit(t, tE, .1) * .6);
  } else {
    const hH = hit(t, tH, .4);
    fill(ctx, C.mag); sunburst(ctx, W / 2, 620, 34, t * .5, null, 'rgba(255,255,255,.17)'); halftone(ctx, '#8a004b', 3, 700, .8); halftone(ctx, '#ffd0e8', 2, 420, .5);
    spr(ctx, 'front', { x: W / 2, y: 2080, h: 2050 * (1 + hH * .06 + bp * .012), ol: [10, C.white], sh: [-34, 24, C.ink] });
    card(W / 2 - 400, 600 + Math.sin(t * 4) * 6, 760, 760, -.16, C.mag, '嘘', 'dela', 560, C.white, .38 * (1 + hH * .3));
    card(W / 2 + 400, 620 + Math.cos(t * 4) * 6, 800, 660, .14, C.gold, 'エゴ', 'dela', 340, C.ink, .4 * (1 + hH * .3));
    burst(ctx, t, { t0: tH, x: W / 2, y: 600, n: 70, seed: 47, speed: 1900, life: .9, color: ['#fff', C.gold2, C.ink], size: 7, mode: 'source-over' });
    const kr = E.outE(prog(t, tH, tH + .2));
    ctx.save(); ctx.translate(W / 2, 930); ctx.rotate(-.03); ctx.fillStyle = C.ink; ctx.fillRect(-1100 * kr, -112, 2200 * kr, 224); ctx.fillStyle = C.gold; ctx.fillRect(-1100 * kr, -124, 2200 * kr, 8); ctx.fillRect(-1100 * kr, 116, 2200 * kr, 8); ctx.restore();
    block(ctx, t, { i: 53, x: W / 2, y: 832, align: 'c', rot: -.03, anim: 'slam', rows: [[['嘘も、エゴも、ぜんぶ', { s: 1, c: 'none' }]], [['抱きしめて', { f: 'dela', s: 190, c: C.white, tr: .03, sh: [9, 9, C.mag] }]]] });
    impact(ctx, t, tH, W / 2, 600, C.white, 1300, .5); shake(t, hH * 24); FX.flash = Math.max(FX.flash, hit(t, tH, .12) * .85);
  }
  ctx.restore(); FX.rgb += 2 + kp * 4; FX.bloom = .24; FX.vig = .38;
});
scene(LY[54].start - .03, LY[55].start - .03, (ctx, t) => { // L54 わたしは Sparkliar
  const ts = LY[54].start, tS = ct(54, 'S') - .09, kp = kick(t), bp = beatPulse(t, .15);
  if (t < tS) {
    const k = E.outC(prog(t, ts, ts + .4));
    fill(ctx, C.black); radial(ctx, W / 2, 500, 900, 'rgba(120,80,20,.5)', 'rgba(0,0,0,0)');
    eyeBand(ctx, 'ex_smirk', { x: W / 2, y: 430, w: 2200 * k, h: 360, skew: 60, zoom: 1000 + (t - ts) * 60, bg: C.gold, half: '#8a6a10', border: C.white, bw: 8, rot: -.03 });
    block(ctx, t, { i: 54, x: W / 2, y: 700, align: 'c', anim: 'slam', rows: [[['わたしは', { f: 'dela', s: 230, c: C.white, sh: [11, 11, C.mag], tr: .04 }]]] });
    FX.vig = .6; FX.bloom = .3; FX.rgb += 2;
  } else {
    const h = hit(t, tS, .4), a = t - tS;
    ctx.save(); cam(ctx, 1 + kp * .016 + h * .05, -.01);
    fill(ctx, C.mag); sunburst(ctx, 620, 560, 36, t * .4, null, 'rgba(255,255,255,.15)'); halftone(ctx, '#8a004b', 3, 760, .8); halftone(ctx, '#ffd0e8', 2, 420, .5);
    speedLines(ctx, 620, 520, 80, beatIdx(t, 2) + 9, 'rgba(20,16,28,.26)', 560, 240, 28);
    spr(ctx, 'front', { x: 540, y: 2060, h: 2100 * (1 + bp * .014 + h * .05), ol: [10, C.white], sh: [-34, 24, C.ink] });
    const kb = E.outE(prog(a, 0, .2)); ctx.save(); ctx.translate(1330, 700); ctx.rotate(-.035); ctx.fillStyle = C.ink; ctx.fillRect(900 - 1560 * kb, -172, 1560 * kb, 316); ctx.fillStyle = C.gold; ctx.fillRect(900 - 1560 * kb, -186, 1560 * kb, 8); ctx.fillRect(900 - 1560 * kb, 150, 1560 * kb, 8); ctx.restore();
    label(ctx, 'わたしは', 836, 640, { f: 'dela', s: 80, c: C.gold2, rot: -.035, tr: .06 });
    logo(ctx, t, { x: 1330, y: 812, s: 186, t0: tS, dt: .066, shadow: C.purple2 });
    burst(ctx, t, { t0: tS, x: 1330, y: 700, n: 80, seed: 29, speed: 2200, life: 1, color: ['#fff', C.gold2, C.ink], size: 6, mode: 'source-over' });
    embers(ctx, t, { n: 60, seed: 21, color: ['#fff', C.gold2, C.ink], size: 6, rise: 1000, alpha: .8, mode: 'source-over' });
    ctx.restore(); shake(t, h * 22); FX.rgb += 2 + kp * 4 + h * 14; FX.flash = Math.max(FX.flash, hit(t, tS, .14) * .9); FX.bloom = .28; FX.vig = .4;
  }
});
scene(LY[55].start - .03, LY[56].start - .03, (ctx, t) => { // L55 他の誰でもない――
  const ts = LY[55].start, tN = ct(55, 'な') - .07, tL = ct(55, '―') - .02, kp = kick(t), hN = hit(t, tN, .35), land = t >= tN, k = t - tN;
  ctx.save(); cam(ctx, 1 + kp * .012 + hN * .05, 0);
  if (!land) { grad(ctx, '#2a2433', '#0c0a12'); halftone(ctx, C.grey, 3, 700, .35); dotGrid(ctx, 'rgba(255,255,255,.05)', 60, 2); }
  else { fill(ctx, C.mag); sunburst(ctx, W / 2, 640, 32, t * .5, null, 'rgba(255,255,255,.16)'); halftone(ctx, '#8a004b', 3, 700, .8); halftone(ctx, '#ffd0e8', 2, 420, .5); }
  // ダッシュ「――」が画面を貫く
  const kl = E.outE(prog(t, tL, tL + .3)); if (kl > 0) { ctx.fillStyle = C.ink; ctx.fillRect(W - (W + 100) * kl, 452, (W + 100) * kl, 36); ctx.fillStyle = C.white; ctx.fillRect(W - (W + 100) * kl, 461, (W + 100) * kl, 18); }
  // 他の誰か＝灰色の駒たち
  const xs = [-810, -540, -270, 0, 270, 540, 810];
  xs.forEach((dx, n) => {
    const a = prog(t, ts + n * .05, ts + n * .05 + .2); if (a <= 0) return;
    let x = W / 2 + dx, y = 1040 + (1 - E.outB(a)) * 90, rot = 0;
    if (land) { if (dx === 0) return; const dir = Math.sign(dx); x += dir * k * 1500 * (1 + rnd(5, n) * .6); y += -Math.sin(Math.min(1, k * 1.3) * Math.PI) * 320 + k * k * 900; rot = dir * k * 5; }
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot); pawn(ctx, 0, 0, 2.5, n % 2 ? '#5f5a6b' : '#8A8D91'); ctx.restore();
  });
  if (land) { const kd = E.outE(prog(t, tN, tN + .16)); spr(ctx, 'front', { x: W / 2, y: 1060 - (1 - kd) * 1100, h: 1010 * (1 + hN * .06), ol: [9, C.white], sh: [-22, 14, C.ink] }); impact(ctx, t, tN + .1, W / 2, 1000, C.white, 1300, .5); burst(ctx, t, { t0: tN + .1, x: W / 2, y: 1000, n: 60, seed: 59, speed: 1800, life: .8, color: ['#fff', C.gold2, C.ink], size: 7, mode: 'source-over', ky: .5 }); }
  block(ctx, t, { i: 55, x: 90, y: 110, anim: 'pop', rows: [[['他の', { f: 'zk', s: 108, c: land ? C.white : '#c9c4d2' }], ['誰', { f: 'dela', s: 200, c: C.white, ml: .04, sh: [9, 9, C.ink] }], ['でも', { f: 'zk', s: 108, c: land ? C.white : '#c9c4d2', ml: .04 }]]] });
  block(ctx, t, { i: 55, x: W - 90, y: 100, align: 'r', anim: 'slam', rows: [[['他の誰でも', { s: 1, c: 'none' }]], [['ない', { f: 'dela', s: 310, c: C.white, sh: [15, 15, C.ink], o: C.ink, ow: 26 }]]] });
  ctx.restore(); shake(t, hN * 26 + (t > 180.25 ? kp * 8 : 0)); FX.rgb += 2 + kp * 5 + hN * 14; FX.flash = Math.max(FX.flash, hit(t, ts - .03, .1) * .5, hit(t, tN, .12) * .85); FX.bloom = .24; FX.vig = land ? .36 : .5;
});
scene(LY[56].start - .03, bar(100), (ctx, t) => { // L56 わたしが、わたしでいるために（ブレイク）
  const ts = LY[56].start, t2 = ct(56, 'わ', 1) - .07, k = prog(t, ts, bar(100)), g = prog(t, t2, bar(100));
  const sxp = W / 2, sy = 912, pw = .4 + .2 * Math.sin(t * 2.3) + g * 1.0 + hit(t, t2, .5) * .6;
  ctx.save(); cam(ctx, 1 + k * .08, 0, W / 2, 480);
  fill(ctx, '#050308'); radial(ctx, W / 2, 640, 1000, `rgba(110,56,40,${(.3 + pw * .12).toFixed(3)})`, 'rgba(0,0,0,0)');
  const lc = 1 - E.outC(prog(t, ts, ts + .5)); if (lc > 0) { ctx.fillStyle = '#fff'; ctx.fillRect(W / 2 - W * .55 * lc, 470 - 5 * lc, W * 1.1 * lc, 10 * lc); }
  nightSpr(ctx, 'ex_smirk', { x: W / 2, y: H + 6, h: 1150 }, .62, { x: sxp, y: sy + 60, r: 1150, a: (.36 + pw * .2) * E.outC(prog(t, ts + .1, ts + .8)) });
  glow(ctx, sxp, sy, 90 + pw * 60, C.gold2, .6); sparkler(ctx, t, { x: sxp, y: sy, power: pw * E.outC(prog(t, ts + .1, ts + .6)), seed: 97, scale: 1 + g * .5 });
  ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(sxp, sy, 9 + g * 5, 0, TAU); ctx.fill();
  const gl = 'rgba(255,170,90,.55)';
  vtext(ctx, t, { i: 56, x: 1620, y: 230, size: 112, gap: 1.5, tEnd: 1e9, glow: gl, cols: ['わたしが、', ['わたしで', { dx: -1010 }], ['いるために', { dx: -1010, c: C.gold2 }]] });
  ctx.restore();
  FX.lb = 96 * E.outC(prog(t, ts, ts + .6)); FX.vig = .72; FX.bloom = .5; FX.grain = .085; FX.rgb += 1;
  FX.flash = Math.max(FX.flash, hit(t, ts - .03, .2) * .5, E.inC(prog(t, bar(100) - .25, bar(100))) * .6);
});

/* ============================================================
   END CARD  185.11 – 192.50   →  ぽとり
   ============================================================ */
scene(bar(100), 192.5, (ctx, t) => {
  const T0 = bar(100), a = t - T0, kp = kick(t), sn = snare(t), bp = beatPulse(t, .15), roll = E.inQ(prog(t, bar(102), 192.3)), h0 = hit(t, T0, .4);
  ctx.save(); cam(ctx, 1 + kp * .016 + roll * .07 + h0 * .05, Math.sin(t * 1.3) * .005, 900, 540);
  chorusBg(ctx, t, { cx: 560, cy: 560 });
  speedLines(ctx, 560, 520, 80, beatIdx(t, 2) + 3, 'rgba(230,0,126,.3)', 560, 240, 28);
  flames(ctx, t, { y: H + 60, h: 300 + roll * 420, seed: 5, speed: 1.5, colors: [C.purple2, C.mag, C.gold, C.gold2] });
  spr(ctx, 'front', { x: 540 + Math.sin(t * 2.2) * 8, y: 2060, h: 2100 * (1 + bp * .014 + h0 * .05), ol: [9, C.white], sh: [-36, 24, C.mag], rot: Math.sin(t * BEAT * 6.8) * .01 });
  embers(ctx, t, { n: 90, seed: 11, color: [C.gold2, '#fff', C.pink], size: 6, rise: 1100, alpha: .9 });
  ctx.save(); ctx.translate(1325, 760); ctx.rotate(-.035); ctx.fillStyle = 'rgba(8,6,12,.9)'; const kb = E.outE(prog(a, 0, .25)); ctx.fillRect(900 - 1560 * kb, -186, 1560 * kb, 372); ctx.fillStyle = C.gold; ctx.fillRect(900 - 1560 * kb, -200, 1560 * kb, 8); ctx.fillRect(900 - 1560 * kb, 192, 1560 * kb, 8); ctx.restore();
  logo(ctx, t, { x: 1325, y: 850, s: 190, t0: T0, dt: .07, shadow: C.purple2 });
  if (a > .7) label(ctx, 'わ た し は 、 わ た し の た め に 。', 1330, 916, { f: 'min', s: 40, c: C.paper, align: 'center', rot: -.035, a: prog(a, .7, 1.1) * .95 });
  if (a > .9) { const st = logoStar({ x: 1325, y: 850, s: 190 }); sparkler(ctx, t, { x: st[0], y: st[1], power: .9 + roll * 1.6 + sn * .4, seed: 9, scale: 1 + roll * 1.2 }); }
  ticker(ctx, 'Sparkliar ✦ わたしは、わたしのために ✦ ', 70, 96, t * 420, { c: C.gold2, rot: -.012 });
  ticker(ctx, '他の誰でもない ✦ わたしが、わたしでいるために ✦ ', 1016, 96, -t * 420 + 900, { c: C.pink, rot: -.012 });
  ctx.restore();
  shake(t, h0 * 26 + roll * 16 + sn * 5 * roll); FX.rgb += 2 + kp * 5 + h0 * 16 + roll * 10; FX.bloom = .3 + roll * .2; FX.vig = .42;
  FX.flash = Math.max(FX.flash, hit(t, T0, .2) * .95, hit(t, 192.28, .1) * .9 * (t >= 192.28 ? 1 : 0));
  if (t > 191.9) { FX.glitch = (t - 191.9) * 1.4; FX.gseed = 31; }
});
scene(192.5, 195, (ctx, t) => { // 最後のひとしずく
  const T0 = 192.5, cx = W / 2, sy = 380, floor = 760, tD = T0 + .32, fall = t - tD, tl = Math.sqrt((floor - sy) / 1250), landed = fall >= tl, after = landed ? fall - tl : 0;
  fill(ctx, '#040206');
  const by = fall < 0 ? sy + Math.sin(t * 41) * 1.6 : Math.min(floor, sy + 1250 * fall * fall), br = landed ? 15 * Math.max(0, 1 - after / .7) : 15;
  const fade = 1 - prog(t, 193.75, 194.0);
  ctx.save(); ctx.globalAlpha = fade;
  radial(ctx, cx, by, 600, `rgba(140,66,30,${(landed ? .3 * Math.max(0, 1 - after / .5) : .32).toFixed(3)})`, 'rgba(0,0,0,0)');
  if (fall < 0) { ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx + 30, -20); ctx.quadraticCurveTo(cx + 12, sy * .6, cx, sy - 8); ctx.stroke(); }
  if (br > .5) { glow(ctx, cx, by, br * 8, '#ff8a2c', .85); glow(ctx, cx, by, br * 3.2, '#fff0c0', 1); ctx.fillStyle = '#ffcf70'; ctx.beginPath(); ctx.arc(cx, by, br, 0, TAU); ctx.fill(); }
  if (landed) for (let n = 0; n < 3; n++) { const a = after - n * .16; if (a > 0 && a < 1.1) { const k = a / 1.1; ellRing(ctx, cx, floor + 6, 20 + E.outC(k) * 300, .2, `rgba(255,205,140,${(.7 * (1 - k)).toFixed(3)})`, 4 * (1 - k) + 1.2); } }
  ctx.restore();
  FX.flash = Math.max(FX.flash, hit(t, T0, .12) * .5); FX.vig = .7; FX.bloom = .5; FX.grain = .07 * fade; FX.lb = 96;
});
