'use strict';
/* ============ helpers for chorus / verse2 ============ */
function chorusBg(ctx, t, o = {}) {
  const kp = kick(t);
  fill(ctx, o.base || '#0d0814');
  sunburst(ctx, o.cx ?? W / 2, o.cy ?? H * .55, o.n || 32, t * (o.rv ?? .25), null, o.ray || 'rgba(86,48,140,.55)');
  if (o.half !== false) halftone(ctx, o.half || C.mag, 3, 720, (o.halfA ?? .75) * (.7 + .3 * kp));
  if (o.half2 !== false) halftone(ctx, o.half2 || C.purple2, 2, 520, .6);
}
function speechBox(ctx, x, y, w, h, rot, fillc, strokec, tail = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = fillc; ctx.strokeStyle = strokec; ctx.lineWidth = 6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-w / 2 + 18, -h / 2); ctx.lineTo(w / 2 - 18, -h / 2); ctx.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + 18); ctx.lineTo(w / 2, h / 2 - 18); ctx.quadraticCurveTo(w / 2, h / 2, w / 2 - 18, h / 2);
  ctx.lineTo(tail * w * .18 + 34, h / 2); ctx.lineTo(tail * w * .22, h / 2 + 40); ctx.lineTo(tail * w * .18 - 20, h / 2);
  ctx.lineTo(-w / 2 + 18, h / 2); ctx.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - 18); ctx.lineTo(-w / 2, -h / 2 + 18); ctx.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + 18, -h / 2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}
function halfShift(ctx, ang, dist, cx = W / 2, cy = H / 2) { // 画面を直線で切って片側をずらす
  if (Math.abs(dist) < .5) return;
  tctx.globalCompositeOperation = 'copy'; tctx.drawImage(SC, 0, 0); tctx.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, R = 3000;
  ctx.beginPath(); ctx.moveTo(cx - dx * R, cy - dy * R); ctx.lineTo(cx + dx * R, cy + dy * R); ctx.lineTo(cx + dx * R + nx * R, cy + dy * R + ny * R); ctx.lineTo(cx - dx * R + nx * R, cy - dy * R + ny * R); ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.drawImage(TMP, dx * dist, dy * dist); ctx.restore();
}
function slashLine(ctx, t, t0, cx, cy, ang, color = '#fff', len = 2600, lw = 26) {
  const k = prog(t, t0, t0 + .09); if (k <= 0) return; const a = 1 - prog(t, t0 + .12, t0 + .5);
  if (a <= 0) return; ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.globalAlpha = a; ctx.fillStyle = color;
  const x1 = lerp(-len / 2, len / 2, E.outC(k)); ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(x1, -lw / 2 * (1 - prog(t, t0 + .1, t0 + .5))); ctx.lineTo(x1 + 60, 0); ctx.lineTo(x1, lw / 2 * (1 - prog(t, t0 + .1, t0 + .5))); ctx.closePath(); ctx.fill(); ctx.restore();
}
function ticker(ctx, str, y, h, off, o = {}) {
  ctx.save(); ctx.fillStyle = o.bg || C.ink; ctx.translate(0, y); if (o.rot) { ctx.translate(W / 2, 0); ctx.rotate(o.rot); ctx.translate(-W / 2, 0); }
  ctx.fillRect(-200, -h / 2, W + 400, h);
  const fk = o.f || 'dela', size = h * .62; ctx.font = fontStr(fk, size); ctx.textBaseline = 'alphabetic'; ctx.fillStyle = o.c || C.gold2;
  const w = ctx.measureText(str).width; let x = -(((off % w) + w) % w) - 200;
  for (; x < W + 200; x += w) ctx.fillText(str, x, size * .36);
  ctx.restore();
}
function hudBg(ctx, t, o = {}) {
  grad(ctx, o.c0 || '#150d22', '#07050c');
  ctx.save(); ctx.strokeStyle = 'rgba(120,80,200,.16)'; ctx.lineWidth = 2; ctx.beginPath();
  const off = (t * 40) % 96; for (let x = -off; x < W; x += 96) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = 0; y < H; y += 96) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke(); ctx.restore();
  hudCorners(ctx, 40, 40, W - 80, H - 80, 60, 'rgba(255,95,176,.7)', 5);
  ruler(ctx, 60, 44, W - 120, t * 260, 'rgba(212,175,55,.75)', true, 22);
  label(ctx, o.tag || 'MEASURE.SYS', 70, H - 62, { f: 'dot', s: 30, c: 'rgba(255,95,176,.9)' });
  label(ctx, 'REC ' + (t).toFixed(2), W - 290, H - 62, { f: 'dot', s: 30, c: 'rgba(247,223,126,.9)' });
  if (Math.floor(t * 2) % 2) { ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(W - 310, H - 72, 9, 0, TAU); ctx.fill(); }
}
function hazard(ctx, y, h, off) { ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, h); ctx.clip(); ctx.fillStyle = C.gold; ctx.fillRect(0, y, W, h); ctx.fillStyle = C.ink; for (let x = -200 + (off % 80); x < W + 200; x += 80) { ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + 40, y + h); ctx.lineTo(x + 40 + h, y); ctx.lineTo(x + h, y); ctx.closePath(); ctx.fill(); } ctx.restore(); }

/* ============================================================
   CHORUS 1   39.27 – 66.96   （サビ1）
   variant: 0 = 1回目, 1 = ラストサビ2（色反転・最大出力）
   ============================================================ */
function chorusA(ctx, t, iA, iB, v) { // 「わたしはわたしのために／今日も勝手に命を燃やしましょう」
  const T0 = v.T0, kp = kick(t), bp = beatPulse(t, .15), hot = v.hot, gold = v.gold;
  const tB = LY[iB].start - .02, tMoe = ct(iB, '燃') - .07, moe = prog(t, tMoe, tMoe + .5);
  ctx.save(); cam(ctx, 1 + kp * .02 + hit(t, T0, .3) * .06, Math.sin(t * 1.3) * .006);
  if (gold) { fill(ctx, C.gold2); sunburst(ctx, 1380, 560, 36, t * .4, null, 'rgba(255,255,255,.42)'); halftone(ctx, '#c8961e', 3, 760, .8); halftone(ctx, '#ffffff', 2, 420, .6); }
  else if (hot) { fill(ctx, C.mag); sunburst(ctx, 1380, 560, 36, t * .4, null, 'rgba(255,255,255,.14)'); halftone(ctx, '#8a004b', 3, 760, .8); halftone(ctx, '#ffd0e8', 2, 420, .5); }
  else chorusBg(ctx, t, { cx: 1380, cy: 560 });
  speedLines(ctx, 1380, 520, 80, beatIdx(t, 2) + 5, gold ? 'rgba(230,0,126,.32)' : hot ? 'rgba(20,16,28,.28)' : 'rgba(230,0,126,.3)', 560, 240, 28);
  // 炎
  if (moe > 0) flames(ctx, t, { y: H + 40, h: 560 * E.outC(moe) * (1 + bp * .08), seed: 3, speed: 1.5, colors: gold ? ['#8a004b', C.mag, C.pink, '#ffffff'] : hot ? [C.ink, '#3a0f2a', C.gold, C.gold2] : [C.purple2, C.mag, C.gold, C.gold2] });
  // キャラクター
  const kin = E.outE(prog(t, T0, T0 + .3)), sc = (1 + bp * .014) * lerp(1.5, 1, kin);
  spr(ctx, 'front', { x: 1500 + Math.sin(t * 2.2) * 8, y: 2140, h: 2100 * sc, ol: [9, C.white], sh: [-36, 24, gold ? C.mag : hot ? C.ink : C.mag], rot: Math.sin(t * BEAT * 6.8) * .01, tint: moe > 0 ? [gold ? C.mag : C.gold, .12 * moe, 'source-atop'] : null });
  embers(ctx, t, { n: 80, seed: 11, color: gold ? ['#fff', C.mag, C.ink] : [C.gold2, '#fff', hot ? C.ink : C.pink], size: 6, rise: 1100, alpha: .9, mode: gold ? 'source-over' : 'lighter' });
  const cMain = hot ? C.ink : C.white, cSub = gold ? C.mag : hot ? C.white : C.mag, cAcc = gold ? C.white : C.gold2, shd = hot ? C.white : C.mag, shs = gold ? C.ink : hot ? C.ink : C.white;
  if (t < tB) {
    block(ctx, t, { i: iA, x: 110, y: 110, lh: 1.02, anim: 'slam', tEnd: tB, rows: [
      [['わたしは', { f: 'dela', s: 150, c: cMain, sh: [9, 9, shd], t: v.tPre }]],
      [['わたしの', { f: 'dela', s: 230, c: cSub, sh: [12, 12, shs] }]],
      [['ために', { f: 'dela', s: 300, c: cAcc, sh: [14, 14, C.ink], o: C.ink, ow: 20 }]] ] });
  } else {
    block(ctx, t, { i: iB, x: 100, y: 70, lh: 1.0, anim: 'slam', rows: [
      [['今日も', { f: 'dela', s: 120, c: cMain }], ['勝手に', { f: 'dela', s: 176, c: cSub, ml: .1, sh: [9, 9, shs] }]],
      [['命', { f: 'dela', s: 440, c: cMain, sh: [18, 18, gold ? C.mag : hot ? C.gold : C.mag], lhk: .88 }], ['を', { f: 'dela', s: 170, c: cMain, ml: .04 }]],
      [['燃やしましょう', { f: 'dela', s: 172, c: cAcc, o: C.ink, ow: 18, sh: [10, 10, C.ink], k: 'drop' }]] ] });
    impact(ctx, t, ct(iB, '命') - .07, 320, 480, hot ? C.ink : C.white, 800, .4);
    shake(t, hit(t, ct(iB, '命') - .07, .25) * 16 + moe * (2 + bp * 5));
  }
  ctx.restore();
  FX.flash = Math.max(FX.flash, hit(t, T0, .2) * .9); FX.rgb += 2 + kp * 5 + hit(t, T0, .3) * 16; shake(t, hit(t, T0, .3) * 26);
  FX.bloom = .3 + moe * .12; FX.vig = .42;
}
function chorusKoma(ctx, t, i, v) { // 「わたしはわたしを盤上の駒にして」
  const ts = LY[i].start, tK = ct(i, '駒') - .07, hk = hit(t, tK, .35), bp = beatPulse(t, .15), hot = v.hot;
  ctx.save(); cam(ctx, 1 + kick(t) * .012, 0);
  grad(ctx, hot ? '#3d0a2b' : '#1a0f2b', hot ? '#10060f' : '#07050c');
  glow(ctx, W / 2, 470, 760, hot ? C.gold : C.mag, .5 + hk * .4, 'lighter');
  ctx.fillStyle = hot ? C.gold : C.mag; ctx.beginPath(); ctx.arc(W / 2, 470, 330 + bp * 14, 0, TAU); ctx.fill();
  checker(ctx, { hy: 470, f: 760, camH: 330, tile: 240, scroll: -(t - ts) * 520, c0: hot ? '#f7df7e' : '#e6007e', c1: '#120a1c', fade: 'rgba(10,6,16,.9)', rows: 16, cols: 14 });
  // 他の駒たち
  const pw = [[-640, 900, .9], [660, 930, 1.0], [-360, 700, .55], [390, 690, .5], [-900, 720, .6], [930, 760, .66], [-170, 640, .38], [200, 630, .36]];
  pw.forEach((p, n) => { const a = prog(t, ts + n * .05, ts + n * .05 + .2); if (a > 0) { ctx.save(); ctx.globalAlpha = a; pawn(ctx, W / 2 + p[0], p[1] + (1 - E.outB(a)) * 60, p[2] * 1.5, n % 2 ? '#0c0812' : '#f4eedd'); ctx.restore(); } });
  // 自分という駒
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.ellipse(W / 2, 1012, 250, 46, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = C.gold; ctx.beginPath(); ctx.ellipse(W / 2, 1000, 230 + hk * 30, 38 + hk * 6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.ellipse(W / 2, 994, 200, 30, 0, 0, TAU); ctx.fill();
  spr(ctx, 'front', { x: W / 2, y: 1010, h: 930 * (1 + hk * .05 + bp * .008), ol: [8, C.white], sh: [-18, 10, hot ? C.gold : C.mag] });
  if (hk > .01) { ctx.save(); ctx.globalAlpha = hk * .5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(W / 2 - 60, 0); ctx.lineTo(W / 2 + 60, 0); ctx.lineTo(W / 2 + 330, 1010); ctx.lineTo(W / 2 - 330, 1010); ctx.closePath(); ctx.globalCompositeOperation = 'lighter'; ctx.fill(); ctx.restore(); }
  block(ctx, t, { i, x: 90, y: 80, lh: 1.04, anim: 'slam', rows: [[['わたしは', { f: 'dela', s: 150, c: C.white, sh: [9, 9, C.ink] }]], [['わたしを', { f: 'dela', s: 150, c: hot ? C.gold2 : C.pink, sh: [9, 9, C.ink] }]]] });
  // rows are matched in order, so re-run with a cursor past the first block
  block(ctx, t, { i, x: W - 90, y: 70, align: 'r', lh: 1.0, anim: 'slam', rows: [
    [['わたしはわたしを', { s: 1, c: 'none', a: 0 }]],
    [['盤上の', { f: 'dela', s: 170, c: C.white, sh: [9, 9, C.ink] }]],
    [['駒', { f: 'dela', s: 380, c: C.gold2, sh: [16, 16, C.ink], o: C.ink, ow: 22, lhk: .9 }]],
    [['にして', { f: 'dela', s: 140, c: C.white, sh: [9, 9, C.ink] }]] ] });
  impact(ctx, t, tK, W / 2, 620, C.gold2, 1100, .5);
  ctx.restore(); shake(t, hk * 22); FX.rgb += 2 + hk * 14; FX.bloom = .34; FX.vig = .5;
}
function chorusBuki(ctx, t, i, v) { // 「鋭い武器にして」
  const t1 = ct(i, '鋭') - .07, t2 = ct(i, '武') - .07, t3 = ct(i, 'に') - .07, hot = v.hot;
  const h1 = hit(t, t1, .3), h2 = hit(t, t2, .3);
  ctx.save(); cam(ctx, 1 + kick(t) * .012 + h2 * .04, -.02);
  fill(ctx, hot ? '#16060f' : '#0a0710'); halftone(ctx, hot ? C.gold : C.mag, 0, 900, .5); stripes(ctx, 'rgba(255,255,255,.035)', 90, t * 400, -.6, .3);
  // 鋭い眼
  eyeBand(ctx, 'profile', { x: 1330, y: 330 + (1 - E.outE(prog(t, t1, t1 + .25))) * -500, w: 1500, h: 300, skew: 150, zoom: 900, bg: hot ? C.gold : C.mag, half: hot ? '#8a6a10' : '#8a004b', border: C.white, bw: 10, rot: -.12, flip: true });
  if (t >= t2) spr(ctx, 'horn', { x: 1610, y: 1150, h: 930 * (1 + h2 * .08), rot: .2, ol: [10, C.white], sh: [-24, 18, hot ? C.gold : C.mag], ax: .5, ay: 1 });
  block(ctx, t, { i, x: 100, y: 130, anim: 'side', rows: [[['鋭い', { f: 'dela', s: 330, c: C.white, sk: -.32, sh: [14, 14, hot ? C.gold : C.mag], tr: .04 }]]] });
  block(ctx, t, { i, x: 150, y: 480, anim: 'slam', lh: 1.0, rows: [[['鋭い', { s: 1, c: 'none' }]], [['武器', { f: 'dela', s: 470, c: hot ? C.gold2 : C.mag, sh: [18, 18, C.white], sk: -.12 }], ['にして', { f: 'dela', s: 150, c: C.white, ml: .1, k: 'pop' }]]] });
  for (let n = 0; n < 3; n++) { const tt = t1 + n * .09; if (t > tt) star4(ctx, 1150 + n * 240, 230 + n * 40, (70 - n * 14) * (hit(t, tt, .25) + .25 + .1 * Math.sin(t * 20 + n)), '#fff', t * 2 + n, .1); }
  slashLine(ctx, t, t1, W / 2, H / 2, -.42, '#fff', 2800, 34); slashLine(ctx, t, t2, W / 2, H / 2, .5, hot ? C.gold2 : C.pink, 2800, 40); slashLine(ctx, t, t2 + .12, W / 2, H / 2 + 80, -.18, '#fff', 2800, 22);
  ctx.restore();
  halfShift(ctx, -.42, 70 * h1); halfShift(ctx, .5, -90 * h2);
  shake(t, h1 * 18 + h2 * 26); FX.rgb += 3 + h1 * 12 + h2 * 16; FX.flash = Math.max(FX.flash, hit(t, t1, .1) * .7, hit(t, t2, .1) * .8); FX.bloom = .3; FX.vig = .5;
}
function chorusAzayaka(ctx, t, i, v) { // 「鮮やかに使ってご覧にいれましょう」
  const ts = LY[i].start, cols = [C.mag, C.gold, C.mint, C.paper, C.mag, C.gold], hot = v.hot;
  const nb = beatPos(t) / 2, n = Math.floor(nb), kb = frac(nb), n0 = Math.floor(beatPos(ts) / 2);
  const ci = ((n - n0) % cols.length + cols.length) % cols.length, prev = cols[(ci + cols.length - 1) % cols.length], cur = cols[ci];
  ctx.save(); cam(ctx, 1 + kick(t) * .016, Math.sin(t * 2) * .008);
  fill(ctx, prev); ctx.fillStyle = cur; ctx.beginPath(); ctx.arc(W / 2 + 120, 560, 1500 * E.outE(sat(kb * 2.2)), 0, TAU); ctx.fill();
  halftone(ctx, 'rgba(20,16,28,.28)', 3, 620, 1); sunburst(ctx, W / 2 + 120, 560, 30, t * .5, null, 'rgba(255,255,255,.16)');
  // 色の破片
  for (let k = 0; k < 26; k++) { const a = t - (ts + k * .1); if (a < 0) continue; const kk = frac(a / 1.6 + rnd(71, k)); const x = W / 2 + 120 + Math.cos(rnd(72, k) * TAU) * kk * 1300, y = 560 + Math.sin(rnd(72, k) * TAU) * kk * 900; ctx.save(); ctx.translate(x, y); ctx.rotate(a * 3 + k); ctx.fillStyle = [C.mag, C.gold2, C.mint, C.ink, '#fff'][k % 5]; ctx.globalAlpha = 1 - kk; ctx.fillRect(-26, -10, 52, 20); ctx.restore(); }
  const bp = beatPulse(t, .15);
  spr(ctx, 'front', { x: W / 2 + 130, y: 1700, h: 1950 * (1 + bp * .02), ol: [10, C.white], sh: [-30, 22, C.ink], rot: Math.sin(beatPos(t) * Math.PI) * .025 });
  const pal = [C.mag, C.gold2, C.mint, '#fff'];
  block(ctx, t, { i, x: 70, y: 70, anim: 'spin', rows: [[['鮮やかに', { f: 'dela', s: 210, c: (gi) => pal[gi % 4], o: C.ink, ow: 24, sh: [12, 12, C.ink] }]]] });
  block(ctx, t, { i, x: W - 80, y: 330, align: 'r', anim: 'slam', rows: [[['鮮やかに', { s: 1, c: 'none' }]], [['使って', { f: 'dela', s: 210, c: C.white, o: C.ink, ow: 24, sh: [12, 12, C.ink] }]]] });
  const tg = ct(i, 'ご') - .07, kr = E.outE(prog(t, tg, tg + .25));
  if (kr > 0) { ctx.save(); ctx.translate(W / 2, 930); ctx.rotate(-.035); ctx.fillStyle = C.ink; ctx.fillRect(-1100 * kr, -90, 2200 * kr, 180); ctx.fillStyle = C.gold; ctx.fillRect(-1100 * kr, -102, 2200 * kr, 8); ctx.fillRect(-1100 * kr, 94, 2200 * kr, 8); ctx.restore();
    block(ctx, t, { i, x: W / 2, y: 846, align: 'c', rot: -.035, anim: 'pop', rows: [[['ご覧にいれましょう', { f: 'dela', s: 150, c: C.white, tr: .02 }]]] }); }
  ctx.restore(); FX.rgb += 2 + kick(t) * 4; FX.flash = Math.max(FX.flash, hit(t, ts, .12) * .5); FX.bloom = .2; FX.vig = .3;
}
function chorusSou(ctx, t, i, v) { // 「そう、わたしは」
  const ts = LY[i].start, k = E.outC(prog(t, ts, ts + .5));
  fill(ctx, C.black); radial(ctx, W / 2, 500, 900, 'rgba(75,44,120,.5)', 'rgba(0,0,0,0)');
  eyeBand(ctx, 'ex_smirk', { x: W / 2, y: 430, w: 2200 * k, h: 360, skew: 60, zoom: 1000 + (t - ts) * 40, bg: v.hot ? C.gold : C.mag, half: v.hot ? '#8a6a10' : '#8a004b', border: C.white, bw: 8, rot: -.03 });
  block(ctx, t, { i, x: W / 2, y: 720, align: 'c', anim: 'pop', rows: [[['そう、', { f: 'min', s: 140, c: C.paper }], ['わたしは', { f: 'dela', s: 190, c: C.white, ml: .15, sh: [10, 10, v.hot ? C.gold : C.mag], k: 'slam' }]]] });
  FX.vig = .6; FX.bloom = .3; FX.rgb += 2;
}
function titleHit(ctx, t, t0, o = {}) { // 「Sparkliar」ロゴの一撃
  const a = t - t0, h = hit(t, t0, .4);
  fill(ctx, C.black); radial(ctx, W / 2, 540, 1000, `rgba(230,0,126,${(.28 + h * .3).toFixed(3)})`, 'rgba(0,0,0,0)');
  if (a > 0) { sunburst(ctx, W / 2, 540, 40, t * .15, null, 'rgba(230,0,126,.10)'); burst(ctx, t, { t0, x: W / 2, y: 520, n: 90, seed: o.seed || 7, speed: 2600, life: 1.1, color: [C.gold2, '#fff', C.pink], size: 6 }); }
  logo(ctx, t, { x: W / 2 + 6, y: 612, s: 300, t0, dt: .085 });
  if (a > .8) { const st = logoStar({ x: W / 2 + 6, y: 612, s: 300 }); sparkler(ctx, t, { x: st[0], y: st[1], power: 1.1, seed: 9, scale: 1.1 }); }
  if (a > .5) label(ctx, 'わ た し は 、 わ た し の た め に 。', W / 2, 838, { f: 'min', s: 40, c: C.paper, align: 'center', a: prog(a, .5, .9) * .9 });
  shake(t, h * 24); FX.rgb += 2 + h * 18; FX.flash = Math.max(FX.flash, hit(t, t0, .14) * .9); FX.bloom = .42; FX.vig = .55;
}

const CH1 = { T0: bar(21), tPre: 0, hot: false };
scene(bar(21), LY[13].start - .03, (ctx, t) => chorusA(ctx, t, 11, 12, CH1));
// 「誰も頼んでない」だとか／「偽善者」だとか笑われたって
scene(LY[13].start - .03, LY[15].start - .03, (ctx, t) => {
  const ts = LY[13].start, two = t >= LY[14].start - .03, kp = kick(t);
  ctx.save(); cam(ctx, 1 + kp * .012, 0);
  grad(ctx, '#2a2433', '#0c0a12'); halftone(ctx, C.grey, 3, 700, .35); dotGrid(ctx, 'rgba(255,255,255,.05)', 60, 2);
  // 外野の声（コメント）
  const boxes = [[330, 250, 560, 120, -.06, 0], [1040, 170, 500, 108, .05, .36], [250, 820, 520, 112, .07, .66], [930, 900, 470, 100, -.04, .96], [640, 520, 430, 96, .03, 1.2], [1250, 520, 420, 94, -.08, 1.34]];
  boxes.forEach((b, n) => { const a = t - (ts + b[5]); if (a < 0) return; const k = E.outB(sat(a / .22)); ctx.save(); ctx.globalAlpha = sat(a / .06) * (two ? .45 : 1); speechBox(ctx, b[0], b[1] + (1 - k) * 60, b[2] * k, b[3], b[4], '#e9e6ee', '#14101c', n % 2 ? 1 : -1);
    label(ctx, n % 3 === 2 ? '頼んでないけど？' : '誰も頼んでない', b[0], b[1] + b[3] * .17 + (1 - k) * 60, { f: 'zk', s: b[3] * .5, c: '#3a3542', align: 'center', rot: b[4] }); ctx.restore(); });
  const sm = hit(t, ct(14, '笑') - .07, .3);
  spr(ctx, 'ex_smirk', { x: 1540, y: H + 200, h: 1180 * (1 + sm * .06), ol: [12, C.white], sh: [-26, 20, C.mag], rot: .03 + Math.sin(t * 3) * .01 });
  if (!two) {
    block(ctx, t, { i: 13, x: 90, y: 360, lh: 1.15, anim: 'slam', tEnd: LY[14].start - .03, rows: [
      [['「誰も頼んでない」', { f: 'dela', s: 150, c: C.white, bg: C.ink, pad: .05 }]], [['だとか', { f: 'dela', s: 130, c: C.mag, ml: 2.6, sh: [8, 8, C.white] }]] ] });
  } else {
    const tg = LY[14].start, hs = hit(t, ct(14, '者') - .07, .3);
    ctx.save(); ctx.translate(560, 380); ctx.rotate(-.09); const ks = prog(t, tg, tg + .08);
    if (ks > 0) { ctx.strokeStyle = C.mag; ctx.lineWidth = 16; ctx.strokeRect(-470, -190, 940, 380); ctx.lineWidth = 5; ctx.strokeRect(-446, -166, 892, 332); }
    ctx.restore();
    block(ctx, t, { i: 14, x: 560, y: 215, align: 'c', rot: -.09, anim: 'slam', rows: [[['「偽善者」', { f: 'dela', s: 250, c: C.mag }]]] });
    block(ctx, t, { i: 14, x: 100, y: 650, lh: 1.05, anim: 'pop', rows: [[['「偽善者」', { s: 1, c: 'none' }]], [['だとか', { f: 'dela', s: 120, c: C.white }], ['笑われたって', { f: 'dela', s: 170, c: C.gold2, ml: .12, sh: [9, 9, C.ink], o: C.ink, ow: 16 }]]] });
    for (let n = 0; n < 16; n++) { const a = t - (ct(14, '笑') - .07 + n * .045); if (a < 0) continue; const k = E.outC(sat(a / .5)); label(ctx, n % 3 ? '笑' : 'w', 120 + rnd(81, n) * 1000, 640 - k * (120 + rnd(82, n) * 360), { f: n % 3 ? 'zk' : 'dot', s: 70 + rnd(83, n) * 90, c: n % 2 ? '#ffffff' : '#c9c4d2', o: C.ink, ow: 10, a: 1 - k * .5, rot: (rnd(84, n) - .5) * .6 }); }
    shake(t, hs * 16); impact(ctx, t, ct(14, '者') - .07, 560, 380, C.mag, 900, .4);
  }
  ctx.restore(); FX.sat = .9; FX.rgb += 2 + kp * 3; FX.bloom = .2; FX.vig = .45; FX.flash = Math.max(FX.flash, hit(t, ts, .1) * .4);
});
// むしろ嫌われものにだって／喜んでなってみせましょう
scene(LY[15].start - .03, LY[17].start - .03, (ctx, t) => {
  const two = t >= LY[16].start - .03, kp = kick(t), bp = beatPulse(t, .15);
  ctx.save(); cam(ctx, 1 + kp * .014, 0);
  if (!two) {
    fill(ctx, C.mag); halftone(ctx, '#14101c', 1, 1000, .55); stripes(ctx, 'rgba(20,16,28,.10)', 100, t * 300, -.5, .5);
    const k = E.outE(prog(t, LY[15].start, LY[15].start + .25));
    spr(ctx, 'front', { x: lerp(2400, 1430, k), y: 1790, h: 1750, sil: C.ink, ol: [9, C.white] });
    // 影の中で光る目
    const f = FACE.front, s = SPR.front, kk = 1750 / s.h; const ex = lerp(2400, 1430, k) + (f.ex - .5) * s.w * kk, ey = 1790 - (1 - f.ey) * s.h * kk;
    for (const dx of [-50, 56]) { glow(ctx, ex + dx, ey + 2, 56 + bp * 12, C.gold2, .95); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex + dx, ey + 2, 19, 11, -.15, 0, TAU); ctx.fill(); }
    block(ctx, t, { i: 15, x: 100, y: 150, lh: 1.04, anim: 'slam', tEnd: LY[16].start - .03, rows: [
      [['むしろ', { f: 'dela', s: 150, c: C.ink }]], [['嫌われもの', { f: 'dela', s: 230, c: C.ink, sh: [12, 12, C.white] }]], [['にだって', { f: 'dela', s: 150, c: C.white, sh: [9, 9, C.ink] }]] ] });
  } else {
    const ts = LY[16].start, h0 = hit(t, ts, .35);
    fill(ctx, C.gold); sunburst(ctx, 1240, 600, 30, t * .6, null, 'rgba(255,255,255,.28)'); halftone(ctx, '#8a6a10', 3, 620, .6);
    spr(ctx, 'ex_prank', { x: 1250, y: H + 90, h: 1330 * (1 + h0 * .12 + bp * .014), ol: [14, C.white], sh: [-30, 24, C.ink], rot: Math.sin(beatPos(t) * Math.PI) * .03 });
    block(ctx, t, { i: 16, x: 80, y: 90, anim: 'slam', rows: [[['喜んで', { f: 'dela', s: 280, c: C.mag, sh: [14, 14, C.ink], o: C.ink, ow: 24 }]]] });
    const tn = ct(16, 'な') - .07, kr = E.outE(prog(t, tn, tn + .2));
    if (kr > 0) { ctx.save(); ctx.translate(W / 2, 990); ctx.rotate(.025); ctx.fillStyle = C.ink; ctx.fillRect(-1100 * kr, -76, 2200 * kr, 190); ctx.restore();
      block(ctx, t, { i: 16, x: 90, y: 918, rot: .025, anim: 'pop', rows: [[['喜んで', { s: 1, c: 'none' }]], [['なってみせましょう', { f: 'dela', s: 140, c: C.white, tr: .02, dy: -.02 }]]] }); }
    shake(t, h0 * 20); impact(ctx, t, ts, 1250, 560, C.white, 1200, .45);
  }
  ctx.restore(); FX.rgb += 2 + kp * 4; FX.flash = Math.max(FX.flash, hit(t, LY[15].start - .03, .12) * .6, hit(t, LY[16].start - .03, .14) * .8); FX.bloom = .22; FX.vig = .35;
});
scene(LY[17].start - .03, LY[18].start - .03, (ctx, t) => chorusKoma(ctx, t, 17, CH1));
scene(LY[18].start - .03, LY[19].start - .03, (ctx, t) => chorusBuki(ctx, t, 18, CH1));
scene(LY[19].start - .03, LY[20].start - .03, (ctx, t) => chorusAzayaka(ctx, t, 19, CH1));
scene(LY[20].start - .03, LY[21].start - .05, (ctx, t) => chorusSou(ctx, t, 20, CH1));
scene(LY[21].start - .05, bar(37), (ctx, t) => titleHit(ctx, t, LY[21].start - .05));

/* ============================================================
   INTERLUDE  68.80 – 76.19   ポーズ切替
   ============================================================ */
scene(bar(37), bar(41), (ctx, t) => {
  const T0 = bar(37), kp = kick(t), bp = beatPulse(t, .15);
  const tShout = 71.32;
  if (t < bar(39)) {
    // 2拍ごとのカットイン
    const cuts = [['back', C.mag, 'SPARK', C.ink, 1650, 1], ['profile', C.gold, 'LIAR', C.ink, 1250, 1.25], ['ex_wink', C.purple2, 'EGO', C.gold2, 1300, 1.25, { tx: 570, ty: -250, fs: 520, sx: -170 }], ['ex_prank', C.paper, 'SPARKLIAR', C.mag, 1300, 1.2]];
    const n = Math.min(3, Math.floor((t - T0) / (BEAT * 2))), c = cuts[n], tc = T0 + n * BEAT * 2, a = t - tc, k = E.outE(sat(a / .22));
    ctx.save(); cam(ctx, 1 + a * .03, (n % 2 ? 1 : -1) * .012);
    fill(ctx, c[1]); halftone(ctx, 'rgba(20,16,28,.3)', n % 2 ? 0 : 1, 1000, 1);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-.08); const big = c[2], cx = c[6] || {}; const fs = cx.fs || (big.length > 6 ? 420 : 760);
    label(ctx, big, (cx.tx || 0) - (1 - k) * 300 * (n % 2 ? 1 : -1), fs * .36 + (cx.ty || 0), { f: 'anton', s: fs, c: c[3], align: 'center', a: .9 }); ctx.restore();
    const full = n === 0;
    spr(ctx, c[0], { x: W / 2 + (n % 2 ? 260 : -200) + (cx.sx || 0) + (1 - k) * 500 * (n % 2 ? 1 : -1), y: full ? 1900 : H + c[4] * .2, h: full ? 2300 : c[4] * c[5], ol: [12, C.white], sh: [(n % 2 ? -1 : 1) * 30, 24, C.ink], rot: (n % 2 ? 1 : -1) * .03 });
    if (n === 3) { const lg = prog(t, tShout, tShout + .05); if (lg > 0) { ctx.fillStyle = 'rgba(8,6,12,.82)'; ctx.fillRect(-100, 600, W + 200, 400); logo(ctx, t, { x: W / 2, y: 900, s: 300, t0: tShout, dt: .07 }); } }
    ctx.restore();
    FX.flash = Math.max(FX.flash, hit(t, tc, .1) * .75); FX.rgb += 3 + hit(t, tc, .2) * 12 + (n === 3 ? 6 : 0); shake(t, hit(t, tc, .2) * 14);
    if (n === 3 && t > tShout && t < tShout + .5) { FX.glitch = .6; FX.gseed = 12; }
  } else {
    // 3人並び
    const T1 = bar(39), a = t - T1;
    ctx.save(); cam(ctx, 1 + kp * .02, 0);
    fill(ctx, '#0d0814'); const vw = 160; for (let x = -vw + ((t * 220) % (vw * 2)); x < W; x += vw * 2) { ctx.fillStyle = 'rgba(230,0,126,.22)'; ctx.fillRect(x, 0, vw, H); }
    halftone(ctx, C.mag, 3, 700, .8); halftone(ctx, C.purple2, 2, 500, .7);
    const b = beatIdx(t), hop = -Math.abs(Math.sin(beatPos(t) * Math.PI)) * 46;
    const kin = E.outB(sat(a / .3));
    for (const [dx, col, ph] of [[-560, C.mag, 1], [560, C.gold, 0]]) spr(ctx, 'side', { x: W / 2 + dx * kin, y: 1120 + (b % 2 === ph ? hop : 0), h: 980, sil: col, flip: dx < 0 ? (b % 2 === 0) : (b % 2 === 1), ol: [8, C.ink] });
    spr(ctx, 'front', { x: W / 2, y: 1160 + hop * .6, h: 1160, ol: [10, C.white], sh: [-24, 18, C.ink], flip: Math.floor(beatPos(t) / 2) % 2 === 1 });
    ticker(ctx, 'Sparkliar ✦ わたしは、わたしのために ✦ ', 120, 110, t * 420, { c: C.gold2, rot: -.02 });
    ticker(ctx, '嘘も、エゴも、ぜんぶ抱きしめて ✦ Sparkliar ✦ ', 980, 110, -t * 420 + 900, { c: C.pink, rot: -.02 });
    ctx.restore();
    FX.flash = Math.max(FX.flash, hit(t, T1, .15) * .8); FX.rgb += 2 + kp * 5;
    if (t > 75.42) { FX.glitch = .5 + (t - 75.42); FX.gseed = 20; FX.rgb += 12; }
  }
  FX.bloom = .24; FX.vig = .4;
});

/* ============================================================
   VERSE 2  76.19 – 98.34   計測できない温度（HUD）
   ============================================================ */
scene(bar(41), LY[24].start - .03, (ctx, t) => { // L22, L23
  const two = t >= LY[23].start - .03, kp = kick(t);
  ctx.save(); cam(ctx, 1 + kp * .01, 0);
  hudBg(ctx, t, { tag: two ? 'FILL.SYS // 満たされない' : 'MEASURE.SYS // 他人の物差し' });
  if (!two) {
    const tO = ct(22, '温') - .07, kT = E.outC(prog(t, ct(22, '測') - .07, tO + .5)), over = t > tO + .25;
    // ターゲット枠＋キャラ
    spr(ctx, 'ex_sing', { x: 1330, y: H + 150, h: 1060, ol: [8, C.white], sh: [-20, 14, C.mag] });
    hudCorners(ctx, 1110 + Math.sin(t * 9) * 4, 330, 420, 400, 50, C.gold2, 6); label(ctx, 'TARGET: わたし', 1110, 310, { f: 'dot', s: 30, c: C.gold2 });
    // 温度計
    const gx = 1740, gy = 170, gh = 720; ctx.fillStyle = 'rgba(255,255,255,.12)'; rrect(ctx, gx - 26, gy, 52, gh, 26); ctx.fill(); ctx.strokeStyle = C.white; ctx.lineWidth = 5; rrect(ctx, gx - 26, gy, 52, gh, 26); ctx.stroke();
    const lv = over ? 1.25 : .32 + kT * .6; ctx.fillStyle = over ? C.gold2 : C.mag; ctx.fillRect(gx - 14, gy + gh - gh * Math.min(1, lv) + 14, 28, gh * Math.min(1, lv) - 28); ctx.beginPath(); ctx.arc(gx, gy + gh + 30, 46, 0, TAU); ctx.fill();
    if (over) { burst(ctx, t, { t0: tO + .25, x: gx, y: gy, n: 40, seed: 4, speed: 1200, life: .9, color: [C.gold2, C.mag, '#fff'], grav: 2400 }); if (Math.floor(t * 10) % 2) label(ctx, '測定不能', gx - 330, gy + 60, { f: 'dot', s: 64, c: C.red }); }
    const temp = over ? 999.9 : 36.5 + kT * kT * 900; label(ctx, temp.toFixed(1) + '℃', gx - 60, gy + gh + 130, { f: 'dot', s: 56, c: over ? C.red : C.white, align: 'right' });
    block(ctx, t, { i: 22, x: 90, y: 150, lh: 1.08, anim: 'pop', rows: [
      [['誰かの', { f: 'zk', s: 100, c: C.paper }], ['物差し', { f: 'dela', s: 160, c: C.gold2, ml: .08, sh: [8, 8, C.ink] }], ['じゃ', { f: 'zk', s: 100, c: C.paper, ml: .06 }]],
      [['測れない', { f: 'dela', s: 230, c: C.white, sh: [11, 11, C.mag], k: 'slam' }]],
      [['温度', { f: 'dela', s: 330, c: C.mag, sh: [14, 14, C.gold], k: 'slam', lhk: .95 }]] ] });
    if (t < 76.5) { FX.glitch = Math.max(0, .8 - (t - 75.7)); FX.gseed = 21; }
    shake(t, hit(t, tO, .25) * 16);
  } else {
    const ts = LY[23].start, tw = ct(23, '終') - .07;
    spr(ctx, 'ex_pout', { x: 1560, y: H + 170, h: 1000, ol: [8, C.white], sh: [-20, 14, C.mag], rot: .03 });
    // 満たされないゲージ
    const gx = 100, gy = 500, gw = 1200, gh = 90, lv = .62 + .2 * Math.sin((t - ts) * 2.6) + .06 * Math.sin(t * 17);
    ctx.strokeStyle = C.white; ctx.lineWidth = 6; ctx.strokeRect(gx, gy, gw, gh); ctx.fillStyle = C.mag; ctx.fillRect(gx + 10, gy + 10, (gw - 20) * lv, gh - 20);
    for (let n = 1; n < 10; n++) { ctx.fillStyle = 'rgba(20,16,28,.8)'; ctx.fillRect(gx + gw * n / 10 - 2, gy + 10, 4, gh - 20); }
    label(ctx, Math.round(lv * 100) + '%', gx + gw + 30, gy + 70, { f: 'dot', s: 70, c: C.gold2 }); label(ctx, 'FULL', gx + gw - 86, gy - 16, { f: 'dot', s: 30, c: C.grey });
    block(ctx, t, { i: 23, x: 90, y: 180, lh: 1.05, anim: 'pop', rows: [[['満たされない', { f: 'dela', s: 170, c: C.white, sh: [9, 9, C.mag] }], ['ままじゃ', { f: 'zk', s: 110, c: C.paper, ml: .08 }]]] });
    block(ctx, t, { i: 23, x: 90, y: 650, lh: 1.05, anim: 'slam', rows: [[['満たされないままじゃ', { s: 1, c: 'none' }]], [['終われないの', { f: 'dela', s: 230, c: C.gold2, sh: [11, 11, C.ink], o: C.ink, ow: 20 }], ['、', { f: 'dela', s: 100, c: C.gold2 }]]] });
    const th = ct(23, 'ほ') - .07; if (t > th) { const k = E.outB(sat((t - th) / .25)); label(ctx, 'ほんと', 700, 1000 - k * 14, { f: 'boku', s: 150 * k, c: C.pink, rot: -.06, o: C.ink, ow: 14 }); scribble(ctx, 700, 1024, 1100, 999, 7, 12, C.pink, 7, prog(t, th + .2, th + .5), 6); }
    shake(t, hit(t, tw, .22) * 12);
  }
  ctx.restore(); FX.scan = .22; FX.rgb += 2 + kp * 3; FX.bloom = .28; FX.vig = .5;
});
scene(LY[24].start - .03, LY[25].start - .03, (ctx, t) => { // L24 都合のいいピエロ？ 嘘つき？ 上等だよ、見ててよ
  const tA = LY[24].start, tB = ct(24, '嘘') - .07, tC = ct(24, '上') - .07, tD = ct(24, '見') - .07, kp = kick(t);
  ctx.save(); cam(ctx, 1 + kp * .012, 0);
  if (t < tB) {
    fill(ctx, C.purple); // ハーレクイン柄
    const dw = 150, dh = 230, off = t * 120; for (let r = -1; r < 7; r++) for (let c2 = -1; c2 < 15; c2++) { if ((r + c2) % 2) continue; const x = c2 * dw - (off % (dw * 2)), y = r * dh / 1 - 60; ctx.fillStyle = (c2 + r) % 4 ? 'rgba(230,0,126,.55)' : 'rgba(212,175,55,.5)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dw, y + dh / 2); ctx.lineTo(x, y + dh); ctx.lineTo(x - dw, y + dh / 2); ctx.closePath(); ctx.fill(); }
    const k = E.outB(prog(t, tA, tA + .25)), s = SPR.ex_angry, hh = 1120, kk = hh / s.h, px = 1400, py = H + 190;
    sticker(ctx, 'ex_angry', { x: px, y: py + (1 - k) * 400, h: hh, rot: -.04 });
    // ピエロの赤い鼻
    const nx = px + (.452 - .5) * s.w * kk - 2, ny = py - (1 - .665) * hh - 52 + (1 - k) * 400; const tn = ct(24, 'ピ') - .07, kn = E.outB(prog(t, tn, tn + .2));
    if (kn > 0) { ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(nx, ny, 58 * kn, 0, TAU); ctx.fill(); ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(nx, ny, 50 * kn, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(nx - 16, ny - 18, 13 * kn, 0, TAU); ctx.fill(); }
    block(ctx, t, { i: 24, x: 90, y: 210, lh: 1.08, anim: 'pop', tEnd: tB, rows: [[['都合のいい', { f: 'zk', s: 120, c: C.white, bg: C.ink, pad: .1 }]], [['ピエロ', { f: 'reg', s: 300, c: C.gold2, sh: [12, 12, C.ink], o: C.ink, ow: 22, k: 'squash' }], ['？', { f: 'reg', s: 300, c: C.white, sh: [12, 12, C.ink], o: C.ink, ow: 22, k: 'spin' }]]] });
  } else if (t < tC) {
    fill(ctx, C.black); label(ctx, 'LIAR', W / 2, 820, { f: 'anton', s: 900, c: 'rgba(0,0,0,0)', o: 'rgba(230,0,126,.45)', ow: 6, align: 'center' });
    block(ctx, t, { i: 24, x: W / 2, y: 250, align: 'c', anim: 'slam', tEnd: tC, rows: [[['都合のいいピエロ？ ', { s: 1, c: 'none' }]], [['嘘つき', { f: 'dela', s: 360, c: C.mag, sh: [16, 16, C.white] }], ['？', { f: 'dela', s: 360, c: C.white, k: 'spin' }]]] });
    const kz = prog(t, tB + .1, tC - .08); zipper(ctx, { x0: -40, x1: W + 40, y: 800, sx: lerp(-100, W + 200, E.ioC(kz)), G: 0, D: 300, t, slider: true });
    shake(t, hit(t, tB, .2) * 18);
  } else if (t < tD) {
    fill(ctx, C.mag); sunburst(ctx, 1300, 560, 28, t * 1.2, null, 'rgba(255,255,255,.2)'); halftone(ctx, '#8a004b', 3, 600, .8);
    const h0 = hit(t, tC, .3);
    spr(ctx, 'ex_grin', { x: 1380, y: H + 240, h: 1380 * (1 + h0 * .1), ol: [14, C.white], sh: [-30, 24, C.ink], rot: .04 });
    block(ctx, t, { i: 24, x: 60, y: 260, anim: 'slam', tEnd: tD, rows: [[['都合のいいピエロ？ 嘘つき？ ', { s: 1, c: 'none' }]], [['上等', { f: 'reg', s: 420, c: C.gold2, sh: [18, 18, C.ink], o: C.ink, ow: 28 }]], [['だよ', { f: 'reg', s: 300, c: C.white, sh: [14, 14, C.ink], o: C.ink, ow: 24, ml: .5 }]]] });
    shake(t, h0 * 24); FX.flash = Math.max(FX.flash, hit(t, tC, .1) * .8);
  } else {
    fill(ctx, C.black);
    const k = E.outE(prog(t, tD, tD + .18));
    eyeBand(ctx, 'ex_prank', { x: W / 2, y: 430, w: 2300, h: 520 * k, skew: 0, zoom: 1500 + (t - tD) * 160, bg: C.mag, half: '#8a004b', border: C.gold2, bw: 10 });
    block(ctx, t, { i: 24, x: W / 2, y: 740, align: 'c', anim: 'slam', rows: [[['都合のいいピエロ？ 嘘つき？ 上等だよ、', { s: 1, c: 'none' }]], [['見ててよ', { f: 'dela', s: 250, c: C.white, tr: .1, sh: [12, 12, C.mag] }]]] });
  }
  ctx.restore(); FX.rgb += 3 + kp * 4; FX.bloom = .24; FX.vig = .4;
  FX.flash = Math.max(FX.flash, hit(t, tA, .1) * .6, hit(t, tB, .08) * .5, hit(t, tD, .08) * .5);
});
scene(LY[25].start - .03, LY[27].start - .03, (ctx, t) => { // L25 この痛みの数だけ / L26 火種は強くなるでしょ
  const two = t >= LY[26].start - .03, kp = kick(t);
  ctx.save(); cam(ctx, 1 + kp * .01, 0);
  if (!two) {
    hudBg(ctx, t, { tag: 'COUNT.SYS // 痛みの数' });
    const ts = LY[25].start, n = Math.floor(sat((t - ts) / 1.25) * 96);
    for (let k = 0; k < n; k++) { const col = k % 16, row = Math.floor(k / 16); stitch(ctx, 150 + col * 108 + (rnd(91, k) - .5) * 30, 170 + row * 150 + (rnd(92, k) - .5) * 40, 24 + rnd(93, k) * 14, k % 5 === 0 ? C.gold2 : C.mag, 8, (rnd(94, k) - .5) * .6); }
    ctx.fillStyle = 'rgba(8,6,12,.78)'; ctx.fillRect(0, 380, W, 330);
    block(ctx, t, { i: 25, x: W / 2, y: 440, align: 'c', anim: 'slam', rows: [[['この', { f: 'zk', s: 120, c: C.paper }], ['痛み', { f: 'dela', s: 240, c: C.mag, ml: .06, sh: [11, 11, C.white] }], ['の', { f: 'zk', s: 120, c: C.paper, ml: .04 }], ['数だけ', { f: 'dela', s: 200, c: C.white, ml: .06 }]]] });
    label(ctx, '× ' + String(n * 9 + 3).padStart(4, '0'), W - 120, 800, { f: 'dot', s: 90, c: C.gold2, align: 'right' });
  } else {
    const ts = LY[26].start, g = E.inQ(prog(t, ts, LY[26].end - .3)), cx = 1340, cy = 520;
    fill(ctx, C.black); radial(ctx, cx, cy, 500 + g * 1400, `rgba(247,223,126,${(.25 + g * .5).toFixed(3)})`, 'rgba(0,0,0,0)');
    glow(ctx, cx, cy, 160 + g * 700, C.gold2, .9); glow(ctx, cx, cy, 80 + g * 300, '#fff', .9);
    sparkler(ctx, t, { x: cx, y: cy, power: .6 + g * 2.2, seed: 31, scale: 1 + g * 2.6 });
    spr(ctx, 'front', { x: cx, y: 1500, h: 1700, sil: '#06040a' });
    // 文字が一文字ずつ大きくなる
    block(ctx, t, { i: 26, x: 90, y: 110, anim: 'slam', rows: [[['火種', { f: 'dela', s: 260, c: C.gold2, sh: [12, 12, C.mag] }], ['は', { f: 'dela', s: 150, c: C.white, ml: .06 }]]] });
    const str = '強くなるでしょ'; let x = 90; const base = 900;
    for (let k = 0; k < str.length; k++) { const tc = LY[26].chars[3 + k][1] - .07, size = 110 + k * 34, a = t - tc, w = cw('dela', str[k]) * size; if (a >= 0) { const s = lerp(2.4, 1, E.outE(sat(a / .2))); ctx.save(); ctx.translate(x + w / 2, base - size * .36); ctx.scale(s, s); label(ctx, str[k], -w / 2, size * .36, { f: 'dela', s: size, c: C.white, o: C.ink, ow: size * .12 }); ctx.restore(); } x += w * .98; }
    shake(t, g * 10); FX.bloom = .3 + g * .25; FX.flash = Math.max(FX.flash, g * g * .25); FX.flashC = '#fff3c4';
  }
  ctx.restore(); FX.scan = two ? 0 : .22; FX.rgb += 2 + kp * 3; FX.vig = .5;
});
scene(LY[27].start - .03, LY[29].start - .03, (ctx, t) => { // L27 奪われるくらいなら / L28 ぜんぶ自分で使い切るだけ
  const two = t >= LY[28].start - .03, kp = kick(t);
  ctx.save(); cam(ctx, 1 + kp * .012, 0);
  hudBg(ctx, t, { tag: two ? 'BURN.SYS // 使い切る' : 'ALERT // 奪われる', c0: two ? '#150d22' : '#2a0a1c' });
  hazard(ctx, 0, 54, t * 300); hazard(ctx, H - 54, 54, -t * 300);
  if (!two) {
    const ts = LY[27].start, drag = E.inC(prog(t, ct(27, 'る') - .07, LY[27].end)) * 900;
    spr(ctx, 'ex_prank', { x: 1500 + drag * .5, y: H + 200, h: 1150, ol: [10, C.white], sh: [-24, 18, C.mag], flip: true });
    for (let n = 7; n >= 0; n--) { ctx.save(); ctx.globalAlpha = n ? .11 : 1; block(ctx, t, { i: 27, x: 90 + n * (26 + drag * .12) + drag * (n ? .3 : .35), y: 170, anim: 'side', rows: [[['奪われる', { f: 'dela', s: 280, c: n ? C.mag : C.white, sk: -.25, sh: n ? null : [12, 12, C.mag] }]]] }); ctx.restore(); }
    block(ctx, t, { i: 27, x: 110, y: 560, anim: 'pop', rows: [[['奪われる', { s: 1, c: 'none' }]], [['くらいなら', { f: 'dela', s: 170, c: C.gold2, sh: [9, 9, C.ink], o: C.ink, ow: 16 }]]] });
  } else {
    const ts = LY[28].start, t0 = ct(28, '使') - .07, t1 = ct(28, 'け') + .05, lv = 1 - E.ioC(prog(t, t0, t1)), empty = lv <= .001;
    // バッテリー
    const bx = 1180, by = 300, bw = 600, bh = 300; ctx.strokeStyle = C.white; ctx.lineWidth = 12; rrect(ctx, bx, by, bw, bh, 26); ctx.stroke(); ctx.fillStyle = C.white; rrect(ctx, bx + bw + 6, by + 90, 34, 120, 10); ctx.fill();
    ctx.fillStyle = lv > .5 ? C.gold2 : lv > .2 ? C.mag : C.red; ctx.fillRect(bx + 22, by + 22, (bw - 44) * lv, bh - 44);
    label(ctx, Math.round(lv * 100) + '%', bx + bw, by - 36, { f: 'dot', s: 120, c: empty ? C.red : C.white, align: 'right' });
    if (empty && Math.floor(t * 12) % 2) label(ctx, 'EMPTY', bx + bw / 2, by + bh / 2 + 40, { f: 'dot', s: 110, c: C.red, align: 'center' });
    if (lv > 0 && lv < 1) sparkler(ctx, t, { x: bx + 22 + (bw - 44) * lv, y: by + bh / 2, power: 1.4, seed: 41, scale: 1.1 });
    block(ctx, t, { i: 28, x: 90, y: 100, lh: 1.02, anim: 'slam', rows: [
      [['ぜんぶ', { f: 'dela', s: 300, c: C.gold2, sh: [14, 14, C.mag], o: C.ink, ow: 22 }]],
      [['自分で', { f: 'dela', s: 150, c: C.white }]],
      [['使い切る', { f: 'dela', s: 250, c: C.white, sh: [12, 12, C.mag] }], ['だけ', { f: 'dela', s: 150, c: C.pink, ml: .06 }]] ] });
    shake(t, hit(t, ts, .25) * 16 + (empty ? hit(t, t1, .3) * 14 : 0));
  }
  ctx.restore(); FX.scan = .2; FX.rgb += 2 + kp * 4; FX.bloom = .26; FX.vig = .5; FX.flash = Math.max(FX.flash, hit(t, LY[28].start - .03, .1) * .6);
});
scene(LY[29].start - .03, bar(53) + .5, (ctx, t) => { // L29 偽善の仮面ごと / L30 焼き尽くすこの命の使い道
  const ts = LY[29].start, tY = LY[30].start, burn = prog(t, tY, bar(53) + .3), kp = kick(t);
  ctx.save(); cam(ctx, 1 + kp * .012 + burn * .05, 0);
  grad(ctx, '#20122e', '#07050c'); halftone(ctx, C.mag, 3, 640, .5); sunburst(ctx, W / 2, 520, 24, t * .2, null, 'rgba(230,0,126,.08)');
  const s = SPR.ex_smirk, hh = 1250, kk = hh / s.h, px = W / 2, py = H + 250, f = FACE.ex_smirk;
  spr(ctx, 'ex_smirk', { x: px, y: py, h: hh, ol: [12, C.white], sh: [-26, 20, C.mag], tint: burn > 0 ? [C.gold, burn * .35, 'source-atop'] : null });
  // 仮面
  const mx = px + (f.ex - .5) * s.w * kk, my = py - (1 - f.ey) * hh + 40, crack = prog(t, ct(29, '仮') - .07, tY + .3), split = E.inQ(prog(t, tY + .05, tY + .7));
  const km = E.outB(prog(t, ts, ts + .25));
  for (const sg of [-1, 1]) { ctx.save(); ctx.beginPath(); ctx.rect(sg < 0 ? 0 : mx + 10, 0, sg < 0 ? mx + 10 : W, H); ctx.clip(); ctx.translate(sg * split * 520, split * split * 700); ctx.translate(mx, my); ctx.rotate(sg * split * .7); ctx.translate(-mx, -my);
    mask(ctx, mx, my, 1.42 * km, '#f4eedd', '#14101c', crack, 3); ctx.restore(); }
  if (t < tY - .03) {
    block(ctx, t, { i: 29, x: 80, y: 250, anim: 'slam', tEnd: tY - .03, rows: [[['偽善の', { f: 'dela', s: 190, c: C.white, sh: [10, 10, C.mag] }]]] });
    block(ctx, t, { i: 29, x: W - 80, y: 560, align: 'r', anim: 'slam', tEnd: tY - .03, rows: [[['偽善の', { s: 1, c: 'none' }]], [['仮面', { f: 'dela', s: 280, c: C.mag, sh: [12, 12, C.white] }], ['ごと', { f: 'dela', s: 170, c: C.white, ml: .05 }]]] });
  } else {
    block(ctx, t, { i: 30, x: W / 2, y: 60, align: 'c', anim: 'slam', exit: 'fade', rows: [[['焼き尽くす', { f: 'dela', s: 270, c: C.gold2, sh: [13, 13, C.ink], o: C.ink, ow: 24 }]]] });
    block(ctx, t, { i: 30, x: W / 2, y: 400, align: 'c', anim: 'pop', exit: 'fade', rows: [[['焼き尽くす', { s: 1, c: 'none' }]], [['この', { f: 'min', s: 120, c: C.paper }], ['命', { f: 'min', s: 230, c: C.white, ml: .05, o: C.ink, ow: 16 }], ['の', { f: 'min', s: 120, c: C.paper, ml: .05 }], ['使い道', { f: 'min', s: 190, c: C.white, ml: .05, o: C.ink, ow: 16 }]]] });
  }
  ctx.restore();
  // 炎がせり上がって画面を焼き尽くす（最前面の層は闇）
  if (burn > 0) { const yb = H + 200 - E.inQ(burn) * (H + 1500); flames(ctx, t, { y: yb + 760, h: 900, seed: 8, speed: 1.6, pad: 3000, n: 9, colors: [C.mag, C.gold, C.gold2, '#fff3c4'] }); flames(ctx, t, { y: yb + 1500, h: 900, seed: 18, speed: 1.4, pad: 3000, n: 9, colors: ['#050308'] }); embers(ctx, t, { n: 90, seed: 51, color: [C.gold2, '#fff', C.mag], size: 7, rise: 1300, alpha: burn }); }
  shake(t, burn * 12 + hit(t, tY, .2) * 16); FX.rgb += 2 + kp * 4 + burn * 6; FX.bloom = .28 + burn * .2; FX.vig = .5;
}, 2);
