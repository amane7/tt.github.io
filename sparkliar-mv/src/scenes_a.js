'use strict';
/* ============ shared look helpers ============ */
const FACE = { // 顔の位置（スプライト内の比率）
  ex_smirk: { ex: .5, ey: .555, fw: .5 }, ex_sing: { ex: .41, ey: .545, fw: .42 }, ex_prank: { ex: .475, ey: .56, fw: .42 },
  ex_pout: { ex: .445, ey: .6, fw: .5 }, profile: { ex: .33, ey: .55, fw: .5 }, front: { ex: .48, ey: .185, fw: .3 }
};
function cam(ctx, zoom = 1, rot = 0, cx = W / 2, cy = H / 2, dx = 0, dy = 0) { ctx.translate(cx + dx, cy + dy); ctx.rotate(rot); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy); }
function eyeBand(ctx, name, o) { // 目元カットイン
  const f = FACE[name], s = SPR[name], sk = o.skew || 0;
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
/* タイトルロゴ */
function logo(ctx, t, o) { // {x,y,s,t0,dt,dark,alpha,star}
  const str = 'Sparkliar', fk = 'dela', size = o.s, dt = o.dt ?? .05, t0 = o.t0 ?? -9;
  let wsum = 0; const ws = []; for (const ch of str) { const w = cw(fk, ch) * size * .96; ws.push(w); wsum += w; }
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot || -.035); ctx.transform(1, 0, -.14, 1, 0, 0);
  ctx.globalAlpha *= o.alpha ?? 1; ctx.font = fontStr(fk, size); ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  let x = -wsum / 2; const c1 = o.dark ? C.ink : C.white, c2 = o.c2 || C.mag, shc = o.shadow || (o.dark ? C.gold : C.purple2);
  for (let pass = 0; pass < 2; pass++) {
    x = -wsum / 2;
    for (let i = 0; i < str.length; i++) {
      const age = t - (t0 + i * dt); const w = ws[i];
      if (age >= 0) {
        const k = E.outB2(prog(age, 0, .2)), s = lerp(2.2, 1, E.outE(prog(age, 0, .2)));
        ctx.save(); ctx.translate(x + w / 2, -size * .36); ctx.scale(s, s); ctx.globalAlpha *= prog(age, 0, .05);
        if (pass === 0) { ctx.fillStyle = shc; ctx.strokeStyle = shc; ctx.lineWidth = size * .09; ctx.strokeText(str[i], -w / 2 + size * .05, size * .36 + size * .06); ctx.fillText(str[i], -w / 2 + size * .05, size * .36 + size * .06); }
        else { ctx.strokeStyle = o.dark ? C.paper : C.ink; ctx.lineWidth = size * .07; ctx.strokeText(str[i], -w / 2, size * .36); ctx.fillStyle = i < 5 ? c1 : c2; ctx.fillText(str[i], -w / 2, size * .36); }
        ctx.restore();
      }
      x += w;
    }
  }
  // i の点を火花に
  const ai = t - (t0 + 6 * dt);
  if (ai >= 0 && o.star !== false) {
    let xi = -wsum / 2; for (let i = 0; i < 6; i++) xi += ws[i]; xi += ws[6] / 2;
    const tw = 1 + .25 * Math.sin(t * 9) + .6 * Math.exp(-ai / .25);
    ctx.save(); ctx.transform(1, 0, .14, 1, 0, 0);
    const sx = xi + size * .74 * .14, sy = -size * .76;
    glow(ctx, sx, sy, size * .5 * tw, C.gold2, .8);
    star4(ctx, sx, sy, size * .26 * tw, C.gold2, t * 1.4); star4(ctx, sx, sy, size * .15 * tw, '#fff', -t * 2 + .6);
    ctx.restore();
  }
  ctx.restore();
  return wsum;
}
function logoStar(o) { // ロゴの「i」の点（火花）の画面座標
  const size = o.s; let wsum = 0; const ws = []; for (const ch of 'Sparkliar') { const w = cw('dela', ch) * size * .96; ws.push(w); wsum += w; }
  let xi = -wsum / 2; for (let i = 0; i < 6; i++) xi += ws[i]; xi += ws[6] / 2;
  const sx = xi + size * .74 * .14, sy = -size * .76, r = o.rot ?? -.035;
  return [o.x + sx * Math.cos(r) - sy * Math.sin(r), o.y + sx * Math.sin(r) + sy * Math.cos(r)];
}
/* 暗い基調の背景 */
function darkBg(ctx, t, o = {}) {
  const c0 = o.c0 || '#1c1129', c1 = o.c1 || '#0a0710';
  grad(ctx, c0, c1);
  if (o.stripes !== false) { ctx.save(); ctx.globalAlpha = o.stripeA ?? .06; stripes(ctx, o.stripeC || C.pink, 120, t * (o.stripeV ?? 60)); ctx.restore(); }
  if (o.half !== false) halftone(ctx, o.halfC || C.mag, o.halfDir ?? 3, o.halfSize ?? 640, (o.halfA ?? .55) * (0.75 + .25 * beatPulse(t)));
  if (o.half2) halftone(ctx, o.half2, 2, 420, .35);
}
/* 紙の世界の背景（スケッチブック） */
function sketchBg(ctx, t, tint, header) {
  paperBg(ctx, tint || C.paper);
  dotGrid(ctx, 'rgba(42,27,61,.16)', 54, 2);
  // リング
  for (let i = 0; i < 13; i++) { const y = 46 + i * 84; ctx.fillStyle = 'rgba(20,16,28,.22)'; rrect(ctx, 4, y + 6, 74, 22, 11); ctx.fill(); ctx.fillStyle = '#2b2533'; rrect(ctx, -10, y, 80, 20, 10); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(4, y + 3, 54, 3); ctx.fillStyle = 'rgba(20,16,28,.5)'; ctx.beginPath(); ctx.arc(92, y + 10, 9, 0, TAU); ctx.fill(); }
  if (header) {
    label(ctx, header, 150, 82, { f: 'bebas', s: 34, c: 'rgba(20,16,28,.75)', tr: .08 });
    ctx.fillStyle = 'rgba(20,16,28,.6)'; ctx.fillRect(150, 96, 1620, 3);
  }
}
function sticker(ctx, name, o) { spr(ctx, name, Object.assign({ ol: [16, '#fffdf6'], sh: [16, 18, 'rgba(42,27,61,.28)'] }, o)); }
function doodleSmile(ctx, x, y, r, color, k) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * sat(k * 1.6)); ctx.stroke();
  if (k > .55) { ctx.beginPath(); ctx.arc(x - r * .34, y - r * .2, 3, 0, TAU); ctx.arc(x + r * .34, y - r * .2, 3, 0, TAU); ctx.fillStyle = color; ctx.fill(); }
  if (k > .7) { ctx.beginPath(); ctx.arc(x, y + r * .05, r * .5, .15 * Math.PI, (.15 + .7 * sat((k - .7) / .3)) * Math.PI); ctx.stroke(); }
  ctx.restore();
}

/* ============================================================
   INTRO  0.00 – 7.88   ジッパーが開く
   ============================================================ */
scene(0, bar(4), (ctx, t) => {
  const T3 = bar(3);                                // riser
  fill(ctx, C.black);
  radial(ctx, W / 2, H / 2, 1100, 'rgba(75,44,120,' + (.35 * prog(t, 0, 3)).toFixed(3) + ')', 'rgba(8,6,12,0)');
  dotGrid(ctx, 'rgba(255,95,176,.10)', 60, 2, t * 14, 0);
  const pz = prog(t, .1, 5.7), sx = lerp(-120, 2120, pz * .65 + E.ioC(pz) * .35);
  const open = E.inC(prog(t, T3 - .2, bar(4) - .05));
  const G = 210 + 60 * Math.sin(t * 1.3) * .2 + open * 1900, yz = H / 2;
  const Z = { x0: -40, x1: W + 40, y: yz, sx, G, D: 620, t };
  // --- 開口部の中身 ---
  ctx.save(); zipClip(ctx, Z); ctx.clip();
  grad(ctx, '#ff2a93', C.mag);
  halftone(ctx, '#a8005c', 0, 1100, .8); halftone(ctx, '#ffd3ea', 1, 700, .5);
  const blink = (t > 3.55 && t < 3.95);                // 息づかいで表情が切り替わる
  const nm = blink ? 'ex_prank' : 'ex_smirk', f = FACE[nm], s = SPR[nm];
  const zk = lerp(1.25, .9, open), kk = 620 * zk / (s.w * f.fw);
  const ex = lerp(700, W / 2, E.ioC(prog(t, 2.2, 6.2)));
  spr(ctx, nm, { x: ex + (blink ? 8 : 0), y: yz + 10 + open * 230, ax: f.ex, ay: f.ey, sc: kk, ol: [10, C.ink] });
  ctx.restore();
  // ロゴ（開いた口の上）
  if (t > T3 - .1) {
    const a = prog(t, T3 - .1, T3 + .1);
    ctx.save(); ctx.globalAlpha = a; logo(ctx, t, { x: W / 2, y: 330 - open * 60, s: 190, t0: T3 - .05, dt: .06, shadow: C.ink }); ctx.restore();
  }
  zipper(ctx, Z);
  // スライダーの火花
  if (sx < W + 100) { sparkler(ctx, t, { x: sx + 40, y: yz, power: .9, seed: 5, scale: .9 }); glow(ctx, sx + 40, yz, 120, C.gold2, .7); }
  // 小さなクレジット
  const ca = prog(t, 1.0, 1.6) * (1 - prog(t, 5.2, 5.8));
  if (ca > 0) { label(ctx, 'MUSIC VIDEO', 150, 930, { f: 'bebas', s: 30, c: C.gold2, a: ca * .9, tr: .3 }); label(ctx, 'わたしは、わたしのために。', 150, 980, { f: 'min', s: 34, c: C.paper, a: ca * .85, tr: .1 }); }
  if (blink) { FX.glitch = .5; FX.gseed = 3; FX.rgb = 8; }
  FX.rgb += 2 + open * 10; FX.zoom = 1 + open * .06; shake(t, open * 7);
  FX.flash = Math.max(FX.flash, prog(t, bar(4) - .18, bar(4)) * .9); FX.flashC = '#fff';
  FX.vig = .55; FX.bloom = .32;
});

/* ============================================================
   VERSE 1  7.88 – 22.65   スケッチブック（紙の世界）
   ============================================================ */
scene(bar(4), bar(12), (ctx, t) => {
  const pageB = t >= LY[2].start - .03, T0 = bar(4);
  const tilt = (pageB ? .012 : -.01) + (t > ct(5, '他') ? -.035 * E.outE(prog(t, ct(5, '他'), ct(5, '他') + .5)) : 0);
  ctx.save();
  cam(ctx, 1.02 + (t - (pageB ? LY[2].start : T0)) * .0035, tilt);
  sketchBg(ctx, t, pageB ? '#f6e8e2' : C.paper, pageB ? 'LYRIC SHEET : Sparkliar / VERSE 01-B  "TANIN-JIKU"' : 'LYRIC SHEET : Sparkliar / VERSE 01-A  "SEIRON"');
  const sway = Math.sin(t * 1.7) * .012;
  if (!pageB) {
    // ---- page A ----
    const inK = E.outB(prog(t, T0, T0 + .4));
    sticker(ctx, 'ex_pout', { x: 1500, y: H + 130 + (1 - inK) * 700, h: 1010, rot: .03 + sway });
    tape(ctx, 1250, 250 + (1 - inK) * 700, 190, 46, -.5);
    // 引き出し線ラベル
    const la = prog(t, T0 + .6, T0 + .9);
    if (la > 0) { ctx.save(); ctx.globalAlpha = la; ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(1330, 650); ctx.lineTo(1330 - 150 * la, 590); ctx.stroke(); tagLabel(ctx, '不満。', 1100, 580, 58 * E.outB(la), -.07, '#fffdf6', C.ink); ctx.restore(); }
    // L0 「自分のために生きろ」だなんて
    if (t < LY[1].start - .04) {
      ctx.save(); ctx.globalAlpha = prog(t, T0 - .1, T0 + .1) * .9; label(ctx, '“', 120, 330, { f: 'dela', s: 330, c: 'rgba(230,0,126,.22)' }); ctx.restore();
      const b = block(ctx, t, { i: 0, x: 190, y: 200, lh: 1.28, anim: 'type', tEnd: LY[1].start - .04, rows: [
        [['「自分のために', { f: 'zk', s: 112, c: C.paper, bg: C.ink, pad: .16 }]],
        [['生きろ」', { f: 'zk', s: 168, c: C.paper, bg: C.ink, pad: .14 }]],
        [['だなんて', { f: 'boku', s: 120, c: C.mag, k: 'pop', ml: .5, rot: -.06 }]] ] });
      const d = b.rows[2].spans[0], k = prog(t, d.t1 + .12, d.t1 + .5);
      if (k > 0) scribble(ctx, d.x - 10, d.base + 26, d.x + d.w + 20, d.base + 20, 9, 16, C.mag, 7, k, 4);
    } else {
      // L1 聞き飽きた正論、分かりはしなくって
      const tS = ct(1, '正') - .07;
      const b = block(ctx, t, { i: 1, x: 190, y: 190, lh: 1.1, anim: 'pop', dry: true, rows: [[['聞き飽きた', { f: 'zk', s: 104 }]], [['正論', { f: 'dela', s: 300 }], ['、', { f: 'dela', s: 150 }]], [['分かりはしなくって', { f: 'zk', s: 96 }]]] });
      const sp = b.rows[1].spans[0];
      // 聞き飽きた＝反響する「正論」
      for (let n = 6; n >= 1; n--) { const a = prog(t, tS + n * .07, tS + n * .07 + .1); if (a <= 0) continue; label(ctx, '正論', sp.x + n * 26, sp.base - n * 20, { f: 'dela', s: 300, c: 'rgba(20,16,28,0)', o: `rgba(20,16,28,${(.42 - n * .055).toFixed(3)})`, ow: 4, a }); }
      block(ctx, t, { i: 1, x: 190, y: 190, lh: 1.1, anim: 'pop', tEnd: LY[2].start - .03, rows: [
        [['聞き飽きた', { f: 'zk', s: 104, c: C.ink }]],
        [['正論', { f: 'dela', s: 300, c: C.ink, k: 'slam' }], ['、', { f: 'dela', s: 150, c: C.ink }]],
        [['分かりはしなくって', { f: 'zk', s: 96, c: C.ink, k: 'rise' }]] ] });
      const k = prog(t, ct(1, '分') - .05, ct(1, 'し') + .1);
      if (k > 0) scribble(ctx, sp.x - 30, sp.y + sp.h * .56, sp.x + sp.w + 40, sp.y + sp.h * .5, 46, 13, C.mag, 16, k, 9);
      // はてな
      ['？', '？', '?'].forEach((q, n) => { const a = t - (ct(1, 'は') + n * .22); if (a > 0) label(ctx, q, 1180 + n * 90, 330 - n * 70 - E.outC(sat(a / .4)) * 30, { f: 'potta', s: 90 + n * 16, c: C.ink, a: sat(a / .1), rot: -.2 + n * .2 }); });
    }
  } else {
    // ---- page B ----
    const TB = LY[2].start, inK = E.outB(prog(t, TB, TB + .35)), q = t >= LY[4].start - .03;
    if (!q) {
      sticker(ctx, 'profile', { x: 1470, y: H + 150 + (1 - inK) * 600, h: 1080, rot: -.02 + sway });
      tape(ctx, 1640, 330, 200, 46, .4, 'rgba(212,175,55,.6)');
      const b2 = block(ctx, t, { i: 2, x: 190, y: 160, lh: 1.08, anim: 'pop', tEnd: LY[4].start - .03, dry: true, rows: [[['誰かの', { f: 'zk', s: 92 }]], [['笑顔', { f: 'dela', s: 230 }], ['が', { f: 'zk', s: 92 }]], [['見れたなら', { f: 'zk', s: 108 }]]] });
      const se = b2.rows[1].spans[0];
      marker(ctx, se.x - 16, se.y + se.h * .52, se.w + 36, se.h * .46, '#ffd84a', prog(t, se.t0, se.t1 + .25));
      block(ctx, t, { i: 2, x: 190, y: 160, lh: 1.08, anim: 'pop', tEnd: LY[4].start - .03, rows: [
        [['誰かの', { f: 'zk', s: 92, c: C.ink }]], [['笑顔', { f: 'dela', s: 230, c: C.mag }], ['が', { f: 'zk', s: 92, c: C.ink, ml: .1 }]], [['見れたなら', { f: 'zk', s: 108, c: C.ink }]] ] });
      doodleSmile(ctx, se.x + se.w + 190, se.y + se.h * .45, 62, C.ink, prog(t, se.t1 + .05, se.t1 + .6));
      const b3 = block(ctx, t, { i: 3, x: 250, y: 640, lh: 1.1, anim: 'pop', tEnd: LY[4].start - .03, rows: [
        [['それが', { f: 'zk', s: 92, c: C.ink, dy: -.25 }], ['一番', { f: 'dela', s: 210, c: C.ink, ml: .12, k: 'slam' }], ['だって', { f: 'zk', s: 92, c: C.ink, ml: .14, dy: -.25 }]] ] });
      const ib = b3.rows[0].spans[1], kc = prog(t, ib.t1 + .05, ib.t1 + .45);
      if (kc > 0) { ctx.save(); ctx.strokeStyle = C.gold; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(ib.x + ib.w / 2, ib.y + ib.h * .5, ib.w * .62, ib.h * .62, -.08, -1.2, -1.2 + TAU * 1.08 * kc); ctx.stroke(); ctx.restore(); label(ctx, 'No.1', ib.x + ib.w * .78, ib.y - 20, { f: 'bebas', s: 64, c: C.gold, a: prog(t, ib.t1 + .3, ib.t1 + .45), rot: -.12 }); }
    } else {
      const TQ = LY[4].start, inQ = E.outB(prog(t, TQ, TQ + .3)), five = t >= LY[5].start - .03;
      sticker(ctx, 'ex_pout', { x: 1500, y: H + 220, h: 1180 * lerp(.8, 1, inQ), rot: .05 + sway, flip: false });
      if (!five) {
        block(ctx, t, { i: 4, x: 180, y: 230, lh: 1.02, anim: 'pop', tEnd: LY[5].start - .03, rows: [
          [['思っちゃ', { f: 'zk', s: 130, c: C.ink }]],
          [['ダメ', { f: 'dela', s: 300, c: C.mag, sh: [10, 10, C.ink], k: 'slam' }], ['なの', { f: 'zk', s: 140, c: C.ink, ml: .1 }], ['？', { f: 'dela', s: 330, c: C.ink, k: 'spin', ml: .02 }]] ] });
      } else {
        const tA = ct(5, '他') - .07, kA = E.outE(prog(t, tA, tA + .5));
        // 軸（傾いた矢印）
        if (kA > 0) { ctx.save(); ctx.translate(690, 560); ctx.rotate(-.14); arrowLine(ctx, -900, 0, -900 + 2100 * kA, 0, C.mag, 10, 40, 1);
          for (let i = -8; i < 12; i++) { const x = i * 100; if (x > -900 + 2100 * kA) break; ctx.fillStyle = C.mag; ctx.fillRect(x - 2, -18, 4, 36); }
          label(ctx, 'AXIS OF OTHERS  /  他人の物差し', -600, 226, { f: 'bebas', s: 36, c: C.mag, tr: .12, a: kA }); ctx.restore(); }
        block(ctx, t, { i: 5, x: 180, y: 190, lh: 1.18, anim: 'pop', rows: [
          [['それじゃ', { f: 'zk', s: 100, c: C.ink }]],
          [['「他人軸」', { f: 'dela', s: 250, c: C.paper, bg: C.ink, pad: .06, k: 'slam', rot: -.02 }]],
          [['ってやつに', { f: 'zk', s: 100, c: C.ink }], ['なるの', { f: 'zk', s: 100, c: C.ink }], ['？', { f: 'dela', s: 150, c: C.mag, k: 'spin' }]] ] });
      }
    }
  }
  ctx.restore();
  // ページ切替の一瞬の白
  FX.flash = Math.max(FX.flash, hit(t, LY[2].start - .03, .12) * .7, hit(t, T0, .2) * .6);
  FX.vig = .14; FX.bloom = .1; FX.grain = .07;
  // サビ前へ：紙が裂ける
  const tear = prog(t, bar(12) - .22, bar(12));
  if (tear > 0) { ctx.save(); const x = lerp(W + 400, -600, E.inC(tear)); torn(ctx, [[x, -20, 1], [W + 500, -20, 0], [W + 500, H + 20, 0], [x + 420, H + 20, 0]], 3, 30, 40); ctx.fillStyle = '#120b1b'; ctx.fill(); ctx.restore(); shake(t, tear * 10); }
});

/* ============================================================
   PRE-CHORUS  22.65 – 37.42   闇が侵食する
   ============================================================ */
scene(bar(12), bar(20), (ctx, t) => {
  const T0 = bar(12), bp = beatPulse(t, .16), kp = kick(t);
  const riser = E.inQ(prog(t, bar(18), bar(20)));
  ctx.save();
  cam(ctx, 1 + kp * .012 + riser * .05, 0);
  // -------- L6 ねえ、待ってよ --------
  if (t < LY[7].start - .03) {
    darkBg(ctx, t, { halfDir: 3 });
    const k = E.outE(prog(t, T0, T0 + .25));
    eyeBand(ctx, 'ex_sing', { x: lerp(W + 900, W / 2, k), y: 610, w: 2300, h: 330, skew: 90, zoom: 1250, bg: C.mag, half: '#8a004b', border: C.white, bw: 12, rot: -.05 });
    block(ctx, t, { i: 6, x: 130, y: 60, lh: 1, anim: 'slam', rows: [[['ねえ、', { f: 'dela', s: 250, c: C.white, sh: [10, 10, C.mag] }]]] });
    block(ctx, t, { i: 6, x: W - 110, y: 770, align: 'r', anim: 'slam', rows: [[['待ってよ', { f: 'dela', s: 280, c: C.gold2, sh: [10, 10, C.ink], o: C.ink, ow: 18 }]]] });
    // PAUSE
    const tp = ct(6, '待') - .05; if (t > tp) { const a = .6 + .4 * Math.sin((t - tp) * 30); ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = C.white; ctx.fillRect(1640, 90, 30, 100); ctx.fillRect(1700, 90, 30, 100); label(ctx, 'PAUSE', 1760, 165, { f: 'dot', s: 44, c: C.white }); ctx.restore(); }
    if (t > ct(6, 'よ')) { FX.glitch = .7; FX.gseed = 6; FX.rgb = 10; }
  }
  // -------- L7 自分勝手に誰かを救った気になって --------
  else if (t < LY[8].start - .03) {
    darkBg(ctx, t, { halfDir: 0, halfSize: 900 });
    const ts = LY[7].start, k = E.outE(prog(t, ts, ts + .3));
    speedLines(ctx, 1450, 420, 70, beatIdx(t, 2), 'rgba(230,0,126,.35)', 520, 200, 30);
    spr(ctx, 'front', { x: lerp(2300, 1440, k), y: 1960, h: 2300 * (1 + bp * .012), ol: [8, C.white], sh: [-34, 22, C.mag] });
    block(ctx, t, { i: 7, x: 120, y: 90, lh: 1.04, anim: 'slam', rows: [
      [['自分勝手に', { f: 'dela', s: 168, c: C.white, sh: [8, 8, C.mag] }]],
      [['誰かを', { f: 'dela', s: 130, c: C.gold2 }]],
      [['救った気', { f: 'dela', s: 216, c: C.ink, bg: C.white, pad: .05 }], ['に', { f: 'dela', s: 120, c: C.white, ml: .1 }]],
      [['なって', { f: 'dela', s: 150, c: C.white, sh: [8, 8, C.mag] }]] ] });
  }
  // -------- L8 それってどうしようもなく、わたしのエゴじゃない？ --------
  else if (t < LY[9].start - .03) {
    const tE = ct(8, 'エ') - .07, inv = t > tE && t < tE + .42;
    if (inv) { fill(ctx, C.mag); halftone(ctx, '#ff7cc0', 1, 900, .7); sunburst(ctx, 620, 600, 28, t * .5, null, 'rgba(255,255,255,.12)'); }
    else darkBg(ctx, t, { halfDir: 1, halfSize: 900 });
    const ts = LY[8].start, k = E.outE(prog(t, ts, ts + .3)), punch = hit(t, tE, .3);
    spr(ctx, 'ex_smirk', { x: lerp(2300, 1480, k), y: H + 190, h: 1200 * (1 + punch * .08), ol: [12, inv ? C.ink : C.white], sh: [-26, 20, inv ? C.ink : C.mag], rot: .03 });
    block(ctx, t, { i: 8, x: 110, y: 70, lh: 1.02, anim: 'pop', rows: [
      [['それってどうしようもなく、', { f: 'zk', s: 78, c: inv ? C.ink : C.paper }]],
      [['わたしの', { f: 'dela', s: 150, c: inv ? C.ink : C.white, k: 'slam' }]],
      [['エゴ', { f: 'dela', s: 440, c: inv ? C.white : C.mag, sh: [16, 16, inv ? C.ink : C.gold], k: 'slam', lhk: .9 }]],
      [['じゃない', { f: 'dela', s: 150, c: inv ? C.ink : C.white }], ['？', { f: 'dela', s: 210, c: C.gold2, k: 'spin' }]] ] });
    impact(ctx, t, tE, 520, 560, C.white, 900, .4);
    shake(t, punch * 22); FX.rgb += punch * 14;
  }
  // -------- L9 綺麗事じゃない、これだって立派な「自分軸」 --------
  else if (t < LY[10].start - .03) {
    const tJ = ct(9, '「') - .07, tK = ct(9, '軸') - .07, phase2 = t >= ct(9, 'こ') - .07;
    darkBg(ctx, t, { halfDir: 3, halfC: phase2 ? C.gold : C.mag, halfA: .4 });
    if (!phase2) {
      const b = block(ctx, t, { i: 9, x: W / 2, y: 250, align: 'c', lh: 1.05, anim: 'pop', tEnd: ct(9, 'こ') - .07, rows: [
        [['綺麗事', { f: 'min', s: 300, c: C.paper, tr: .06 }]], [['じゃない', { f: 'dela', s: 190, c: C.mag, k: 'slam', sh: [10, 10, C.white] }], ['、', { f: 'dela', s: 120, c: C.mag }]] ] });
      // キラキラ → 斬る
      const kb = b.rows[0];
      for (let n = 0; n < 7; n++) { const a = t - (LY[9].start + n * .06); if (a > 0 && t < ct(9, 'じ')) star4(ctx, kb.x - 60 + rnd(41, n) * (kb.w + 120), kb.y + rnd(42, n) * kb.h, (26 + rnd(43, n) * 30) * (1 + .3 * Math.sin(t * 12 + n)), C.gold2, t + n); }
      const ks = prog(t, ct(9, 'じ') - .08, ct(9, 'じ') + .06);
      if (ks > 0) { ctx.save(); ctx.strokeStyle = C.mag; ctx.lineWidth = 34; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(kb.x - 120, kb.y + kb.h * .95); ctx.lineTo(lerp(kb.x - 120, kb.x + kb.w + 120, ks), lerp(kb.y + kb.h * .95, kb.y + kb.h * .12, ks)); ctx.stroke(); ctx.restore(); shake(t, hit(t, ct(9, 'じ') - .08, .2) * 16); }
    } else {
      // 軸：垂直の金のライン
      const kL = E.outE(prog(t, tJ - .12, tJ + .1)), ax = 1010;
      spr(ctx, 'front', { x: 1560, y: H + 30, h: 1040 * (1 + hit(t, tK, .25) * .04), ol: [9, C.white], sh: [-22, 16, C.gold] });
      if (kL > 0) { ctx.fillStyle = C.gold; ctx.fillRect(ax - 7, 0, 14, H * kL); for (let i = 0; i < 22; i++) { const y = i * 52 + 20; if (y > H * kL) break; ctx.fillRect(ax - (i % 5 ? 20 : 38), y, (i % 5 ? 40 : 76), 4); } }
      block(ctx, t, { i: 9, x: 110, y: 170, lh: 1.12, anim: 'pop', rows: [[['これだって', { f: 'zk', s: 110, c: C.paper }]], [['立派な', { f: 'dela', s: 190, c: C.white, sh: [9, 9, C.mag], k: 'slam' }]]] });
      ctx.save(); ctx.fillStyle = C.ink; const kb = prog(t, tJ, tJ + .1); if (kb > 0) { ctx.fillRect(ax - 150, 60, 300, 960 * kb); ctx.strokeStyle = C.gold; ctx.lineWidth = 8; ctx.strokeRect(ax - 150, 60, 300, 960 * kb); } ctx.restore();
      vtext(ctx, t, { i: 9, cols: ['自分軸'], x: ax, y: 110, size: 270, f: 'dela', c: C.gold2, lsp: 1.1, anim: 'slam', lead: .07, exit: 'cut' });
      label(ctx, 'MY AXIS', 110, 640, { f: 'bebas', s: 150, c: 'rgba(212,175,55,.0)', o: 'rgba(212,175,55,.55)', ow: 3, tr: .06, a: prog(t, tK, tK + .15) });
      impact(ctx, t, tK, ax, 540, C.gold2, 1000, .45); shake(t, hit(t, tK, .28) * 20); FX.rgb += hit(t, tK, .25) * 12;
    }
  }
  // -------- L10 言い訳なんていらないから --------
  else {
    darkBg(ctx, t, { halfDir: 3, halfSize: 640 + riser * 500, halfA: .5 + riser * .4, stripeV: 60 + riser * 900, stripeA: .06 + riser * .1 });
    const tN = ct(10, 'な') - .07, tI = ct(10, 'い', 1) - .07;
    eyeBand(ctx, 'ex_prank', { x: W / 2, y: 885, w: 2300, h: 250, skew: -70, zoom: 1100 + riser * 160, bg: C.purple2, border: C.mag, bw: 8, rot: .03, tint: [C.mag, .18, 'source-over'] });
    const b = block(ctx, t, { i: 10, x: 130, y: 70, lh: 1.05, anim: 'slam', tEnd: tI + .0, rows: [
      [['言い訳', { f: 'dela', s: 290, c: C.white, sh: [12, 12, C.mag] }], ['なんて', { f: 'zk', s: 130, c: C.gold2, ml: .15, k: 'pop' }]] ] });
    const sp = b.rows[0].spans[0]; const kx = prog(t, tN, tN + .18);
    if (kx > 0 && t < tI) { ctx.save(); ctx.strokeStyle = C.mag; ctx.lineWidth = 30; ctx.beginPath(); ctx.moveTo(sp.x - 20, sp.y + 20); ctx.lineTo(lerp(sp.x - 20, sp.x + sp.w + 20, sat(kx * 2)), lerp(sp.y + 20, sp.y + sp.h, sat(kx * 2))); if (kx > .5) { ctx.moveTo(sp.x + sp.w + 20, sp.y + 20); ctx.lineTo(lerp(sp.x + sp.w + 20, sp.x - 20, sat(kx * 2 - 1)), lerp(sp.y + 20, sp.y + sp.h, sat(kx * 2 - 1))); } ctx.stroke(); ctx.restore(); }
    if (t >= tI) {
      const tr = lerp(0, .34, E.inQ(prog(t, tI, bar(20)))), fl = (beatIdx(t, 4) % 2 === 0);
      block(ctx, t, { i: 10, x: W / 2, y: 250 - riser * 30, align: 'c', anim: 'slam', scale: 1 + riser * .12, rows: [[['いらないから', { f: 'dela', s: 230, c: (riser > .45 && fl) ? C.mag : C.white, tr, sh: [12, 12, (riser > .45 && fl) ? C.white : C.mag] }]]] });
    }
    shake(t, riser * 9); FX.rgb += riser * 9; FX.flash = Math.max(FX.flash, riser > .5 ? beatPulse(t, .06, 2) * .16 * riser : 0);
  }
  ctx.restore();
  FX.flash = Math.max(FX.flash, hit(t, T0, .18) * .85); FX.vig = .5; FX.bloom = .26; FX.rgb += 2 + kp * 3;
});

/* ============ BREAK  37.42 – 39.27  無音、火種 ============ */
scene(bar(20), bar(21), (ctx, t) => {
  fill(ctx, C.black);
  const tw = ct(11, 'わ') - .07, k = prog(t, bar(20) + .1, bar(21));
  glow(ctx, W / 2, 700, 90 + k * 160, C.gold2, .5 * k); sparkler(ctx, t, { x: W / 2, y: 700, power: .3 + k * 1.1, seed: 2, scale: .8 + k * .6 });
  ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(W / 2, 700, 7 + k * 6, 0, TAU); ctx.fill();
  block(ctx, t, { i: 11, x: W / 2, y: 330, align: 'c', anim: 'soft', tEnd: bar(21), rows: [[['わたしは', { f: 'min', s: 150, c: C.paper, tr: .12 }]]] });
  FX.vig = .7; FX.bloom = .5; FX.grain = .08; FX.zoom = 1 + k * .04;
});
