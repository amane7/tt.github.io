// 絵コンテの機械検査（レンダ前に必ず通す）:  node tools/check.mjs [--vert-only|--wide-only]
//   - storyboard.js の書式エラー（存在しない行・カット・スプライト、歌詞と合わないマークアップ）
//   - どのカットにも入っていない歌詞行
//   - 全カットを数フレームずつ描いて、実行時エラーと「歌詞が安全枠からはみ出す／小さすぎる」箇所を拾う
// 終了コード 0 = 問題なし / 1 = エラーあり / 2 = 警告のみ
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import { serve, openPage } from './shot.mjs';
const only = process.argv.includes('--vert-only') ? 'v' : process.argv.includes('--wide-only') ? 'h' : null;
const srv = await serve(); const browser = await chromium.launch(); let errors = 0, warns = 0;
for (const vert of [false, true]) {
  if (only && (only === 'v') !== vert) continue;
  const tag = vert ? '9:16' : '16:9'; let page;
  try { page = await openPage(browser, srv.address().port, vert, true); }
  catch (e) { console.log(`✗ [${tag}] 読み込み失敗: ${String(e.message || e).split('\n')[0]}`); errors++; continue; }
  const r = await page.evaluate(() => {
    const S = window.SONG || {}, sh = S.short, cuts = window.CUTS.filter(c => !VERT || !sh || (c.b > sh.from && c.a < sh.to)), errs = [];
    for (const c of cuts) {
      const a = VERT && sh ? Math.max(c.a, sh.from) : c.a, b = VERT && sh ? Math.min(c.b, sh.to) : c.b;
      for (const u of [.02, .2, .45, .7, .97]) { const t = a + (b - a) * u; try { renderAt(t); } catch (e) { errs.push(`#${c.n} ${c.shot} @${t.toFixed(2)}s: ${e.message}`); break; } }
    }
    const seen = new Set(), lint = []; for (const l of window.LINT) { const k = l.i + l.side + l.text; if (!seen.has(k)) { seen.add(k); lint.push(l); } }
    return { n: cuts.length, errs, lint, warn: window.STORY_WARN || [], dur: DUR, short: sh || null, title: S.title || null };
  });
  console.log(`[${tag}] ${r.n} カット${vert && r.short ? `（ショート ${r.short.from}〜${r.short.to}s）` : `（曲 ${r.dur.toFixed(1)}s）`}`);
  if (vert && !r.short) { console.log('  ! SONG.short が未設定です（ショート版の範囲 from/to）'); warns++; }
  for (const e of r.errs) { console.log('  ✗ 実行時エラー ' + e); errors++; }
  for (const w of r.warn) { console.log('  ! ' + w); warns++; }
  for (const l of r.lint) { console.log(l.side === 'small' ? `  ! 行${l.i}「${l.text}」文字が小さい（${l.box[0]}px）→ | で行を分ける` : `  ! 行${l.i}「${l.text}」が${{ left: '左', right: '右', top: '上', bottom: '下' }[l.side]}にはみ出し（${l.t}s, box ${l.box.join(',')}）`); warns++; }
  await page.close();
}
await browser.close(); srv.close();
console.log(errors ? `✗ エラー ${errors} 件 / 警告 ${warns} 件` : warns ? `△ 警告 ${warns} 件（エラーなし）` : '✓ 問題なし');
process.exit(errors ? 1 : warns ? 2 : 0);
