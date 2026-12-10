'use strict';
/* ============================================================
   9:16 ショート版（1080×1920）   index.html?v
   「言い訳なんていらないから」→ サビ1 →「そう、わたしは Sparkliar」
   本編(16:9)の各カットを縦画面用に組み直したもの。時刻は本編と同じ曲時刻。
   文字は上〜中央（アプリのUIに隠れにくい y=290〜1520）、キャラクターは下半分に大きく置く。
   ============================================================ */
const VS = { t0: bar(18), tEnd: bar(37) + 1.5 };
const VLOGO = { x: W / 2 - 6, y: 700, s: 166 };

// ---- 言い訳なんていらないから ----
vscene(VS.t0, bar(20), (ctx, t) => {
  const kp = kick(t), riser = E.inQ(prog(t, bar(18), bar(20)));
  ctx.save(); cam(ctx, 1 + kp * .012 + riser * .05, 0);
  darkBg(ctx, t, { halfDir: 3, halfSize: 900 + riser * 800, halfA: .5 + riser * .4, stripeV: 60 + riser * 900, stripeA: .06 + riser * .1 });
  const tN = ct(10, 'な') - .07, tI = ct(10, 'い', 1) - .07;
  eyeBand(ctx, 'ex_prank', { x: W / 2, y: 1150, w: 1500, h: 450, skew: -50, zoom: 1180 + riser * 170, bg: C.purple2, border: C.mag, bw: 8, rot: .03, tint: [C.mag, .18, 'source-over'] });
  const b = block(ctx, t, { i: 10, x: 84, y: 330, lh: 1.06, anim: 'slam', tEnd: tI, rows: [
    [['言い訳', { f: 'dela', s: 290, c: C.white, sh: [12, 12, C.mag] }]],
    [['なんて', { f: 'zk', s: 150, c: C.gold2, ml: 3.0, k: 'pop' }]] ] });
  const sp = b.rows[0].spans[0], kx = prog(t, tN, tN + .18);
  if (kx > 0 && t < tI) { ctx.save(); ctx.strokeStyle = C.mag; ctx.lineWidth = 30; ctx.beginPath(); ctx.moveTo(sp.x - 20, sp.y + 20); ctx.lineTo(lerp(sp.x - 20, sp.x + sp.w + 20, sat(kx * 2)), lerp(sp.y + 20, sp.y + sp.h, sat(kx * 2))); if (kx > .5) { ctx.moveTo(sp.x + sp.w + 20, sp.y + 20); ctx.lineTo(lerp(sp.x + sp.w + 20, sp.x - 20, sat(kx * 2 - 1)), lerp(sp.y + 20, sp.y + sp.h, sat(kx * 2 - 1))); } ctx.stroke(); ctx.restore(); }
  if (t >= tI) {
    const tr = lerp(0, .1, E.inQ(prog(t, tI, bar(20)))), fl = (beatIdx(t, 4) % 2 === 0), on = riser > .45 && fl;
    const st = { f: 'dela', s: 200, c: on ? C.mag : C.white, tr, sh: [12, 12, on ? C.white : C.mag] };
    block(ctx, t, { i: 10, x: W / 2, y: 500 - riser * 30, align: 'c', lh: 1.04, anim: 'slam', scale: 1 + riser * .1, rows: [[['いらない', st]], [['から', st]]] });
  }
  shake(t, riser * 9); FX.rgb += riser * 9; FX.flash = Math.max(FX.flash, riser > .5 ? beatPulse(t, .06, 2) * .16 * riser : 0);
  ctx.restore();
  FX.vig = .5; FX.bloom = .26; FX.rgb += 2 + kp * 3;
});

// ---- ブレイク：火種と「わたしは」 ----
vscene(bar(20), bar(21), (ctx, t) => {
  fill(ctx, C.black);
  const k = prog(t, bar(20) + .1, bar(21)), cy = 1120;
  glow(ctx, W / 2, cy, 110 + k * 200, C.gold2, .5 * k); sparkler(ctx, t, { x: W / 2, y: cy, power: .3 + k * 1.1, seed: 2, scale: 1 + k * .7 });
  ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(W / 2, cy, 8 + k * 7, 0, TAU); ctx.fill();
  block(ctx, t, { i: 11, x: W / 2, y: 640, align: 'c', anim: 'soft', tEnd: bar(21), rows: [[['わたしは', { f: 'min', s: 170, c: C.paper, tr: .12 }]]] });
  FX.vig = .7; FX.bloom = .5; FX.grain = .08; FX.zoom = 1 + k * .04;
});

// ---- わたしはわたしのために／今日も勝手に命を燃やしましょう ----
vscene(bar(21), LY[13].start - .03, (ctx, t) => {
  const iA = 11, iB = 12, T0 = bar(21), kp = kick(t), bp = beatPulse(t, .15), CX = 560, CY = 1140;
  const tB = LY[iB].start - .02, tMoe = ct(iB, '燃') - .07, moe = prog(t, tMoe, tMoe + .5);
  ctx.save(); cam(ctx, 1 + kp * .02 + hit(t, T0, .3) * .06, Math.sin(t * 1.3) * .006);
  chorusBg(ctx, t, { cx: CX, cy: CY });
  speedLines(ctx, CX, CY - 40, 80, beatIdx(t, 2) + 5, 'rgba(230,0,126,.3)', 500, 240, 28);
  if (moe > 0) flames(ctx, t, { y: H + 40, h: 820 * E.outC(moe) * (1 + bp * .08), seed: 3, speed: 1.5, colors: [C.purple2, C.mag, C.gold, C.gold2] });
  const kin = E.outE(prog(t, T0, T0 + .3)), sc = (1 + bp * .014) * lerp(1.45, 1, kin);
  spr(ctx, 'front', { x: CX + Math.sin(t * 2.2) * 8, y: 2980, h: 2150 * sc, ol: [9, C.white], sh: [-30, 24, C.mag], rot: Math.sin(t * BEAT * 6.8) * .01, tint: moe > 0 ? [C.gold, .12 * moe, 'source-atop'] : null });
  embers(ctx, t, { n: 90, seed: 11, color: [C.gold2, '#fff', C.pink], size: 6, rise: 1900, alpha: .9 });
  if (t < tB) {
    block(ctx, t, { i: iA, x: 70, y: 300, lh: 1.02, anim: 'slam', tEnd: tB, rows: [
      [['わたしは', { f: 'dela', s: 132, c: C.white, sh: [9, 9, C.mag], t: 0 }]],
      [['わたしの', { f: 'dela', s: 204, c: C.mag, sh: [12, 12, C.white] }]],
      [['ために', { f: 'dela', s: 274, c: C.gold2, sh: [14, 14, C.ink], o: C.ink, ow: 20 }]] ] });
  } else {
    block(ctx, t, { i: iB, x: 64, y: 296, lh: 1.0, anim: 'slam', rows: [
      [['今日も', { f: 'dela', s: 110, c: C.white }], ['勝手に', { f: 'dela', s: 162, c: C.mag, ml: .1, sh: [9, 9, C.white] }]],
      [['命', { f: 'dela', s: 400, c: C.white, sh: [18, 18, C.mag], lhk: .88 }], ['を', { f: 'dela', s: 156, c: C.white, ml: .04 }]],
      [['燃やしましょう', { f: 'dela', s: 132, c: C.gold2, o: C.ink, ow: 18, sh: [10, 10, C.ink], k: 'drop' }]] ] });
    impact(ctx, t, ct(iB, '命') - .07, 270, 640, C.white, 900, .4);
    shake(t, hit(t, ct(iB, '命') - .07, .25) * 16 + moe * (2 + bp * 5));
  }
  ctx.restore();
  FX.flash = Math.max(FX.flash, hit(t, T0, .2) * .9); FX.rgb += 2 + kp * 5 + hit(t, T0, .3) * 16; shake(t, hit(t, T0, .3) * 26);
  FX.bloom = .3 + moe * .12; FX.vig = .42;
});

// ---- 「誰も頼んでない」だとか／「偽善者」だとか笑われたって ----
vscene(LY[13].start - .03, LY[15].start - .03, (ctx, t) => {
  const ts = LY[13].start, two = t >= LY[14].start - .03, kp = kick(t);
  ctx.save(); cam(ctx, 1 + kp * .012, 0);
  grad(ctx, '#2a2433', '#0c0a12'); halftone(ctx, C.grey, 3, 1200, .35); dotGrid(ctx, 'rgba(255,255,255,.05)', 60, 2);
  const sm = hit(t, ct(14, '笑') - .07, .3);
  spr(ctx, 'ex_smirk', { x: 556, y: H + 40, h: 1560 * (1 + sm * .06), ol: [12, C.white], sh: [-26, 20, C.mag], rot: .03 + Math.sin(t * 3) * .01 });
  // 外野の声（コメント）：顔にはかぶせない
  const boxes = [[300, 352, 470, 102, -.06, 0], [770, 300, 420, 92, .05, .36], [236, 1010, 400, 90, .07, .66], [852, 1040, 380, 86, -.04, .96], [330, 760, 400, 88, .03, 1.2], [800, 840, 380, 86, -.08, 1.34]];
  boxes.forEach((b, n) => { const a = t - (ts + b[5]); if (a < 0) return; const k = E.outB(sat(a / .22)); ctx.save(); ctx.globalAlpha = sat(a / .06) * (two ? lerp(1, .16, prog(t, LY[14].start - .03, LY[14].start + .15)) : 1); speechBox(ctx, b[0], b[1] + (1 - k) * 60, b[2] * k, b[3], b[4], '#e9e6ee', '#14101c', n % 2 ? 1 : -1);
    label(ctx, n % 3 === 2 ? '頼んでないけど？' : '誰も頼んでない', b[0], b[1] + b[3] * .17 + (1 - k) * 60, { f: 'zk', s: b[3] * .5, c: '#3a3542', align: 'center', rot: b[4] }); ctx.restore(); });
  if (!two) {
    block(ctx, t, { i: 13, x: 58, y: 440, lh: 1.15, fitW: 964, anim: 'slam', tEnd: LY[14].start - .03, rows: [
      [['「誰も頼んでない」', { f: 'dela', s: 112, c: C.white, bg: C.ink, pad: .05 }]], [['だとか', { f: 'dela', s: 124, c: C.mag, ml: 3.4, sh: [8, 8, C.white] }]] ] });
  } else {
    const tg = LY[14].start, hs = hit(t, ct(14, '者') - .07, .3), SX = 540, SY = 520;
    ctx.save(); ctx.translate(SX, SY); ctx.rotate(-.09);
    if (t >= tg) { ctx.fillStyle = 'rgba(12,10,18,.72)'; ctx.fillRect(-486, -160, 972, 320); ctx.strokeStyle = C.mag; ctx.lineWidth = 16; ctx.strokeRect(-486, -160, 972, 320); ctx.lineWidth = 5; ctx.strokeRect(-462, -136, 924, 272); }
    ctx.restore();
    block(ctx, t, { i: 14, x: SX, y: SY - 128, align: 'c', rot: -.09, fitW: 880, anim: 'slam', rows: [[['「偽善者」', { f: 'dela', s: 210, c: C.mag }]]] });
    block(ctx, t, { i: 14, x: 64, y: 716, lh: 1.05, anim: 'pop', rows: [[['「偽善者」', { s: 1, c: 'none' }]], [['だとか', { f: 'dela', s: 112, c: C.white, sh: [7, 7, C.ink] }]], [['笑われたって', { f: 'dela', s: 150, c: C.gold2, sh: [9, 9, C.ink], o: C.ink, ow: 16 }]]] });
    for (let n = 0; n < 16; n++) { const a = t - (ct(14, '笑') - .07 + n * .045); if (a < 0) continue; const k = E.outC(sat(a / .5)); label(ctx, n % 3 ? '笑' : 'w', 70 + rnd(81, n) * 900, 1000 - k * (140 + rnd(82, n) * 620), { f: n % 3 ? 'zk' : 'dot', s: 70 + rnd(83, n) * 90, c: n % 2 ? '#ffffff' : '#c9c4d2', o: C.ink, ow: 10, a: 1 - k * .5, rot: (rnd(84, n) - .5) * .6 }); }
    shake(t, hs * 16); impact(ctx, t, ct(14, '者') - .07, SX, SY, C.mag, 1000, .4);
  }
  ctx.restore(); FX.sat = .9; FX.rgb += 2 + kp * 3; FX.bloom = .2; FX.vig = .45; FX.flash = Math.max(FX.flash, hit(t, ts, .1) * .4);
});

// ---- むしろ嫌われものにだって／喜んでなってみせましょう ----
vscene(LY[15].start - .03, LY[17].start - .03, (ctx, t) => {
  const two = t >= LY[16].start - .03, kp = kick(t), bp = beatPulse(t, .15);
  ctx.save(); cam(ctx, 1 + kp * .014, 0);
  if (!two) {
    fill(ctx, C.mag); halftone(ctx, '#14101c', 3, 1500, .55); stripes(ctx, 'rgba(20,16,28,.10)', 100, t * 300, -.5, .5);
    const k = E.outE(prog(t, LY[15].start, LY[15].start + .25)), X = lerp(1500, 566, k), Y = 3000, HH = 2150;
    spr(ctx, 'front', { x: X, y: Y, h: HH, sil: C.ink, ol: [9, C.white] });
    // 影の中で光る目
    const f = FACE.front, s = SPR.front, kk = HH / s.h, ex = X + (f.ex - .5) * s.w * kk, ey = Y - (1 - f.ey) * s.h * kk;
    for (const dx of [-61, 69]) { glow(ctx, ex + dx, ey + 2, 70 + bp * 14, C.gold2, .95); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex + dx, ey + 2, 23, 14, -.15, 0, TAU); ctx.fill(); }
    block(ctx, t, { i: 15, x: 64, y: 300, lh: 1.04, anim: 'slam', tEnd: LY[16].start - .03, rows: [
      [['むしろ', { f: 'dela', s: 140, c: C.ink }]], [['嫌われもの', { f: 'dela', s: 186, c: C.ink, sh: [11, 11, C.white] }]], [['にだって', { f: 'dela', s: 140, c: C.white, sh: [9, 9, C.ink] }]] ] });
  } else {
    const ts = LY[16].start, h0 = hit(t, ts, .35);
    fill(ctx, C.gold); sunburst(ctx, 540, 1250, 30, t * .6, null, 'rgba(255,255,255,.28)'); halftone(ctx, '#8a6a10', 3, 1000, .6);
    spr(ctx, 'ex_prank', { x: 540, y: H + 40, h: 1480 * (1 + h0 * .12 + bp * .014), ol: [14, C.white], sh: [-30, 24, C.ink], rot: Math.sin(beatPos(t) * Math.PI) * .03 });
    block(ctx, t, { i: 16, x: 70, y: 300, anim: 'slam', rows: [[['喜んで', { f: 'dela', s: 270, c: C.mag, sh: [14, 14, C.ink], o: C.ink, ow: 24 }]]] });
    const tn = ct(16, 'な') - .07, kr = E.outE(prog(t, tn, tn + .2));
    if (kr > 0) { ctx.save(); ctx.translate(W / 2, 700); ctx.rotate(.025); ctx.fillStyle = C.ink; ctx.fillRect(-700 * kr, -66, 1400 * kr, 152); ctx.restore();
      block(ctx, t, { i: 16, x: 64, y: 646, rot: .025, anim: 'pop', rows: [[['喜んで', { s: 1, c: 'none' }]], [['なってみせましょう', { f: 'dela', s: 104, c: C.white, tr: .02, dy: -.02 }]]] }); }
    shake(t, h0 * 20); impact(ctx, t, ts, 540, 1250, C.white, 1300, .45);
  }
  ctx.restore(); FX.rgb += 2 + kp * 4; FX.flash = Math.max(FX.flash, hit(t, LY[15].start - .03, .12) * .6, hit(t, LY[16].start - .03, .14) * .8); FX.bloom = .22; FX.vig = .35;
});

// ---- わたしはわたしを盤上の駒にして ----
vscene(LY[17].start - .03, LY[18].start - .03, (ctx, t) => {
  const i = 17, ts = LY[i].start, tK = ct(i, '駒') - .07, hk = hit(t, tK, .35), bp = beatPulse(t, .15), KX = 470, HY = 900, FY = 1650;
  ctx.save(); cam(ctx, 1 + kick(t) * .012, 0);
  grad(ctx, '#1a0f2b', '#07050c');
  glow(ctx, KX, HY, 860, C.mag, .5 + hk * .4, 'lighter');
  ctx.fillStyle = C.mag; ctx.beginPath(); ctx.arc(KX, HY, 370 + bp * 14, 0, TAU); ctx.fill();
  checker(ctx, { hy: HY, cx: KX, f: 760, camH: 560, tile: 240, scroll: -(t - ts) * 520, c0: '#e6007e', c1: '#120a1c', fade: 'rgba(10,6,16,.9)', rows: 16, cols: 14 });
  const pw = [[-360, 1580, .95], [440, 1620, 1.05], [-270, 1300, .55], [300, 1280, .5], [-430, 1350, .62], [520, 1380, .68], [-140, 1160, .38], [160, 1150, .36]];
  pw.forEach((p, n) => { const a = prog(t, ts + n * .05, ts + n * .05 + .2); if (a > 0) { ctx.save(); ctx.globalAlpha = a; pawn(ctx, KX + p[0], p[1] + (1 - E.outB(a)) * 60, p[2] * 1.5, n % 2 ? '#0c0812' : '#f4eedd'); ctx.restore(); } });
  // 自分という駒
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.ellipse(KX, FY + 12, 270, 50, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = C.gold; ctx.beginPath(); ctx.ellipse(KX, FY, 250 + hk * 30, 42 + hk * 6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.ellipse(KX, FY - 6, 218, 33, 0, 0, TAU); ctx.fill();
  spr(ctx, 'front', { x: KX, y: FY + 10, h: 1120 * (1 + hk * .05 + bp * .008), ol: [8, C.white], sh: [-18, 10, C.mag] });
  if (hk > .01) { ctx.save(); ctx.globalAlpha = hk * .5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(KX - 60, 0); ctx.lineTo(KX + 60, 0); ctx.lineTo(KX + 360, FY + 10); ctx.lineTo(KX - 360, FY + 10); ctx.closePath(); ctx.globalCompositeOperation = 'lighter'; ctx.fill(); ctx.restore(); }
  block(ctx, t, { i, x: 64, y: 300, lh: 1.04, anim: 'slam', rows: [[['わたしは', { f: 'dela', s: 124, c: C.white, sh: [8, 8, C.ink] }]], [['わたしを', { f: 'dela', s: 124, c: C.pink, sh: [8, 8, C.ink] }]]] });
  block(ctx, t, { i, x: 968, y: 570, align: 'r', lh: 1.0, anim: 'slam', rows: [
    [['わたしはわたしを', { s: 1, c: 'none', a: 0 }]],
    [['盤上の', { f: 'dela', s: 118, c: C.white, sh: [8, 8, C.ink] }]],
    [['駒', { f: 'dela', s: 300, c: C.gold2, sh: [14, 14, C.ink], o: C.ink, ow: 20, lhk: .9 }]],
    [['にして', { f: 'dela', s: 110, c: C.white, sh: [8, 8, C.ink] }]] ] });
  impact(ctx, t, tK, KX, 1100, C.gold2, 1200, .5);
  ctx.restore(); shake(t, hk * 22); FX.rgb += 2 + hk * 14; FX.bloom = .34; FX.vig = .5;
});

// ---- 鋭い武器にして ----
vscene(LY[18].start - .03, LY[19].start - .03, (ctx, t) => {
  const i = 18, t1 = ct(i, '鋭') - .07, t2 = ct(i, '武') - .07, h1 = hit(t, t1, .3), h2 = hit(t, t2, .3);
  ctx.save(); cam(ctx, 1 + kick(t) * .012 + h2 * .04, -.02);
  fill(ctx, '#0a0710'); halftone(ctx, C.mag, 3, 1400, .5); stripes(ctx, 'rgba(255,255,255,.035)', 90, t * 400, -.6, .3);
  eyeBand(ctx, 'profile', { x: 580, y: lerp(1010, 790, E.outE(prog(t, t2 - .04, t2 + .2))) + (1 - E.outE(prog(t, t1, t1 + .25))) * -1100, w: 1400, h: 390, skew: 120, zoom: 960, bg: C.mag, half: '#8a004b', border: C.white, bw: 10, rot: -.12, flip: true });
  if (t >= t2) spr(ctx, 'horn', { x: 820, y: 2190, h: 1040 * (1 + h2 * .08), rot: .16, ol: [10, C.white], sh: [-24, 18, C.mag], ax: .5, ay: 1 });
  block(ctx, t, { i, x: 70, y: 300, anim: 'side', rows: [[['鋭い', { f: 'dela', s: 300, c: C.white, sk: -.32, sh: [14, 14, C.mag], tr: .04 }]]] });
  block(ctx, t, { i, x: 60, y: 1004, anim: 'slam', lh: .98, rows: [[['鋭い', { s: 1, c: 'none' }]], [['武器', { f: 'dela', s: 410, c: C.mag, sh: [18, 18, C.white], sk: -.12 }]], [['にして', { f: 'dela', s: 124, c: C.white, ml: .3, sh: [8, 8, C.ink], k: 'pop' }]]] });
  for (let n = 0; n < 3; n++) { const tt = t1 + n * .09; if (t > tt) star4(ctx, 720 + n * 110, 360 + n * 60, (64 - n * 13) * (hit(t, tt, .25) + .25 + .1 * Math.sin(t * 20 + n)), '#fff', t * 2 + n, .1); }
  slashLine(ctx, t, t1, W / 2, 760, -.5, '#fff', 2900, 34); slashLine(ctx, t, t2, W / 2, 1200, .62, C.pink, 2900, 40); slashLine(ctx, t, t2 + .12, W / 2, 1320, -.25, '#fff', 2900, 22);
  ctx.restore();
  halfShift(ctx, -.5, 70 * h1, W / 2, 760); halfShift(ctx, .62, -90 * h2, W / 2, 1200);
  shake(t, h1 * 18 + h2 * 26); FX.rgb += 3 + h1 * 12 + h2 * 16; FX.flash = Math.max(FX.flash, hit(t, t1, .1) * .7, hit(t, t2, .1) * .8); FX.bloom = .3; FX.vig = .5;
});

// ---- 鮮やかに使ってご覧にいれましょう ----
vscene(LY[19].start - .03, LY[20].start - .03, (ctx, t) => {
  const i = 19, ts = LY[i].start, cols = [C.mag, C.gold, C.mint, C.paper, C.mag, C.gold], CX = W / 2, CY = 1080;
  const nb = beatPos(t) / 2, n = Math.floor(nb), kb = frac(nb), n0 = Math.floor(beatPos(ts) / 2);
  const ci = ((n - n0) % cols.length + cols.length) % cols.length, prev = cols[(ci + cols.length - 1) % cols.length], cur = cols[ci];
  ctx.save(); cam(ctx, 1 + kick(t) * .016, Math.sin(t * 2) * .008);
  fill(ctx, prev); ctx.fillStyle = cur; ctx.beginPath(); ctx.arc(CX, CY, 1500 * E.outE(sat(kb * 2.2)), 0, TAU); ctx.fill();
  halftone(ctx, 'rgba(20,16,28,.28)', 3, 1000, 1); sunburst(ctx, CX, CY, 30, t * .5, null, 'rgba(255,255,255,.16)');
  for (let k = 0; k < 26; k++) { const a = t - (ts + k * .1); if (a < 0) continue; const kk = frac(a / 1.6 + rnd(71, k)); const x = CX + Math.cos(rnd(72, k) * TAU) * kk * 800, y = CY + Math.sin(rnd(72, k) * TAU) * kk * 1400; ctx.save(); ctx.translate(x, y); ctx.rotate(a * 3 + k); ctx.fillStyle = [C.mag, C.gold2, C.mint, C.ink, '#fff'][k % 5]; ctx.globalAlpha = 1 - kk; ctx.fillRect(-26, -10, 52, 20); ctx.restore(); }
  const bp = beatPulse(t, .15);
  spr(ctx, 'front', { x: 556, y: 3000, h: 2300 * (1 + bp * .02), ol: [10, C.white], sh: [-30, 22, C.ink], rot: Math.sin(beatPos(t) * Math.PI) * .02 });
  const pal = [C.mag, C.gold2, C.mint, '#fff'];
  block(ctx, t, { i, x: 60, y: 300, anim: 'spin', rows: [[['鮮やかに', { f: 'dela', s: 196, c: (gi) => pal[gi % 4], o: C.ink, ow: 24, sh: [12, 12, C.ink] }]]] });
  block(ctx, t, { i, x: W - 70, y: 520, align: 'r', anim: 'slam', rows: [[['鮮やかに', { s: 1, c: 'none' }]], [['使って', { f: 'dela', s: 196, c: C.white, o: C.ink, ow: 24, sh: [12, 12, C.ink] }]]] });
  const tg = ct(i, 'ご') - .07, kr = E.outE(prog(t, tg, tg + .25));
  if (kr > 0) { ctx.save(); ctx.translate(W / 2, 1450); ctx.rotate(-.035); ctx.fillStyle = C.ink; ctx.fillRect(-700 * kr, -74, 1400 * kr, 152); ctx.fillStyle = C.gold; ctx.fillRect(-700 * kr, -86, 1400 * kr, 8); ctx.fillRect(-700 * kr, 82, 1400 * kr, 8); ctx.restore();
    block(ctx, t, { i, x: W / 2, y: 1392, align: 'c', rot: -.035, fitW: 980, anim: 'pop', rows: [[['ご覧にいれましょう', { f: 'dela', s: 108, c: C.white, tr: .02 }]]] }); }
  ctx.restore(); FX.rgb += 2 + kick(t) * 4; FX.flash = Math.max(FX.flash, hit(t, ts, .12) * .5); FX.bloom = .2; FX.vig = .3;
});

// ---- そう、わたしは ----
vscene(LY[20].start - .03, LY[21].start - .05, (ctx, t) => {
  const i = 20, ts = LY[i].start, k = E.outC(prog(t, ts, ts + .5));
  fill(ctx, C.black); radial(ctx, W / 2, 900, 1000, 'rgba(75,44,120,.5)', 'rgba(0,0,0,0)');
  eyeBand(ctx, 'ex_smirk', { x: W / 2, y: 850, w: 2200 * k, h: 440, skew: 40, zoom: 1180 + (t - ts) * 40, bg: C.mag, half: '#8a004b', border: C.white, bw: 8, rot: -.03 });
  block(ctx, t, { i, x: W / 2, y: 1170, align: 'c', lh: 1.1, anim: 'pop', rows: [[['そう、', { f: 'min', s: 130, c: C.paper }]], [['わたしは', { f: 'dela', s: 214, c: C.white, sh: [10, 10, C.mag], k: 'slam' }]]] });
  FX.vig = .6; FX.bloom = .3; FX.rgb += 2;
});

// ---- Sparkliar：ロゴの一撃 → そのままエンドカード ----
vscene(LY[21].start - .05, VS.tEnd, (ctx, t) => {
  const t0 = LY[21].start - .05, a = t - t0, h = hit(t, t0, .4), bp = beatPulse(t, .15);
  fill(ctx, C.black); radial(ctx, W / 2, 1240, 1300, `rgba(230,0,126,${(.36 + h * .3).toFixed(3)})`, 'rgba(0,0,0,0)');
  if (a > 0) {
    sunburst(ctx, W / 2, 1240, 40, t * .15, null, 'rgba(230,0,126,.13)');
    burst(ctx, t, { t0, x: W / 2, y: 700, n: 110, seed: 7, speed: 2600, life: 1.2, color: [C.gold2, '#fff', C.pink], size: 6 });
    const kc = E.outB(prog(a, .04, .42));
    spr(ctx, 'front', { x: W / 2 + 14, y: 3090 + (1 - kc) * 900, h: 2150 * (1 + bp * .008), ol: [9, C.white], sh: [-30, 24, C.mag] });
  }
  lockup(ctx, t, { x: VLOGO.x, y: VLOGO.y, s: VLOGO.s, t0, dt: .085 });
  if (a > .8) { const st = logoStar(VLOGO); sparkler(ctx, t, { x: st[0], y: st[1], power: 1.1, seed: 9, scale: 1.05 }); }
  const kt = E.outE(prog(a, .7, 1.0));
  if (kt > 0) { ctx.save(); ctx.translate(W / 2, 842); ctx.rotate(-.045); ctx.globalAlpha = kt; ctx.fillStyle = C.ink; ctx.fillRect(-330 * kt, -34, 660 * kt, 68); ctx.restore();
    label(ctx, 'わ た し は 、 わ た し の た め に 。', W / 2, 856, { f: 'min', s: 34, c: C.paper, align: 'center', rot: -.045, a: prog(a, .8, 1.1) }); }
  shake(t, h * 24); FX.rgb += 2 + h * 18; FX.flash = Math.max(FX.flash, hit(t, t0, .14) * .9); FX.bloom = .38; FX.vig = .5;
  FX.dark = E.inQ(prog(t, VS.tEnd - .45, VS.tEnd - .05));
});

// ---- 曲名タグ（ロゴが出るまで） ----
vscene(VS.t0, LY[20].start - .03, (ctx, t) => {
  const a = prog(t, VS.t0 + .15, VS.t0 + .5); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a * .94; ctx.translate(58 - (1 - E.outE(a)) * 40, 208);
  ctx.fillStyle = 'rgba(20,16,28,.82)'; rrect(ctx, 0, 0, 404, 60, 30); ctx.fill();
  star4(ctx, 34, 30, 17 + 3 * Math.sin(t * 6), C.gold2, t * .8, .2);
  label(ctx, 'Sparkliar', 62, 43, { f: 'dela', s: 33, c: C.white });
  label(ctx, 'MUSIC VIDEO', 262, 42, { f: 'bebas', s: 30, c: C.pink, tr: .06 });
  ctx.restore();
}, 10);
