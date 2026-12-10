// 絵コンテの下書きを作る:  node tools/draft.mjs [--force] [--out パス] [--no-check]
//   入力: src/data/timing.js（歌詞の時刻とセクション） assets/art/meta.json（絵） work/palette.json work/songmap.json song.json
//   出力: src/storyboard.js（@draft-stub のままのとき、または --force）。手を入れた storyboard.js があるときは work/storyboard.draft.js
// 下書きは「曲の構成どおりに全行が出る・拍に合う・縦横どちらも破綻しない」ところまで。
// 主役の語（[[ ]]）、表情の選び方、この曲だけの見せ場は、歌詞を読んで人（エージェント）が決める。
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { serve } from './shot.mjs';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const has = k => process.argv.includes('--' + k), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')); } catch { return d; } };
for (const f of ['src/data/timing.js', 'assets/art/meta.json']) if (!fs.existsSync(path.join(root, f))) { console.error(`ありません: ${f}（先に prep_song.py と art_prepare.py を実行）`); process.exit(1); }
const song = rd('song.json', {}), pal = rd('work/palette.json', null), map = rd('work/songmap.json', {});
const title = song.title || path.basename(root);

// ---- ページの中で: 自動改行（shots.js の autoRows）と、主役の語の候補
const srv = await serve(), browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.route('**/src/storyboard.js', r => r.fulfill({ contentType: 'text/javascript', body: "window.SONG={title:''};STORY([]);" }));
await page.route('**/src/custom.js', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
await page.goto(`http://127.0.0.1:${srv.address().port}/src/index.html`);
await page.waitForFunction('window.READY||window.READY_ERR', null, { timeout: 120000 });
const err = await page.evaluate('window.READY_ERR'); if (err) { console.error(err); process.exit(1); }
const D = await page.evaluate(() => {
  const STOP = new Set(['私', '僕', '俺', '君', '誰', '何', '今日', '明日', '昨日', '今', '時', '事', '物', '者', '中', '上', '下', '前', '後', '方', '所', '為', '様', '的', '自分', '一', '二', '人', '他', '気', '数', '日']);
  const vis = s => [...s].filter(c => !/[\s　「」『』（）()、。，．？?！!―—─…・〜～♪"']/.test(c)).length;
  // 主役の語の候補: 漢字の語（送り仮名つき）・カタカナ語・英単語。「 」で囲まれた短い語句は丸ごと最優先
  const candsOf = (row, ri, nrow) => {
    const out = [], pos = (nrow > 1 ? ri / (nrow - 1) : 0) * .8, N = row.length, kd = [...row].map(KIND); let k = 0;
    const run = (k, c) => { let e = k; while (e < N && kd[e] === c) e++; return e; };
    while (k < N) {
      if (kd[k] === 'K') {
        let e = run(k, 'K'), okuri = e - k === 1;
        while (e + 1 < N && kd[e] === 'H' && kd[e + 1] === 'K' && !'はがをにでともへのや'.includes(row[e])) { e = run(e + 1, 'K'); okuri = true; }   // 言い訳・使い道
        let b = e; if (okuri) for (let m = 0; m < 2 && b < N && kd[b] === 'H' && !'はがをにでともへのやかだな'.includes(row[b]); m++) b++;                // 送り仮名
        if (b > e && b < N && 'ゃゅょっぁぃぅぇぉん'.includes(row[b])) b++;
        out.push({ ri, a: k, b, sc: 3 + Math.min(b - k, 4) * .5 + pos - (STOP.has(row.slice(k, e)) ? 3 : 0) }); k = Math.max(b, e);
      } else if (kd[k] === 'T') { const e = run(k, 'T'); if (e - k >= 2) out.push({ ri, a: k, b: e, sc: 2.6 + Math.min(e - k, 4) * .5 + pos }); k = e; }
      else if (kd[k] === 'L') { const e = run(k, 'L'); if (e - k >= 3) out.push({ ri, a: k, b: e, sc: 2.4 + Math.min(e - k, 6) * .3 + pos }); k = e; }
      else k++;
    }
    for (const m of row.matchAll(/[「『]([^「『」』]+)[」』]/g)) { const a = m.index, b = a + m[0].length; if (vis(m[1]) > 8 || !out.some(c => c.a >= a && c.b <= b)) continue;
      for (let j = out.length - 1; j >= 0; j--) if (out[j].a >= a && out[j].b <= b) out.splice(j, 1); out.push({ ri, a, b, sc: 6.5 + pos }); }
    return out;
  };
  const lines = LY.map((l, i) => {
    const text = lineText(i), rows = autoRows(i, 8).map(r => r[0].str), cands = rows.flatMap((row, ri) => candsOf(row, ri, rows.length)).sort((p, q) => q.sc - p.sc);
    const hero = cands[0] && cands[0].sc >= 3 ? { ...cands[0] } : null;
    let acc = hero && vis(text) >= 9 ? cands.find(c => c !== cands[0] && c.sc >= 3 && (c.ri !== hero.ri || c.b <= hero.a || c.a >= hero.b)) : null;
    if (acc && acc.ri === hero.ri && (acc.b === hero.a || acc.a === hero.b)) { hero.a = Math.min(hero.a, acc.a); hero.b = Math.max(hero.b, acc.b); acc = null; }   // 隣り合う語は1つに
    const mark = rows.map((row, ri) => { const ms = [hero && { ...hero, l: '[[', r: ']]' }, acc && { ...acc, l: '[', r: ']' }].filter(m => m && m.ri === ri).sort((p, q) => q.a - p.a); let s = row; for (const m of ms) s = s.slice(0, m.a) + m.l + s.slice(m.a, m.b) + m.r + s.slice(m.b); return s; });
    return { i, sec: l.sec || 'song', start: l.start, end: l.end, text, vis: vis(text), plain: rows.join('|'), mark: mark.join('|') };
  });
  return { dur: DUR, beat: BEAT, bar0: BAR0, beat0: TM.beat0, bpm: TM.bpm, lines, sprites: sprNames().map(n => [n, roleOf(n)]) };
});
await browser.close(); srv.close();

// ---- 構成
const L = D.lines, BAR = D.beat * 4, r2 = x => Math.round(x * 100) / 100;
const barAfter = t => D.bar0 + Math.ceil((t - D.bar0) / BAR - 1e-6) * BAR, beatAfter = t => D.beat0 + Math.ceil((t - D.beat0) / D.beat - 1e-6) * D.beat;
const kindOf = s => { const n = String(s).toLowerCase().trim();
  if (/^(pre|b\d*$|b[ _-]|bメロ|build)/.test(n)) return 'pre';
  if (/^(chorus|sabi|サビ|hook|final|last|drop|refrain|ラスサビ|大サビ)/.test(n)) return 'chorus';
  if (/^(bridge|c\d*$|c[ _-]|cメロ|d\d*$|dメロ|落ち|ochi|break|interlude)/.test(n)) return 'bridge';
  if (/^(outro|ending|coda|アウトロ)/.test(n)) return 'outro';
  if (/^(verse|a\d*$|a[ _-]|aメロ|rap|intro|イントロ|平歌)/.test(n)) return 'verse';
  return null; };
// 絵の並び: 正面を先に、横向きは後ろへ、後ろ姿は自動では使わない（名前から推測。art.json の順が基本）
const rank = n => /front|main|default|normal|basic|stand|正面|立ち/i.test(n) ? 0 : /back|rear|背|後ろ/i.test(n) ? 3 : /side|profile|横/i.test(n) ? 2 : 1;
const pick = role => { const a = D.sprites.filter(s => s[1] === role).map(s => s[0]).sort((p, q) => rank(p) - rank(q)), b = a.filter(n => rank(n) < 3); return b.length ? b : a; };
const busts = pick('bust'), fulls = pick('full');
const B = busts.length ? busts : fulls, F = fulls.length ? fulls : busts;
if (!B.length) { console.error('キャラクターの絵（role: bust か full）が assets/art/meta.json にありません。art.json を確認してください'); process.exit(1); }
const bust = k => B[((k % B.length) + B.length) % B.length], full = k => F[((k % F.length) + F.length) % F.length];
const norm = s => String(s).toLowerCase().replace(/[\s　「」『』（）()、。，．？?！!―—─…・〜～♪"']/g, '');

const blocks = []; const unknown = new Set();
for (const l of L) { const b = blocks[blocks.length - 1]; if (b && b.sec === l.sec) b.lines.push(l); else blocks.push({ sec: l.sec, lines: [l] }); }
const occ = {};
blocks.forEach(b => { let k = kindOf(b.sec); if (!k) { unknown.add(b.sec); k = 'verse'; } b.kind = k; b.occ = occ[k] = (occ[k] ?? -1) + 1;
  // 1.3 秒より短い行は次の行と同じカットにまとめる
  b.groups = []; for (let n = 0; n < b.lines.length; n++) { const l = b.lines[n], nx = b.lines[n + 1]; if (nx && nx.start - l.start < 1.3) { b.groups.push([l, nx]); n++; } else b.groups.push([l]); } });
blocks.forEach((b, n) => { b.next = blocks[n + 1] ? blocks[n + 1].kind : null; b.last = b.kind === 'chorus' && !blocks.slice(n + 1).some(x => x.kind === 'chorus'); });

const out = []; let cutN = 0;
const cut = (g, shot, o = {}) => { const e = { i: g.length === 1 ? g[0].i : g.map(l => l.i), shot, ...o };
  if (shot !== 'title') e.text = g.length === 1 ? g[0][o._plain ? 'plain' : 'mark'] : g.map(l => l[o._plain ? 'plain' : 'mark']);
  delete e._plain; out.push(e); cutN++; };
const gvis = g => g.reduce((s, l) => s + l.vis, 0), isTitle = g => g.length === 1 && norm(g[0].text) === norm(title);
const gaps = (map.gaps || []).map(g => ({ a: g[0], b: g[1] }));
const gapAfter = l => gaps.find(g => Math.abs(g.a - l.end) < .05 && g.b < D.dur - .01);

const GEN = {
  verse(b) { b.groups.forEach((g, k) => { const short = gvis(g) <= 7 && k > 0;
    if (b.occ === 0) return cut(g, 'paper', { spr: bust(k >> 1), tone: (k >> 1) % 2 || undefined, side: (k >> 2) % 2 ? 'l' : undefined });
    const shot = short ? 'slam' : (b.occ === 1 ? ['hud', 'hud', 'dark', 'dark', 'hud', 'dark'] : ['dark', 'paper', 'dark', 'hud'])[k % (b.occ === 1 ? 6 : 4)];
    cut(g, shot, shot === 'slam' ? { tone: 3 } : { spr: bust(k + 1 + b.occ), side: k % 2 ? 'l' : undefined, tone: shot === 'dark' ? (k % 3 || undefined) : undefined }); }); },
  pre(b) { const n = b.groups.length; b.groups.forEach((g, k) => { const v = gvis(g);
    if (k === n - 1 && b.next === 'chorus' && n > 1) return cut(g, 'eyes', { spr: bust(b.occ + 2), tone: 1, riser: true });
    if (k === 0 && v <= 8) return cut(g, 'eyes', { spr: bust(b.occ + 1) });
    if (k > 0 && v <= 8) return cut(g, 'slam', { tone: b.occ % 2 || undefined });
    cut(g, 'dark', { spr: bust(k + b.occ), side: k % 2 ? 'l' : undefined, tone: k % 3 || undefined, plate: k % 2 === 0 || undefined }); }); },
  chorus(b) { const T0 = b.occ % 3, R = [['shadow', {}], ['slam', { tone: 2 }], ['stage', { tone: b.occ % 2 || undefined }], ['slam', { tone: 1 }], ['colors', {}], ['eyes', { tone: 1 }], ['burst', { tone: (T0 + 1) % 3 || undefined, side: 'l' }]];
    let r = b.occ * 2, prev = null;
    b.groups.forEach((g, k) => { const v = gvis(g), nx = b.groups[k + 1];
      if (isTitle(g)) return cut(g, 'title'), prev = 'title';
      if (k === 0) return cut(g, 'burst', { spr: full(b.occ), fire: true, tone: T0 || undefined }), prev = 'burst';
      if (v <= 6) { const s = nx && isTitle(nx) ? 'eyes' : 'slam'; if (s !== prev) return cut(g, s, s === 'eyes' ? { spr: bust(k), tone: 2 } : { tone: k % 3 || undefined }), prev = s; }
      let [s, o] = R[r++ % R.length]; if (s === prev) [s, o] = R[r++ % R.length];
      const needs = { shadow: 'b', eyes: 'b', stage: 'f', colors: 'f', burst: 'f' }[s];
      cut(g, s, { ...(needs === 'b' ? { spr: bust(k + b.occ) } : needs === 'f' ? { spr: full(k + b.occ) } : {}), ...o }); prev = s; }); },
  bridge(b) { const n = b.groups.length; b.groups.forEach((g, k) => {
    if (k === n - 1 && b.next === 'chorus' && n > 1) return cut(g, gvis(g) <= 14 ? 'spark' : 'soft', gvis(g) <= 14 ? { _plain: true } : { spr: bust(k) });
    const s = ['night', 'night', 'soft', 'night'][k % 4]; cut(g, s, { spr: bust((k >> 1) + 1), side: (k >> 1) % 2 ? 'l' : undefined }); }); },
  outro(b) { b.groups.forEach((g, k) => { if (isTitle(g)) return cut(g, 'title'); const s = ['soft', 'night'][k % 2]; cut(g, s, { spr: bust(k + 2), side: k % 2 ? 'l' : undefined }); }); },
};

const first = L[0].start;
if (first >= 2.5) { out.push({ shot: 'intro', spr: bust(0) }); if (first > 14) out.push({ at: r2(barAfter(first * .45)), shot: 'cuts' }); }
blocks.forEach(b => {
  out.push({ _c: `${b.sec}（${{ verse: 'Aメロ', pre: 'Bメロ', chorus: b.last && b.occ ? 'ラストのサビ' : 'サビ', bridge: 'Cメロ', outro: '終わり' }[b.kind]}） ${b.lines[0].start.toFixed(1)}–${b.lines[b.lines.length - 1].end.toFixed(1)}s` });
  const at = out.length; GEN[b.kind](b);
  // 歌の無い区間（間奏）は、その前の行のカットのすぐ後ろに cuts を差し込む
  for (let k = out.length - 1; k >= at; k--) { const e = out[k]; if (e._c) continue; const li = [].concat(e.i).pop(), g = gapAfter(L[li]); if (!g) continue;
    const A = barAfter(g.a + (e.shot === 'title' ? .6 : .15)); if (A > g.b - 1) continue; const ins = [{ at: r2(A), shot: 'cuts' }];
    if (g.b - A > 12) ins.push({ at: r2(barAfter(A + (g.b - A) / 2 - .01)), shot: 'cuts', every: 1 });
    out.splice(k + 1, 0, ...ins); }
});
const lastEnd = L[L.length - 1].end;
if (D.dur - lastEnd >= 2) { let A = beatAfter(lastEnd + .2);
  if (D.dur - A > 16) { out.push({ at: r2(barAfter(A)), shot: 'cuts' }); A = barAfter(D.dur - 9); }
  out.push({ at: r2(A), shot: 'end', spr: full(0) }); }

// ---- 書き出し
const q = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const val = v => Array.isArray(v) ? '[' + v.map(val).join(', ') + ']' : typeof v === 'string' ? q(v) : String(v);
const ORDER = ['i', 'at', 'shot', 'spr', 'side', 'tone'];
const entry = e => { const ks = [...ORDER.filter(k => e[k] !== undefined), ...Object.keys(e).filter(k => !ORDER.includes(k) && k !== 'text' && e[k] !== undefined), ...(e.text !== undefined ? ['text'] : [])];
  return '  { ' + ks.map(k => `${k}: ${val(e[k])}`).join(', ') + ' },'; };
const sh = map.short || (() => { const c = blocks.find(b => b.kind === 'chorus'); return c ? { from: r2(Math.max(0, c.lines[0].start - 4)), to: r2(Math.min(D.dur, c.lines[c.lines.length - 1].end + 1.5)) } : { from: 0, to: r2(Math.min(D.dur, 30)) }; })();
const P = pal || { key: '#E6007E', acc: '#D4AF37', base: '#2A1B3D', pop: '#6fe3c6' };
const src = `'use strict';
/* 絵コンテ（tools/draft.mjs が作った下書き）。ここから仕上げる:
   1. 主役の語 [[ ]] と強調 [ ] を、歌詞の意味で選び直す（下書きは機械的に漢字・カタカナの語を選んだだけ）
   2. spr を、その行の感情に合う表情・ポーズにする（使える絵: ${D.sprites.map(s => s[0] + '=' + s[1]).join(', ')}）
   3. shot を歌詞の内容に合わせて入れ替える（外野の声→voices、宣言→stage、開き直り→shadow …）
   4. この曲だけの見せ場を 3〜6 か所、draw / mid か custom.js で足す
   書式と全カットの一覧は references/storyboard.md。直したら node tools/check.mjs → node tools/shot.mjs out/h.jpg --cuts */
window.SONG = {
  title: ${q(title)}, artist: ${q(song.artist || '')}, sub: ${q(song.sub || '')}, credit: ${q(song.credit || 'MUSIC VIDEO')},
  credits: ${val(song.credits || [])},
  palette: { key: ${q(P.key)}, acc: ${q(P.acc)}, base: ${q(P.base)}, pop: ${q(P.pop)} },   // work/palette.jpg の提案。キャラの配色に合わせて調整
  bust: ${q(bust(0))}, full: ${q(full(0))},   // spr を書かなかったカットで使う絵
  short: { from: ${sh.from}, to: ${sh.to}, fadein: .1, fadeout: 1.3 },   // 9:16 ショートの範囲（work/songmap.md の候補。歌の切れ目に置く）
};
STORY([
${out.map(e => e._c ? `  // ── ${e._c}` : entry(e)).join('\n')}
]);
`;
const target = path.join(root, 'src/storyboard.js'), cur = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
const dst = arg('out') ? path.resolve(arg('out')) : (!cur || cur.includes('@draft-stub') || has('force')) ? target : path.join(root, 'work/storyboard.draft.js');
fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, src);
console.log(`wrote ${path.relative(root, dst)}  （${cutN} 行カット + 間奏など ${out.filter(e => !e._c).length - cutN}、セクション ${blocks.map(b => b.sec).join(' → ')}）`);
if (dst !== target) console.log('  src/storyboard.js は手が入っているので上書きしていません（--force で上書き）');
if (unknown.size) console.log(`! セクション名 ${[...unknown].join(', ')} は種類が分からないので Aメロ扱いにしました。lyrics.txt の ## を verse / pre / chorus / bridge / outro で始まる名前にすると演出が合います`);
if (!blocks.some(b => b.kind === 'chorus')) console.log('! サビ（## chorus…）が1つもありません。lyrics.txt のセクション名を確認してください');
if (dst === target && !has('no-check')) { const r = spawnSync('node', [path.join(root, 'tools/check.mjs')], { stdio: 'inherit' }); process.exit(r.status === 1 ? 1 : 0); }
