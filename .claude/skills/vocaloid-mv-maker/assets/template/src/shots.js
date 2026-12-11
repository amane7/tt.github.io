'use strict';
/* ============================================================
   MV kit — shots: 絵コンテ（storyboard.js）→ カット
   1) 歌詞マークアップと自動改行   2) 自動組版 typeset   3) STORY ランナー   4) カット雛形 SHOT.*
   どのカットも 16:9 と 9:16 の両方のレイアウトを持つ（hv(横, 縦)）。
   ============================================================ */
const SHOT = {};
const CUT_LEAD = .03;      // 行の歌い出しの少し前でカットを切る
const TXT_LEAD = .07;      // 文字は歌われる少し前に出す（block の lead と同じ）

/* ---------- 1) 歌詞マークアップ ----------
   'A|B'  行を分ける      '[x]' 強調      '[[x]]' 主役の語（最大・叩き込み）
   'A||B' ページ送り（1つの歌詞行を2画面に分ける）
   句読点や空白は書かなくてもよい（書かなかった文字は表示されない）。 */
function parseMarkup(str) {
  return str.split('||').map(pg => pg.split('|').map(row => {
    const spans = []; let m; const re = /\[\[(.+?)\]\]|\[(.+?)\]|([^\[\]]+)/g;
    while ((m = re.exec(row))) { const s = m[1] ?? m[2] ?? m[3]; if (s.trim()) spans.push({ str: s.trim(), lv: m[1] != null ? 2 : m[2] != null ? 1 : 0 }); }
    return spans;
  }).filter(r => r.length));
}
/* マークアップが無い行は、文字の種類（漢字・かな）、句読点、歌の「間」から自動的に行を分ける */
const NO_HEAD = new Set('、。，．？！?!」』）)ー〜～…っゃゅょぁぃぅぇぉッャュョァィゥェォんン・');
const KIND = c => /[一-鿿々〆]/.test(c) ? 'K' : /[ァ-ヺー]/.test(c) ? 'T' : /[ぁ-ゟ]/.test(c) ? 'H' : /[A-Za-z0-9'’]/.test(c) ? 'L' : /\s|　/.test(c) ? 'S' : 'P';
const SUFFIX = new Set(['って', 'ない', 'ます', 'です', 'だけ', 'から', 'まで', 'けど', 'たら', 'なら', 'よう', 'ように', 'でも', 'とか', 'たい', 'てる', 'てた', 'ている', 'した', 'して', 'する', 'れる', 'られ', 'しょう', 'でしょ', 'だって', 'じゃ', 'なく', 'なら', 'ごと', 'まま', 'くらい', 'ぐらい', 'ほど', 'たち', 'さえ', 'しか', 'のに', 'ので', 'こと', 'もの', 'しょ', 'しょう', 'ましょ', 'として', 'だと', 'だとか', 'だなんて', 'なんて', 'みたい']);
const DET = new Set(['この', 'その', 'あの', 'どの']), HEADW = new Set(['この', 'その', 'あの', 'どの', 'こんな', 'そんな', 'あんな', 'どんな', 'もう', 'まだ', 'ただ', 'きっと', 'ずっと', 'もっと', 'そう', 'どう', 'ねえ', 'ねぇ', 'ほら', 'でも', 'だって', 'むしろ', 'ぜんぶ', 'いつか', 'いつも', 'だから']);
function autoRows(i, maxChars) {
  const ch = LY[i].chars.map(c => c[0]), tm = LY[i].chars.map(c => c[1]), n = ch.length; if (!n) return [];
  const text = ch.join(''), kd = ch.map(c => KIND(c[c.length - 1])), kd0 = ch.map(c => KIND(c[0]));
  const wt = k => kd[k] === 'S' ? 0 : kd[k] === 'L' ? .55 * ch[k].length : kd[k] === 'P' ? .5 : 1;     // 行の長さへの寄与（英数字は細い）
  const pre = [0]; for (let k = 0; k < n; k++) pre.push(pre[k] + wt(k)); const vis = pre[n];
  // 単語の境界（Intl.Segmenter）: かな同士の間で切ってよい場所の手がかり
  const segAt = new Map(); if (typeof Intl !== 'undefined' && Intl.Segmenter) { let pos = 0; const idx = []; ch.forEach((c, k) => { idx[pos] = k; pos += c.length; }); for (const sg of new Intl.Segmenter('ja', { granularity: 'word' }).segment(text)) if (idx[sg.index] != null) segAt.set(idx[sg.index], sg.segment); }
  // good(k) = k と k+1 の間で切るときの点（大きいほど良い）
  const PARTICLE = 'はがをにでともへのて';
  const good = k => {
    const a = ch[k], b = ch[k + 1], ka = kd[k], kb = kd0[k + 1]; let g = Math.min(.6, tm[k + 1] - tm[k]) * 3;
    if (NO_HEAD.has(b[0]) || '「『（(っッ'.includes(a)) return g - 9;
    if (kb === 'S') return g + 2.5; if (ka === 'S') return g + 2.5;
    if ('、。，．？！?!」』）)…―—'.includes(a)) return g + 2.5;
    if (ka === 'L' && kb === 'L') return g - 9;
    if (ka === 'K' && kb === 'K') return g - 7; if (ka === 'T' && kb === 'T') return g - 9;
    if (ka === 'K' && kb === 'H') return g - 5;
    if (ka === 'H' && (kb === 'K' || kb === 'T' || kb === 'L')) {
      if ('おご'.includes(a) && kb === 'K' && kd[k - 1] !== 'K') return g - 5;                 // ご覧・お願い
      if (kb === 'K' && kd[k - 1] === 'K' && !'はがをにでともへのや'.includes(a)) return g - 6;   // 言い訳・使い切る（漢字+かな1字+漢字）
      if (k >= 1 && DET.has(ch[k - 1] + a) && (k < 2 || kd[k - 2] !== 'H' || segAt.has(k - 1))) return g - 4;                  // この痛み・その瞬間
      return g + 2;
    }
    if (ka === 'H' && kb === 'H') {
      if ('おご'.includes(b) && kd0[k + 2] === 'K') return g + 1.5;                       // ご覧・お願い
      const sg = segAt.get(k + 1), n2 = ch.slice(k + 1, k + 3).join(''), n3 = ch.slice(k + 1, k + 4).join('');
      if (HEADW.has(sg) || (HEADW.has(n2) && sg) || (HEADW.has(n3) && sg)) return g + 1.5;   // この・きっと・むしろ … は句の頭
      if (!sg) return g - 8;                                                                 // 単語の途中
      if (sg.length < 2 || SUFFIX.has(sg) || SUFFIX.has(n2) || SUFFIX.has(n3)) return g - 5;   // 助詞・助動詞の前
      let near = false; for (let j = k; j >= Math.max(0, k - 3); j--) { if (kd[j] === 'K') { near = true; break; } if (kd[j] !== 'H') break; }
      return g + (near && !PARTICLE.includes(a) ? -4 : PARTICLE.includes(a) ? -.5 : -1.5);    // 活用語尾の途中は避ける
    }
    return g - 1;
  };
  const over = len => len <= maxChars ? 0 : len <= maxChars + 3 ? 1.5 * (len - maxChars) : 4.5 + 6 * (len - maxChars - 3);
  const solve = rows => {
    const target = vis / rows, INF = 1e9, dp = Array.from({ length: rows + 1 }, () => new Array(n + 1).fill(INF)), bk = Array.from({ length: rows + 1 }, () => new Array(n + 1).fill(-1));
    dp[0][0] = 0;
    for (let r = 1; r <= rows; r++) for (let e = 1; e <= n; e++) for (let s = r - 1; s < e; s++) {
      if (dp[r - 1][s] >= INF) continue; const len = pre[e] - pre[s]; if (len < .9) continue;
      const c = dp[r - 1][s] + Math.pow(len - target, 2) * .12 + over(len) + (len < 2 ? 2 : 0) + (r > 3 ? 2.3 : .8) - (e < n ? good(e - 1) : 0);
      if (c < dp[r][e]) { dp[r][e] = c; bk[r][e] = s; }
    }
    if (dp[rows][n] >= INF) return null;
    const cuts = []; let e = n; for (let r = rows; r > 0; r--) { const s = bk[r][e]; cuts.unshift([s, e]); e = s; }
    return { cost: dp[rows][n], cuts };
  };
  const r0 = Math.max(1, Math.ceil(vis / maxChars)); let best = null;
  for (let r = Math.max(1, r0 - 1); r <= Math.min(4, r0 + 2); r++) { const A = solve(r); if (A && (!best || A.cost < best.cost - 1e-9)) best = A; }
  if (!best) return [[{ str: text.trim(), lv: 0 }]];
  return best.cuts.map(([s, e2]) => [{ str: ch.slice(s, e2).join('').trim(), lv: 0 }]).filter(r => r[0].str);
}

/* ---------- 2) 自動組版 ----------
   R: {x,y,w,h,align:'l'|'c'|'r',valign:'t'|'c'|'b'}   st: 文字スタイル（TS.* を参照。レベル別 [普通, 強調, 主役]）
   各行を枠の幅いっぱいまで大きくし（上限 cap）、全体が枠の高さを超えたら縮める。主役の語には衝撃（揺れ・色ずれ・リング）。 */
function typeset(ctx, t, S, R, st, dryPg) {
  const pg = dryPg || S.pageAt(t); if (!pg) return null;
  const rel = st.rel || [1, 1.22, 1.6], cap = st.cap || hv([124, 200, 330], [118, 190, 310]), pad = st.pad || [0, 0, 0], tr = st.tr || [0, 0, 0];
  const lv = [], rows = pg.rows.map(row => {
    const mx = Math.max(...row.map(s => s.lv)); let nat = 0;
    row.forEach((s, k) => { nat += textW(st.f[s.lv], rel[s.lv], s.str, tr[s.lv]) + 2 * pad[s.lv] * rel[s.lv] + (k ? .08 * rel[s.lv] : 0); });
    const sc = Math.min(R.w / nat, cap[mx] / rel[mx]);
    if (window.LINT && !dryPg && sc * rel[0] < hv(50, 46) && row.some(s => s.lv === 0)) window.LINT.push({ t: +t.toFixed(2), i: pg.i, side: 'small', text: row.map(s => s.str).join(''), box: [Math.round(sc * rel[0])] });
    lv.push(row.map(s => s.lv));
    return row.map((s, k) => { const size = sc * rel[s.lv], o = { f: st.f[s.lv], s: size, c: st.c[s.lv], k: st.anim[s.lv], tr: tr[s.lv], ml: k ? .08 : 0 };
      const sh = st.sh && st.sh[s.lv]; if (sh) o.sh = [size * (st.shk || .055), size * (st.shk || .055), sh];
      const oc = st.o && st.o[s.lv]; if (oc) { o.o = oc; o.ow = size * (st.owk || .12); }
      const bg = st.bg && st.bg[s.lv]; if (bg) { o.bg = bg; o.pad = pad[s.lv] || .06; }
      if (st.sk && st.sk[s.lv]) o.sk = st.sk[s.lv]; if (st.rot && st.rot[s.lv]) o.rot = st.rot[s.lv];
      if (mx > s.lv) o.dy = st.dyk ?? -.04;
      return [s.str, o]; });
  });
  const al = R.align || 'l', x = al === 'c' ? R.x + R.w / 2 : al === 'r' ? R.x + R.w : R.x;
  const o = { i: pg.i, cur: pg.cur, x, y: R.y, align: al === 'l' ? null : al, lh: st.lh ?? 1.08, anim: st.anim[0], rows, fitH: R.h, tEnd: pg.t1, exit: 'cut', seed: S.seed + pg.n * 13, rot: R.rot, alpha: R.alpha };
  if (dryPg) return block(ctx, t, Object.assign(o, { dry: true }));
  if (R.valign && R.valign !== 't') { const d = block(ctx, t, Object.assign({}, o, { dry: true })); o.y = R.y + (R.h - d.h) * (R.valign === 'c' ? .5 : 1); }
  const info = block(ctx, t, o); info.page = pg; info.hero = [];
  info.rows.forEach((r, a) => r.spans.forEach((sp, b) => { sp.lv = lv[a][b]; if (sp.lv === 2) info.hero.push(sp); }));
  if (st.punch !== false) for (const sp of info.hero) {
    const h = hit(t, sp.t0, .28); if (h < .01) continue;
    shake(t, h * (st.punch ?? 15)); FX.rgb += h * 11;
    if (st.ring !== false) impact(ctx, t, sp.t0, sp.x + sp.w / 2, sp.y + sp.h / 2, st.ring || C.white, Math.max(500, sp.w), .4);
  }
  return info;
}
/* 文字スタイル。色は描画時の C を見るので関数にしてある。 */
const TS = {
  // 白地に黒文字。主役は黒ベタの札
  paper: () => ({ f: ['zk', 'dela', 'dela'], c: [C.ink, C.key, C.paper], bg: [null, null, C.ink], pad: [0, 0, .07], anim: ['pop', 'pop', 'slam'], lh: 1.14, ring: false, punch: 6 }),
  // 暗い地に白。強調は差し色、主役はキーカラー＋白い影
  dark: () => ({ f: ['dela', 'dela', 'dela'], c: [C.white, C.accL, C.key], sh: [C.key, C.ink, C.white], anim: ['slam', 'slam', 'slam'] }),
  // 暗い地に白。主役は白ベタに黒文字
  plate: () => ({ f: ['dela', 'dela', 'dela'], c: [C.white, C.accL, C.ink], sh: [C.key, C.ink, null], bg: [null, null, C.white], pad: [0, 0, .05], anim: ['slam', 'pop', 'slam'] }),
  // キーカラーの地に黒
  onKey: () => ({ f: ['dela', 'dela', 'dela'], c: [C.ink, C.white, C.white], sh: [null, C.ink, C.ink], o: [null, null, C.ink], anim: ['slam', 'slam', 'slam'], ring: C.ink }),
  // 差し色（金など）の地に黒
  onAcc: () => ({ f: ['dela', 'dela', 'dela'], c: [C.ink, C.key, C.key], sh: [C.white, C.ink, C.ink], o: [null, null, C.ink], anim: ['slam', 'slam', 'slam'], ring: C.white }),
  // サビ：太い縁取り＋影
  hero: () => ({ f: ['dela', 'dela', 'dela'], c: [C.white, C.key, C.accL], sh: [C.key, C.white, C.ink], o: [null, null, C.ink], anim: ['slam', 'slam', 'slam'], lh: 1.03 }),
  // 色が切り替わる地：全部に黒縁
  pop: () => ({ f: ['dela', 'dela', 'dela'], c: [C.white, C.accL, C.key], sh: [C.ink, C.ink, C.ink], o: [C.ink, C.ink, C.ink], owk: .16, anim: ['spin', 'slam', 'slam'], ring: C.ink }),
  // 静かな場面：明朝
  soft: () => ({ f: ['min', 'min', 'min'], c: [C.paper, C.accL, C.white], anim: ['soft', 'soft', 'soft'], tr: [.06, .06, .06], cap: hv([104, 140, 190], [100, 130, 176]), lh: 1.3, punch: false, ring: false }),
  // モニター：ドット文字
  hud: () => ({ f: ['zk', 'dela', 'dela'], c: [C.paper, C.accL, C.key], sh: [null, null, C.white], bg: [null, null, null], anim: ['type', 'pop', 'slam'] }),
};

/* ---------- 3) STORY ランナー ---------- */
let STORY_SRC = [];
function STORY(list) { STORY_SRC = list; }
function sprPick(e, role) {
  const S = window.SONG || {}, alt = role === 'full' ? 'bust' : 'full';
  const n = e.spr ?? S[role] ?? sprByRole(role)[0] ?? S[alt] ?? sprByRole(alt)[0];
  if (!n || !SPR[n]) throw new Error(`storyboard: スプライト "${n}" がありません（assets/art/meta.json: ${Object.keys(SPR).join(', ')}）`);
  return n;
}
function buildStory() {
  const S0 = window.SONG || {}, ents = STORY_SRC.filter(e => !e.only || e.only === (VERT ? 'v' : 'h'));
  const used = new Set(); window.STORY_WARN = [];
  ents.forEach((e, n) => {
    e.lines = e.i == null ? [] : [].concat(e.i);
    e.lines.forEach(i => { if (!LY[i]) throw new Error(`storyboard[${n}]: 歌詞行 ${i} はありません（0〜${LY.length - 1}）`); used.add(i); });
    e.a = e.at != null ? e.at : e.bar != null ? bar(e.bar) : e.lines.length ? LY[e.lines[0]].start - (e.lead ?? CUT_LEAD) : n === 0 ? 0 : null;
    if (e.a == null) throw new Error(`storyboard[${n}] (${e.shot}): 歌詞行が無いカットには at:（秒）か bar:（小節）が必要です`);
    if (!SHOT[e.shot]) throw new Error(`storyboard[${n}]: shot "${e.shot}" はありません（${Object.keys(SHOT).join(', ')}）`);
    if (e.spr && !SPR[e.spr]) throw new Error(`storyboard[${n}]: スプライト "${e.spr}" がありません（${Object.keys(SPR).join(', ')}）`);
  });
  if (ents.length) ents[0].a = Math.min(ents[0].a, 0);
  if (VERT && S0.short) {   // ショートは 1 コマ目から最初のカットを見せる（short.from の直後 0.5 秒以内に始まるカットを from まで前に伸ばす）
    const k = ents.findIndex(e => e.a > S0.short.from && e.a - S0.short.from <= .5);
    if (k >= 0 && (k === 0 || ents[k - 1].a + .05 < S0.short.from)) ents[k].a = S0.short.from;
  }
  ents.forEach((e, n) => {
    const nx = ents[n + 1]; e.b = e.to ?? (nx ? nx.a : DUR + 2);
    if (nx && nx.a <= e.a + .05) throw new Error(`storyboard[${n + 1}] (${nx.shot}): 開始 ${nx.a.toFixed(2)}s が前のカット ${e.a.toFixed(2)}s より後になっていません（順番か at: を確認）`);
    // ページに展開
    const pages = []; const maxC = e.max ?? hv(9, 7);
    e.lines.forEach((i, k) => {
      const src = Array.isArray(e.text) ? e.text[k] : (e.lines.length === 1 ? e.text : null), text = lineText(i);
      const pgs = src ? parseMarkup(src) : [autoRows(i, maxC)]; let cur = 0;
      pgs.forEach((rows, p) => {
        const cur0 = cur; let first = -1;
        rows.forEach(r => r.forEach(sp => { const idx = text.indexOf(sp.str, cur); if (idx < 0) throw new Error(`storyboard[${n}] 行${i}:「${sp.str}」が歌詞「${text}」の中に（この順番では）見つかりません`); if (first < 0) first = idx; cur = idx + sp.str.length; }));
        if (first < 0) return;
        pages.push({ i, rows, cur: cur0, t0: (k === 0 && p === 0) ? e.a : LY[i].chars[first][1] - TXT_LEAD - CUT_LEAD, n: pages.length });
      });
    });
    pages.forEach((p, k) => { p.t1 = pages[k + 1] ? pages[k + 1].t0 : e.b; });
    const ctx0 = { e, o: e, a: e.a, b: e.b, n, pages, lines: e.lines, seed: 101 + n * 37, flip: e.side === 'l',
      pageAt(t) { let r = pages[0] || null; for (const p of pages) if (t >= p.t0) r = p; return r; },
      text(ctx, t, R, st) { return typeset(ctx, t, ctx0, R, st); },
      textH(ctx, R, st) { if (ctx0._th == null) { let h = 0; for (const p of pages) { const d = typeset(ctx, 0, ctx0, R, st, p); if (d) h = Math.max(h, d.h); } ctx0._th = h; } return ctx0._th; },   // このカットでいちばん背の高いページの高さ
      spr(role) { return sprPick(e, role); } };
    e.S = ctx0;
    SCENES.push({ a: e.a, b: e.b, z: e.z || 0, fn: (ctx, t) => { SHOT[e.shot](ctx, t, ctx0); if (e.draw) e.draw(ctx, t, ctx0); } });
  });
  if (!VERT) for (let i = 0; i < LY.length; i++) if (!used.has(i)) window.STORY_WARN.push(`歌詞行 ${i}「${LY[i].text}」がどのカットにも入っていません`);
  window.CUTS = ents.map((e, n) => ({ n, a: +e.a.toFixed(3), b: +Math.min(e.b, DUR).toFixed(3), shot: e.shot, lines: e.lines, text: e.lines.map(i => LY[i].text).join(' / ') }));
  // ショート版：曲名タグと終わりの暗転
  const sh = S0.short;
  if (VERT && sh) {
    if (sh.tag !== false && S0.title) SCENES.push({ a: sh.from, b: sh.from + (sh.tagDur ?? 7), z: 10, fn: (ctx, t) => {
      const k = E.outE(prog(t, sh.from + .15, sh.from + .55)) * (1 - prog(t, sh.from + (sh.tagDur ?? 7) - .4, sh.from + (sh.tagDur ?? 7)));
      if (k <= 0) return; ctx.save(); ctx.globalAlpha = k; const str = S0.title + (S0.credit ? '  ' + S0.credit : ''); ctx.font = fontStr('zk', 34); const w = ctx.measureText(str).width + 64;
      ctx.fillStyle = rgba(C.ink, .82); rrect(ctx, 58 - (1 - k) * 80, 174, w, 62, 31); ctx.fill(); ctx.fillStyle = C.accL; ctx.beginPath(); ctx.arc(90 - (1 - k) * 80, 205, 9, 0, TAU); ctx.fill();
      label(ctx, str, 112 - (1 - k) * 80, 217, { f: 'zk', s: 34, c: C.white }); ctx.restore(); } });
    SCENES.push({ a: sh.to - .5, b: sh.to + 1, z: 11, fn: (ctx, t) => { FX.dark = Math.max(FX.dark, E.inQ(prog(t, sh.to - .45, sh.to - .05))); } });
  }
}

/* ---------- 4) カット雛形 ----------
   SHOT.name(ctx, t, S)   S.o = 絵コンテの行（オプション）, S.a/S.b = カットの始点/終点, S.text(...) = 歌詞の組版
   共通オプション: spr（スプライト名）, side:'l'（キャラを左へ）, tone:0|1|2（配色違い）, text, draw(ctx,t,S)（上に描き足す） */
const cutIn = (t, S, d = .3) => E.outE(prog(t, S.a, S.a + d));
/* キャラ（右 or 下）とテキスト枠（左 or 上）の標準配置 */
function stdLayout(S, o = {}) {
  const fl = S.flip, fw = o.fw ?? hv(400, 560);
  const fx = hv(fl ? 470 : 1450, 540), fy = o.fy ?? hv(470, 1230);
  const R = VERT ? { x: 70, y: o.ty ?? 300, w: 940, h: o.th ?? 600, align: o.align || 'l' }
    : fl ? { x: 900, y: o.ty ?? 90, w: 920, h: o.th ?? 900, align: 'r' } : { x: 100, y: o.ty ?? 90, w: 920, h: o.th ?? 900, align: 'l' };
  return { fx, fy, fw, R, dir: fl ? -1 : 1, topMin: hv(o.topMin ?? 16, null) };
}
/* 縦（9:16）は歌詞が上・キャラが下。歌詞ブロックの下端より上に頭が出ないよう、キャラを下げる（下がりすぎるなら縮める）。
   戻り値を chr / sticker のオプションに混ぜる:  chr(ctx, name, { fx, fy, fw, ...under(ctx, S, R, st) }) */
function under(ctx, S, R, st, allow = 50) { return VERT ? { topMin: R.y + S.textH(ctx, R, st) - allow, fyCap: 1500 } : {}; }

// ---- paper : 紙の世界。落ち着いたAメロ、語りかけ、説明的な行に
SHOT.paper = (ctx, t, S) => {
  const o = S.o, L = stdLayout(S, { fw: hv(430, 600), ty: hv(150, 320), th: hv(850, 590) }), k = E.outB(cutIn(t, S, .4)), name = S.spr('bust'), sec = (LY[S.lines[0]] || {}).sec || '';
  ctx.save(); cam(ctx, 1.02 + (t - S.a) * .0035, (S.n % 2 ? .012 : -.01));
  sketchBg(ctx, t, o.tone ? mix(C.paper, C.key, .07) : C.paper, o.header ?? `LYRIC SHEET : ${(window.SONG || {}).title || ''} / ${String(sec).toUpperCase()}`);
  if (S.o.mid) S.o.mid(ctx, t, S);
  const g = sticker(ctx, name, { fx: L.fx, fy: L.fy + (1 - k) * 700, fw: L.fw, topMin: hv(60, null), ...under(ctx, S, L.R, TS.paper()), rot: (S.n % 2 ? -.02 : .03) + Math.sin(t * 1.7) * .012, flip: o.flipSpr });
  tape(ctx, g.fx - L.dir * g.fw * .9, g.top + 60 + (1 - k) * 700, 190, 46, -.5 * L.dir, rgba(S.n % 2 ? C.acc : C.key, .55));
  const info = S.text(ctx, t, L.R, TS.paper());
  if (info) for (const r of info.rows) for (const sp of r.spans) if (sp.lv === 1) { const kk = prog(t, sp.t1 + .08, sp.t1 + .4); if (kk > 0) scribble(ctx, sp.x - 6, sp.base + sp.h * .12, sp.x + sp.w + 10, sp.base + sp.h * .1, sp.h * .05, 14, C.key, Math.max(4, sp.h * .045), kk, S.seed); }
  ctx.restore();
  FX.flash = Math.max(FX.flash, hit(t, S.a, .16) * .6); FX.vig = .14; FX.bloom = .1; FX.grain = .07;
};
// ---- dark : 暗転した世界にバストアップ。Bメロ、問いかけ、決意
SHOT.dark = (ctx, t, S) => {
  const o = S.o, L = stdLayout(S), k = cutIn(t, S), kp = kick(t), bp = beatPulse(t, .16), name = S.spr('bust'), tone = o.tone || 0;
  ctx.save(); cam(ctx, 1 + kp * .012, 0);
  darkBg(ctx, t, { halfDir: [3, 0, 1][tone % 3], halfC: tone === 2 ? C.acc : C.key, halfSize: hv(tone ? 900 : 640, 1000) });
  if (o.lines !== false) speedLines(ctx, L.fx, L.fy, 70, beatIdx(t, 2) + S.n, rgba(C.key, .3), hv(520, 620), 200, 30);
  if (S.o.mid) S.o.mid(ctx, t, S);
  chr(ctx, name, { fx: lerp(L.fx + L.dir * hv(900, 0), L.fx, k), fy: L.fy + (VERT ? (1 - k) * 500 : 0), fw: L.fw * (1 + bp * .012), topMin: L.topMin, ...under(ctx, S, L.R, (o.plate ? TS.plate : TS.dark)()), ol: [hv(12, 10), C.white], sh: [-26 * L.dir, 20, tone === 2 ? C.acc : C.key], rot: .03 * L.dir, flip: o.flipSpr });
  S.text(ctx, t, L.R, (o.plate ? TS.plate : TS.dark)());
  ctx.restore();
  FX.flash = Math.max(FX.flash, hit(t, S.a, .18) * .7); FX.vig = .5; FX.bloom = .26; FX.rgb += 2 + kp * 3;
};
// ---- eyes : 目元のカットイン。短い一言、呼びかけ、サビ直前の「溜め」
SHOT.eyes = (ctx, t, S) => {
  const o = S.o, k = cutIn(t, S, .25), name = S.spr('bust'), tone = o.tone || 0, rise = o.riser ? E.inQ(prog(t, S.a, S.b)) : 0;
  ctx.save(); cam(ctx, 1 + kick(t) * .012 + rise * .05, 0);
  darkBg(ctx, t, { halfDir: 3, halfSize: hv(640, 900) + rise * 500, halfA: .5 + rise * .4, stripeV: 60 + rise * 900, stripeA: .06 + rise * .1 });
  if (S.o.mid) S.o.mid(ctx, t, S);
  const by = hv(o.top ? 250 : 820, 1180), bh = hv(330, 470);
  eyeBand(ctx, name, { x: lerp(W + 900, W / 2, k), y: by, w: W + 400, h: bh, skew: hv(90, 60) * (S.n % 2 ? -1 : 1), zoom: hv(1150, 900) + rise * 160 + (t - S.a) * 14, bg: tone === 2 ? C.acc : tone === 1 ? C.base2 : C.key, half: tone === 2 ? C.accD : C.keyD, border: C.white, bw: 10, rot: (S.n % 2 ? .03 : -.04), flip: o.flipSpr, tint: tone === 1 ? [C.key, .18, 'source-over'] : null });
  const R = VERT ? { x: 70, y: 300, w: 940, h: 600, align: 'l', valign: 'b' } : o.top ? { x: 110, y: 470, w: 1700, h: 540, align: 'r' } : { x: 110, y: 70, w: 1700, h: 560, align: 'l', valign: 'c' };
  S.text(ctx, t, R, Object.assign(TS.dark(), { cap: hv([150, 230, 330], [130, 200, 310]) }));
  ctx.restore();
  shake(t, rise * 9); FX.rgb += 2 + rise * 9; if (rise > .5) FX.flash = Math.max(FX.flash, beatPulse(t, .06, 2) * .16 * rise);
  FX.flash = Math.max(FX.flash, hit(t, S.a, .18) * .8); FX.vig = .5; FX.bloom = .26;
};
// ---- burst : サビの主役カット。集中線・火の粉・（fire:true で）炎。tone 0=暗 1=キーカラー 2=差し色
SHOT.burst = (ctx, t, S) => {
  const o = S.o, tone = o.tone || 0, kp = kick(t), bp = beatPulse(t, .15), k = cutIn(t, S), name = S.spr('full'), fl = S.flip, dir = fl ? -1 : 1;
  const fx = hv(fl ? 440 : 1490, 560), fy = hv(430, 1270), fw = hv(290, 390);
  ctx.save(); cam(ctx, 1 + kp * .02 + hit(t, S.a, .3) * .06, Math.sin(t * 1.3) * .006);
  if (tone === 2) { fill(ctx, C.accL); sunburst(ctx, fx, fy + 130, 36, t * .4, null, 'rgba(255,255,255,.42)'); halftone(ctx, C.accD, 3, hv(760, 1000), .8); halftone(ctx, '#ffffff', 2, 420, .6); }
  else if (tone === 1) { fill(ctx, C.key); sunburst(ctx, fx, fy + 130, 36, t * .4, null, 'rgba(255,255,255,.14)'); halftone(ctx, C.keyD, 3, hv(760, 1000), .8); halftone(ctx, mix(C.key, '#ffffff', .8), 2, 420, .5); }
  else chorusBg(ctx, t, { cx: fx, cy: fy + 130 });
  speedLines(ctx, fx, fy + 90, 80, beatIdx(t, 2) + 5, tone === 1 ? rgba(C.ink, .28) : rgba(C.key, .3), hv(560, 640), 240, 28);
  const R = VERT ? { x: 60, y: 290, w: 960, h: 640, align: 'l' } : fl ? { x: 860, y: 70, w: 980, h: 940, align: 'r' } : { x: 90, y: 70, w: 980, h: 940, align: 'l' };
  const st = Object.assign((tone === 1 ? TS.onKey : tone === 2 ? TS.onAcc : TS.hero)(), { cap: hv([150, 230, 440], [130, 200, 330]), lh: 1.02 });
  const heroT = o.fireAt ?? (S.pages.length ? S.pages[S.pages.length - 1].t0 : S.a), moe = o.fire ? prog(t, heroT, heroT + .5) : 0;
  const fireH = VERT ? 760 : clamp(H - (R.y + S.textH(ctx, R, st)) + 70, 300, 560);      // 16:9 は炎を歌詞ブロックの下に収める（行数が多いと低くなる）
  if (moe > 0) flames(ctx, t, { y: H + 40, h: fireH * E.outC(moe) * (1 + bp * .08), seed: 3, speed: 1.5, colors: tone === 2 ? [C.keyD, C.key, C.keyL, '#ffffff'] : tone === 1 ? [C.ink, mix(C.key, C.ink, .75), C.acc, C.accL] : [C.base2, C.key, C.acc, C.accL] });
  if (S.o.mid) S.o.mid(ctx, t, S);
  chr(ctx, name, { fx: fx + Math.sin(t * 2.2) * 8, fy, fw: fw * (1 + bp * .014) * lerp(1.5, 1, k), ...under(ctx, S, R, st, 90), ol: [9, C.white], sh: [-36 * dir, 24, tone === 1 ? C.ink : C.key], rot: Math.sin(t * BEAT * 6.8) * .01, flip: o.flipSpr, tint: moe > 0 ? [tone === 2 ? C.key : C.acc, .12 * moe, 'source-atop'] : null });
  embers(ctx, t, { n: 80, seed: 11, color: tone === 2 ? ['#fff', C.key, C.ink] : [C.accL, '#fff', tone === 1 ? C.ink : C.keyL], size: 6, rise: hv(1100, 1700), alpha: .9, mode: tone === 2 ? 'source-over' : 'lighter' });
  S.text(ctx, t, R, st);
  ctx.restore();
  FX.flash = Math.max(FX.flash, hit(t, S.a, .2) * .9); FX.rgb += 2 + kp * 5 + hit(t, S.a, .3) * 16; shake(t, hit(t, S.a, .3) * 26 + moe * (2 + bp * 5));
  FX.bloom = .3 + moe * .12; FX.vig = .42;
};
// ---- slam : 文字だけで殴る。短い決め台詞、韻の連打。tone 0=黒 1=キーカラー 2=差し色 3=白
SHOT.slam = (ctx, t, S) => {
  const o = S.o, tone = o.tone || 0, kp = kick(t);
  ctx.save(); cam(ctx, 1 + kp * .016 + hit(t, S.a, .25) * .05, (S.n % 2 ? .012 : -.012));
  if (tone === 1) { fill(ctx, C.key); halftone(ctx, C.keyD, 1, hv(1000, 900), .6); stripes(ctx, rgba(C.ink, .1), 100, t * 300, -.5, .5); }
  else if (tone === 2) { fill(ctx, C.acc); sunburst(ctx, W / 2, H / 2, 30, t * .6, null, 'rgba(255,255,255,.28)'); halftone(ctx, C.accD, 3, hv(620, 900), .6); }
  else if (tone === 3) { paperBg(ctx, C.paper); halftone(ctx, rgba(C.key, .5), 0, hv(900, 800), .6); }
  else { fill(ctx, C.black); radial(ctx, W / 2, H / 2, hv(1000, 1100), rgba(C.base2, .5), 'rgba(0,0,0,0)'); halftone(ctx, C.key, 0, hv(900, 700), .45); stripes(ctx, 'rgba(255,255,255,.035)', 90, t * 400, -.6, .3); }
  if (S.o.mid) S.o.mid(ctx, t, S);
  const R = VERT ? { x: 70, y: 330, w: 940, h: 1080, align: 'c', valign: 'c' } : { x: 130, y: 90, w: 1660, h: 900, align: 'c', valign: 'c' };
  const st = Object.assign((tone === 1 ? TS.onKey : tone === 2 ? TS.onAcc : tone === 3 ? TS.paper : TS.dark)(), { cap: hv([190, 300, 470], [170, 260, 400]), lh: 1.04 });
  const info = S.text(ctx, t, R, st);
  if (info) for (const sp of info.hero) slashLine(ctx, t, sp.t0, W / 2, sp.y + sp.h / 2, (S.n % 2 ? .3 : -.3), tone === 0 ? C.accL : C.white, 2800, 30);
  ctx.restore();
  FX.flash = Math.max(FX.flash, hit(t, S.a, .12) * .7); FX.rgb += 2 + kp * 4; FX.bloom = .24; FX.vig = .45;
};
// ---- shadow : キーカラーの地に、影の中で目だけ光るシルエット。悪役宣言、開き直り
SHOT.shadow = (ctx, t, S) => {
  const o = S.o, L = stdLayout(S), k = cutIn(t, S, .25), name = S.spr('bust'), bp = beatPulse(t, .15), tone = o.tone || 0;
  ctx.save(); cam(ctx, 1 + kick(t) * .014, 0);
  fill(ctx, tone === 2 ? C.acc : C.key); halftone(ctx, C.ink, S.flip ? 0 : 1, hv(1000, 900), .55); stripes(ctx, rgba(C.ink, .1), 100, t * 300, -.5, .5);
  if (S.o.mid) S.o.mid(ctx, t, S);
  const g = chr(ctx, name, { fx: lerp(L.fx + L.dir * hv(950, 0), L.fx, k), fy: L.fy + (VERT ? (1 - k) * 600 : 0), fw: L.fw * 1.1, topMin: L.topMin, ...under(ctx, S, L.R, tone === 2 ? TS.onAcc() : TS.onKey(), 20), sil: C.ink, ol: [9, C.white], flip: o.flipSpr });
  if (FACE[name]) glowEyes(ctx, g, tone === 2 ? C.keyL : C.accL, bp);
  S.text(ctx, t, L.R, tone === 2 ? TS.onAcc() : TS.onKey());
  ctx.restore();
  FX.rgb += 2 + kick(t) * 4; FX.flash = Math.max(FX.flash, hit(t, S.a, .12) * .6); FX.bloom = .22; FX.vig = .35;
};
// ---- stage : 市松の床とスポットライトに立つ全身。宣言、見せ場、「〜してみせましょう」
SHOT.stage = (ctx, t, S) => {
  const o = S.o, tone = o.tone || 0, name = S.spr('full'), bp = beatPulse(t, .15), full = roleOf(name) === 'full';
  const cx = hv(S.flip ? 620 : 1300, W / 2), hy = hv(470, 1060), feet = hv(1010, 1800), hk = S.pages.length ? hit(t, S.pages[S.pages.length - 1].t0, .35) : 0;
  ctx.save(); cam(ctx, 1 + kick(t) * .012, 0);
  grad(ctx, tone ? mix(C.key, C.ink, .72) : mix(C.base, '#000000', .25), C.deep);
  glow(ctx, cx, hy, hv(760, 900), tone ? C.acc : C.key, .5 + hk * .4, 'lighter');
  ctx.fillStyle = tone ? C.acc : C.key; ctx.beginPath(); ctx.arc(cx, hy, hv(330, 400) + bp * 14, 0, TAU); ctx.fill();
  checker(ctx, { hy, f: 760, camH: hv(330, 560), tile: 240, cx, scroll: -(t - S.a) * 520, c0: tone ? C.accL : C.key, c1: mix(C.base, '#000000', .55), fade: rgba(C.deep, .9), rows: 16, cols: 14 });
  spotCone(ctx, cx, feet, 140, hv(640, 760), 'rgba(255,255,255,.5)', .25 + hk * .5);
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.ellipse(cx, feet + 2, 250, 46, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = C.acc; ctx.beginPath(); ctx.ellipse(cx, feet - 10, 230 + hk * 30, 38 + hk * 6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.ellipse(cx, feet - 16, 200, 30, 0, 0, TAU); ctx.fill();
  if (S.o.mid) S.o.mid(ctx, t, S);
  const R = VERT ? { x: 70, y: 290, w: 940, h: 500, align: 'c' } : S.flip ? { x: 1020, y: 80, w: 820, h: 900, align: 'r' } : { x: 90, y: 80, w: 820, h: 900, align: 'l' };
  const st = Object.assign(TS.hero(), { sh: [C.ink, C.ink, C.ink], c: [C.white, tone ? C.accL : C.keyL, C.accL], ring: C.accL });
  const fh = VERT ? clamp(feet - (R.y + S.textH(ctx, R, st)) + 20, 1000, 1240) : 930;     // 縦は歌詞の下いっぱいまで全身を大きく
  if (full) chrFull(ctx, name, { x: cx, y: feet, h: fh * (1 + hk * .05 + bp * .008), ol: [8, C.white], sh: [-18, 10, tone ? C.acc : C.key], flip: o.flipSpr });
  else chr(ctx, name, { fx: cx, fy: hv(520, 1250), fw: hv(330, 480), ...under(ctx, S, R, st), ol: [9, C.white], sh: [-18, 10, tone ? C.acc : C.key], flip: o.flipSpr });
  S.text(ctx, t, R, st);
  ctx.restore(); FX.rgb += 2 + hk * 14; FX.bloom = .34; FX.vig = .5; FX.flash = Math.max(FX.flash, hit(t, S.a, .12) * .5);
};
// ---- colors : 2拍ごとに色が切り替わる。明るい・カラフルな行、「鮮やか」「自由」
SHOT.colors = (ctx, t, S) => {
  const o = S.o, name = S.spr('full'), cols = [C.key, C.acc, C.pop, C.paper, C.key, C.acc], bp = beatPulse(t, .15);
  const nb = beatPos(t) / 2, n = Math.floor(nb), kb = frac(nb), n0 = Math.floor(beatPos(S.a) / 2), ci = ((n - n0) % cols.length + cols.length) % cols.length;
  const cx = hv(S.flip ? 520 : 1400, W / 2), cy = hv(560, 1180);
  ctx.save(); cam(ctx, 1 + kick(t) * .016, Math.sin(t * 2) * .008);
  fill(ctx, cols[(ci + cols.length - 1) % cols.length]); ctx.fillStyle = cols[ci]; ctx.beginPath(); ctx.arc(cx, cy, hv(1900, 2000) * E.outE(sat(kb * 2.2)), 0, TAU); ctx.fill();
  halftone(ctx, rgba(C.ink, .28), 3, hv(620, 900), 1); sunburst(ctx, cx, cy, 30, t * .5, null, 'rgba(255,255,255,.16)');
  for (let k = 0; k < 26; k++) { const a = t - (S.a + k * .1); if (a < 0) continue; const kk = frac(a / 1.6 + rnd(71, k)); const x = cx + Math.cos(rnd(72, k) * TAU) * kk * 1300, y = cy + Math.sin(rnd(72, k) * TAU) * kk * hv(900, 1300); ctx.save(); ctx.translate(x, y); ctx.rotate(a * 3 + k); ctx.fillStyle = [C.key, C.accL, C.pop, C.ink, '#fff'][k % 5]; ctx.globalAlpha = 1 - kk; ctx.fillRect(-26, -10, 52, 20); ctx.restore(); }
  if (S.o.mid) S.o.mid(ctx, t, S);
  const pal = [C.key, C.accL, C.pop, '#ffffff'], st = TS.pop(); st.c = [(gi) => pal[gi % 4], C.white, C.accL];
  const R = VERT ? { x: 60, y: 290, w: 960, h: 600, align: 'l' } : S.flip ? { x: 940, y: 70, w: 900, h: 940, align: 'r' } : { x: 80, y: 70, w: 900, h: 940, align: 'l' };
  chr(ctx, name, { fx: cx, fy: hv(420, 1190), fw: hv(300, 420) * (1 + bp * .02), ...under(ctx, S, R, st, 90), ol: [10, C.white], sh: [-30, 22, C.ink], rot: Math.sin(beatPos(t) * Math.PI) * .025, flip: o.flipSpr });
  S.text(ctx, t, R, st);
  ctx.restore(); FX.rgb += 2 + kick(t) * 4; FX.flash = Math.max(FX.flash, hit(t, S.a, .12) * .5); FX.bloom = .2; FX.vig = .3;
};
// ---- voices : 灰色の世界に外野の声（吹き出し）。批判・噂・世間。says:['…','…'] で吹き出しの文言
SHOT.voices = (ctx, t, S) => {
  const o = S.o, L = stdLayout(S), kp = kick(t), name = S.spr('bust');
  const q = (LY[S.lines[0]] ? LY[S.lines[0]].text.match(/[「『]([^」』]+)[」』]/) : null), says = o.says || (q ? [q[1]] : ['……']);
  ctx.save(); cam(ctx, 1 + kp * .012, 0);
  grad(ctx, mix(C.grey, C.ink, .78), mix(C.grey, '#000000', .93)); halftone(ctx, C.grey, 3, hv(700, 900), .35); dotGrid(ctx, 'rgba(255,255,255,.05)', 60, 2);
  // 吹き出し [x, y, 幅, 高さ, 傾き, 手前か]。縦は顔を避けて、髪の左右（キャラの奥）と胸から下（キャラの手前）に散らす
  const P = VERT ? [[220, 990, 400, 92, -.06], [860, 1070, 400, 90, .05], [150, 1700, 320, 84, .07, 1], [935, 1780, 320, 84, -.04, 1], [540, 1872, 380, 80, .03, 1], [820, 930, 360, 84, -.08]]
    : [[330, 250, 560, 120, -.06], [1040, 170, 500, 108, .05], [250, 820, 520, 112, .07], [930, 900, 470, 100, -.04], [640, 520, 430, 96, .03], [1250, 520, 420, 94, -.08]];
  const pg = S.pageAt(t), late = pg && pg.n > 0;
  const bubbles = front => P.forEach((b, n) => { if (!!b[5] !== front) return; const a = t - (S.a + [0, .36, .66, .96, 1.2, 1.34][n]); if (a < 0) return; const k = E.outB(sat(a / .22)), bx = S.flip && !VERT ? W - b[0] : b[0]; ctx.save(); ctx.globalAlpha = sat(a / .06) * (late ? (front ? .55 : .3) : .9);
    speechBox(ctx, bx, b[1] + (1 - k) * 60, b[2] * k, b[3], b[4], mix(C.paper, C.grey, .25), C.ink, n % 2 ? 1 : -1);
    label(ctx, says[n % says.length], bx, b[1] + b[3] * .17 + (1 - k) * 60, { f: 'zk', s: Math.min(b[3] * .5, b[2] * .86 / Math.max(1, says[n % says.length].length)), c: mix(C.ink, C.grey, .3), align: 'center', rot: b[4] }); ctx.restore(); });
  bubbles(false);
  if (S.o.mid) S.o.mid(ctx, t, S);
  chr(ctx, name, { fx: L.fx, fy: L.fy, fw: L.fw, topMin: L.topMin, ...under(ctx, S, L.R, TS.plate()), ol: [12, C.white], sh: [-26 * L.dir, 20, C.key], rot: .03 * L.dir + Math.sin(t * 3) * .01, flip: o.flipSpr });
  bubbles(true);
  S.text(ctx, t, L.R, Object.assign(TS.plate(), { bg: [C.ink, null, null], pad: [.05, 0, 0], c: [C.white, C.accL, C.key], sh: [null, C.ink, C.white], rot: [0, 0, -.04] }));
  ctx.restore(); FX.sat = .9; FX.rgb += 2 + kp * 3; FX.bloom = .2; FX.vig = .45; FX.flash = Math.max(FX.flash, hit(t, S.a, .1) * .4);
};
// ---- hud : 計器・モニター。2番Aメロ、分析的・皮肉な行。ticker:'…' で下に流れる帯
SHOT.hud = (ctx, t, S) => {
  const o = S.o, L = stdLayout(S), k = cutIn(t, S), name = S.spr('bust'), kp = kick(t);
  ctx.save(); cam(ctx, 1 + kp * .01, 0);
  hudBg(ctx, t, { tag: o.tag || ((window.SONG || {}).title || 'REC').toUpperCase() + '.SYS' });
  if (S.o.mid) S.o.mid(ctx, t, S);
  const g = chr(ctx, name, { fx: L.fx + (1 - k) * 300 * L.dir, fy: L.fy, fw: L.fw, topMin: L.topMin, ...under(ctx, S, Object.assign({}, L.R, { h: hv(780, 600) }), TS.hud()), ol: [8, C.accL], sh: [-20 * L.dir, 16, rgba(C.key, .8)], tint: [C.base2, .16, 'source-atop'], flip: o.flipSpr });
  hudCorners(ctx, g.fx - g.fw * .75, g.fy - g.fw * .6, g.fw * 1.5, g.fw * 1.2, 40, C.accL, 5);
  label(ctx, 'TARGET : ' + name.toUpperCase(), g.fx - g.fw * .75, g.fy - g.fw * .6 - 14, { f: 'dot', s: 26, c: C.accL });
  const ty = hv(H - 150, 1560);
  ticker(ctx, (o.ticker || LY[S.lines[0] ?? 0].text) + '　／　', ty, hv(70, 64), t * 260, { bg: C.key, c: C.white, f: 'zk' });
  hazard(ctx, ty + hv(35, 32), 14, t * 120);
  S.text(ctx, t, Object.assign({}, L.R, { h: hv(780, 600) }), TS.hud());
  ctx.restore(); FX.scan = .16; FX.rgb += 3 + kp * 3; FX.bloom = .26; FX.vig = .5; FX.flash = Math.max(FX.flash, hit(t, S.a, .14) * .5);
  if (hit(t, S.a, .12) > .3) { FX.glitch = .5; FX.gseed = S.n; }
};
// ---- night : 夜。縦書きの明朝、静かな独白。Cメロ・落ちサビ
SHOT.night = (ctx, t, S) => {
  const o = S.o, name = S.spr('bust'), u = prog(t, S.a, S.b), fl = S.flip, dir = fl ? -1 : 1;
  const fx = hv(fl ? 1350 : 570, 540), fy = hv(520, 1270), lx = fx + dir * hv(360, 260), ly = fy + hv(260, 240);
  ctx.save(); cam(ctx, 1.02 + u * .04, 0, fx, fy);
  grad(ctx, mix(C.base, '#0a1030', .6), '#020308');
  for (let k = 0; k < 60; k++) { const tw = .5 + .5 * Math.sin(t * rr(31, k, .6, 2.4) + k); ctx.fillStyle = `rgba(255,255,255,${(.12 + .5 * tw * rnd(32, k)).toFixed(3)})`; ctx.fillRect(rnd(33, k) * W, rnd(34, k) * H * .8, 2 + rnd(35, k) * 2, 2 + rnd(35, k) * 2); }
  if (S.o.mid) S.o.mid(ctx, t, S);
  const fl2 = .8 + .12 * Math.sin(t * 31) + .08 * Math.sin(t * 53);
  nightLit(ctx, (c2, ex) => chr(c2, name, Object.assign({ fx, fy, fw: hv(420, 560), flip: o.flipSpr }, ex)), .62, { x: lx, y: ly, r: hv(900, 1000), a: .75 * fl2 });
  glow(ctx, lx, ly, 150 * fl2, '#ff8a2c', .7); glow(ctx, lx, ly, 46, '#fff0c0', 1); sparkler(ctx, t, { x: lx, y: ly, power: .35 + (o.power ?? .3) * u, seed: 61 + S.n, scale: .8 });
  ctx.restore();
  const pg = S.pageAt(t);
  if (pg) { const cols = pg.rows.map(r => r.map(s => s.str).join('')), size = Math.min(hv(104, 96), hv(880, 1100) / Math.max(...cols.map(c => c.length)) / 1.1), x0 = hv(fl ? 300 + (cols.length - 1) * size * 1.6 : W - 250, W - 150);
    vtext(ctx, t, { i: pg.i, cur: pg.cur, cols: pg.rows.map(r => [r.map(s => s.str).join(''), { c: r.some(s => s.lv) ? C.accL : null }]), x: x0, y: hv(120, 310), size, f: 'min', c: C.paper, gap: 1.6, anim: 'soft', glow: rgba(C.accL, .6), tEnd: pg.t1, exit: pg.t1 >= S.b - .01 ? 'fade' : 'cut' }); }
  FX.vig = .7; FX.bloom = .42; FX.grain = .08; FX.sat = .92;
};
// ---- soft : やわらかい光。バラード、やさしい行、祈り
SHOT.soft = (ctx, t, S) => {
  const o = S.o, L = stdLayout(S), name = S.spr('bust'), u = prog(t, S.a, S.b), k = E.outC(prog(t, S.a, S.a + .8));
  ctx.save(); cam(ctx, 1.02 + u * .03, 0);
  grad(ctx, mix(C.paper, C.key, .16), mix(C.paper, C.acc, .34));
  radial(ctx, L.fx, L.fy, hv(1100, 1300), 'rgba(255,255,255,.85)', 'rgba(255,255,255,0)');
  embers(ctx, t, { n: 40, seed: 7 + S.n, color: ['#ffffff', C.accL], size: 7, rise: hv(700, 1100), alpha: .7, mode: 'source-over', life: 5 });
  if (S.o.mid) S.o.mid(ctx, t, S);
  ctx.save(); ctx.globalAlpha = k; chr(ctx, name, { fx: L.fx, fy: L.fy + (1 - k) * 30, fw: L.fw, topMin: L.topMin, ...under(ctx, S, L.R, TS.soft()), sh: [0, 14, rgba(C.key, .18)], flip: o.flipSpr }); ctx.restore();
  S.text(ctx, t, Object.assign({}, L.R, { valign: VERT ? 't' : 'c' }), Object.assign(TS.soft(), { c: [C.ink, C.key, C.key] }));
  ctx.restore(); FX.vig = .12; FX.bloom = .36; FX.grain = .05;
};
// ---- spark : 無音・ブレイク。闇に火種ひとつと一言
SHOT.spark = (ctx, t, S) => {
  const k = prog(t, S.a + .1, S.b), x = W / 2, y = hv(700, 1120);
  fill(ctx, C.black);
  if (S.o.mid) S.o.mid(ctx, t, S);
  glow(ctx, x, y, 90 + k * 160, C.accL, .5 * k); sparkler(ctx, t, { x, y, power: .3 + k * 1.1, seed: 2 + S.n, scale: .8 + k * .6 });
  ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(x, y, 7 + k * 6, 0, TAU); ctx.fill();
  S.text(ctx, t, VERT ? { x: 90, y: 520, w: 900, h: 360, align: 'c', valign: 'c' } : { x: 260, y: 230, w: 1400, h: 330, align: 'c', valign: 'c' }, Object.assign(TS.soft(), { cap: hv([150, 170, 200], [150, 170, 200]) }));
  FX.vig = .7; FX.bloom = .5; FX.grain = .08; FX.zoom = 1 + k * .04;
};
// ---- title : タイトルの一撃。サビ終わりの曲名、ドロップ。sub:'…' で下に一行
SHOT.title = (ctx, t, S) => {
  const o = S.o, So = window.SONG || {}, t0 = o.hitAt ?? S.a + .02, a = t - t0, h = hit(t, t0, .4), cy = hv(540, 800);
  fill(ctx, C.black); radial(ctx, W / 2, cy, hv(1000, 1100), rgba(C.key, .28 + h * .3), 'rgba(0,0,0,0)');
  if (a > 0) { sunburst(ctx, W / 2, cy, 40, t * .15, null, rgba(C.key, .10)); burst(ctx, t, { t0, x: W / 2, y: cy - 20, n: 90, seed: 7 + S.n, speed: 2600, life: 1.1, color: [C.accL, '#fff', C.keyL], size: 6 }); }
  if (S.o.mid) S.o.mid(ctx, t, S);
  const m = titleMark(ctx, t, { x: W / 2, y: cy, w: hv(1500, 940), t0, dt: o.dt ?? .075, ol: SPR.logo ? [12, C.white] : null, sh: SPR.logo ? [14, 14, C.ink] : null });
  const sub = o.sub ?? So.sub; if (sub && a > .5) label(ctx, sub, W / 2, cy + m.h * hv(.62, .7) + hv(70, 80), { f: 'min', s: hv(40, 36), c: C.paper, align: 'center', a: prog(a, .5, .9) * .9, tr: .3 });
  shake(t, h * 24); FX.rgb += 2 + h * 18; FX.flash = Math.max(FX.flash, hit(t, t0, .14) * .9); FX.bloom = .42; FX.vig = .55;
};
// ---- cuts : 間奏。拍に合わせてポーズ／表情を切り替える。sprs:[…], words:[…], every:拍数（既定2）
SHOT.cuts = (ctx, t, S) => {
  const o = S.o, So = window.SONG || {}, every = o.every || 2, names = o.sprs || sprNames().filter(n => ['bust', 'full'].includes(roleOf(n)) && SPR[n].meta.role);
  const words = o.words || (So.words || [String(So.title || 'MUSIC').toUpperCase(), 'MUSIC', 'VIDEO', 'LYRIC']);
  const b0 = Math.ceil(beatPos(S.a) - 1e-3), n = Math.max(0, Math.floor((beatPos(t) - b0) / every + 1e-6)), tc = n === 0 ? S.a : TM.beat0 + (b0 + n * every) * BEAT, h = hit(t, tc, .25);
  const name = names[n % names.length], bgs = [C.base2, C.key, C.ink, C.acc], bg = bgs[n % 4], fg = [C.accL, C.ink, C.key, C.ink][n % 4], side = n % 2 ? -1 : 1;
  ctx.save(); cam(ctx, 1 + h * .06, side * .012);
  fill(ctx, bg); halftone(ctx, fg, n % 2, hv(900, 800), .35); stripes(ctx, 'rgba(255,255,255,.05)', 110, t * 260 * side, -.5, .4);
  const w = words[n % words.length], fs = Math.min(hv(520, 380), (W * 1.05) / Math.max(1, textW('anton', 1, w)));
  label(ctx, w, W / 2 - side * (1 - E.outE(sat((t - tc) / .3))) * 200, hv(700, 760), { f: 'anton', s: fs, c: 'rgba(0,0,0,0)', o: fg, ow: 6, align: 'center', a: .85 });
  if (S.o.mid) S.o.mid(ctx, t, S);
  const full = roleOf(name) === 'full', fx = W / 2 + side * hv(260, 0);
  chr(ctx, name, { fx, fy: hv(full ? 380 : 500, full ? 1050 : 1200), fw: hv(full ? 250 : 440, full ? 330 : 580) * (1 + h * .08), ol: [12, C.white], sh: [-26 * side, 20, bg === C.ink ? C.key : C.ink], rot: side * .03, flip: n % 4 >= 2 ? !o.flipSpr : o.flipSpr });
  slashLine(ctx, t, tc, W / 2, H / 2, side * .4, '#fff', 3000, 30);
  ctx.restore();
  S.text(ctx, t, VERT ? { x: 70, y: 300, w: 940, h: 420, align: 'c' } : { x: 100, y: 80, w: 1720, h: 300, align: 'c' }, TS.pop());
  FX.flash = Math.max(FX.flash, hit(t, tc, .1) * .6); FX.rgb += 2 + h * 12; shake(t, h * 14); FX.bloom = .26; FX.vig = .4;
};
// ---- intro : 冒頭。闇の中で帯が開いて目元がのぞく → 曲名クレジット。前奏に
SHOT.intro = (ctx, t, S) => {
  const o = S.o, So = window.SONG || {}, name = S.spr('bust'), d = S.b - S.a, open = E.inC(prog(t, S.b - Math.min(1.8, d * .3), S.b - .05)), k = E.outC(prog(t, S.a + .2, S.a + Math.min(3, d * .5)));
  fill(ctx, C.black); radial(ctx, W / 2, H / 2, hv(1100, 1200), rgba(C.base2, .35 * prog(t, S.a, S.a + 3)), 'rgba(0,0,0,0)');
  dotGrid(ctx, rgba(C.keyL, .10), 60, 2, t * 14, 0);
  if (S.o.mid) S.o.mid(ctx, t, S);
  const by = H / 2, bh = hv(250, 330) * k + open * H * 1.2, blink = frac((t - S.a) / 3.1) > .93;
  eyeBand(ctx, name, { x: W / 2, y: by, w: W + 500, h: Math.max(2, bh), skew: hv(120, 80) * (1 - open), zoom: hv(1050, 860) * lerp(1.12, 1, k) * (1 + open * .25), bg: C.key, half: C.keyD, border: C.accL, bw: 8 * (1 - open), rot: -.03 * (1 - open), flip: o.flipSpr, dx: blink ? 6 : 0 });
  const ca = prog(t, S.a + .9, S.a + 1.5) * (1 - open * 3);
  if (ca > 0) {
    const x = hv(150, 90), y0 = hv(900, 1380);
    label(ctx, So.credit || 'MUSIC VIDEO', x, y0, { f: 'bebas', s: hv(30, 34), c: C.accL, a: ca * .9, tr: .3 });
    label(ctx, So.title || '', x, y0 + hv(62, 76), { f: /^[\x00-\x7f]+$/.test(So.title || '') ? 'anton' : 'dela', s: hv(56, 64), c: C.white, a: ca });
    if (So.artist) label(ctx, So.artist, x, y0 + hv(108, 128), { f: 'zkm', s: hv(28, 32), c: C.paper, a: ca * .85, tr: .08 });
    if (So.sub) label(ctx, So.sub, hv(W - 150, 90), hv(y0 + 62, 250), { f: 'min', s: hv(34, 34), c: C.paper, a: ca * .85, tr: .1, align: hv('right', 'left') });
  }
  if (blink) { FX.glitch = .4; FX.gseed = S.n + Math.floor(t); FX.rgb = 7; }
  FX.rgb += 2 + open * 10; FX.zoom = 1 + open * .06; shake(t, open * 7);
  FX.flash = Math.max(FX.flash, prog(t, S.b - .18, S.b) * .9); FX.vig = .55; FX.bloom = .32;
  S.text(ctx, t, VERT ? { x: 70, y: 300, w: 940, h: 400, align: 'c' } : { x: 100, y: 70, w: 1720, h: 300, align: 'c' }, TS.dark());
};
// ---- end : エンドカード。キャラ＋タイトル＋クレジット → 暗転。credits:['Music …','Illust …']
SHOT.end = (ctx, t, S) => {
  const o = S.o, So = window.SONG || {}, name = S.spr('full'), k = E.outC(prog(t, S.a, S.a + .9)), cx = hv(1370, W / 2), full = roleOf(name) === 'full';
  fill(ctx, C.black); radial(ctx, hv(700, W / 2), hv(540, 760), hv(1200, 1300), rgba(C.key, .34), 'rgba(0,0,0,0)'); halftone(ctx, C.key, 3, hv(520, 800), .35);
  embers(ctx, t, { n: 50, seed: 21, color: [C.accL, '#fff', C.keyL], size: 5, rise: hv(900, 1500), alpha: .8 });
  if (S.o.mid) S.o.mid(ctx, t, S);
  ctx.save(); ctx.globalAlpha = k;
  if (full && !VERT) chrFull(ctx, name, { x: cx + (1 - k) * 60, y: H + 20, h: 1040, ol: [8, C.white], sh: [-22, 16, C.key], flip: o.flipSpr });
  else chr(ctx, name, { fx: cx, fy: hv(480, 1370) + (1 - k) * 40, fw: hv(360, full ? 360 : 500), ol: [9, C.white], sh: [-22, 16, C.key], flip: o.flipSpr });
  ctx.restore();
  const m = titleMark(ctx, t, { x: hv(640, W / 2), y: hv(450, 520), w: hv(920, 900), t0: S.a + .25, dt: .07, ol: SPR.logo ? [10, C.white] : null, sh: SPR.logo ? [12, 12, C.ink] : null });
  const cr = o.credits || So.credits || [], y0 = hv(450, 520) + m.h * .6 + hv(70, 60), a = prog(t, S.a + 1, S.a + 1.5);
  if (So.sub) label(ctx, So.sub, hv(640, W / 2), y0, { f: 'min', s: hv(38, 36), c: C.paper, align: 'center', a: a * .9, tr: .2 });
  cr.forEach((c, n) => label(ctx, c, hv(640, W / 2), y0 + 76 + n * hv(46, 48), { f: 'zkm', s: hv(30, 30), c: C.paper, align: 'center', a: prog(t, S.a + 1.2 + n * .15, S.a + 1.6 + n * .15) * .85, tr: .06 }));
  const fo = o.fade ?? 1.2; FX.dark = Math.max(FX.dark, E.inQ(prog(t, Math.min(S.b, DUR) - fo, Math.min(S.b, DUR) - .05)));
  FX.flash = Math.max(FX.flash, hit(t, S.a, .2) * .7); FX.vig = .55; FX.bloom = .36;
};
