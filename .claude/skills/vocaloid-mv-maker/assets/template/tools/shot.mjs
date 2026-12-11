// 静止画プレビュー（コンタクトシート）
//   node tools/shot.mjs out/a.jpg 12.3 45.6 ...      指定した秒のフレームを並べる
//   node tools/shot.mjs out/sheet.jpg --cuts          絵コンテの全カットを1枚ずつ（各カットの 70% 地点）
//   node tools/shot.mjs out/sheet.jpg --cuts 30 70    30〜70秒にかかるカットだけ
//   node tools/shot.mjs out/sheet.jpg --cuts --vert   9:16。範囲を省くとショート（SONG.short）の範囲だけ（全カットは --all）
//   --vert 9:16 版 / --full 原寸で1フレームだけ（サムネイル・拡大確認用） / --at 0.3 カット内の位置（--cuts 用）
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.css': 'text/css' };
export function serve() {
  return new Promise(res => { const s = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); } }); }); s.listen(0, '127.0.0.1', () => res(s)); });
}
export async function openPage(browser, port, vert = false, lint = false) {
  const page = await browser.newPage({ viewport: vert ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 } });
  page.on('console', m => { if (m.type() === 'error') console.error('[page]', m.text()); }); page.on('pageerror', e => console.error('[pageerror]', e.message));
  if (lint) await page.addInitScript('window.LINT = []');
  await page.goto(`http://127.0.0.1:${port}/src/index.html${vert ? '?v' : ''}`);
  await page.waitForFunction('window.READY||window.READY_ERR', null, { timeout: 120000 });
  const err = await page.evaluate('window.READY_ERR'); if (err) throw new Error(err);
  return page;
}
if (process.argv[1].endsWith('shot.mjs')) {
  const args = process.argv.slice(2); const flag = f => args.includes(f), full = flag('--full'), vert = flag('--vert'), cuts = flag('--cuts');
  const ai = args.indexOf('--at'), at = ai >= 0 ? parseFloat(args[ai + 1]) : .7; if (ai >= 0) args.splice(ai, 2);
  const a = args.filter(x => !x.startsWith('--')); const outFile = a[0]; let times = a.slice(1).map(Number), labels = null;
  if (!outFile) { console.error('usage: node tools/shot.mjs out/name.jpg [times…] [--cuts [from to]] [--vert] [--full]'); process.exit(1); }
  const srv = await serve(); const browser = await chromium.launch(); let page;
  try { page = await openPage(browser, srv.address().port, vert); } catch (e) { console.error(String(e.message || e)); await browser.close(); srv.close(); process.exit(1); }
  if (cuts) {
    let [from, to] = [times[0] ?? -1, times[1] ?? 1e9], clip = false;
    if (vert && !times.length && !flag('--all')) { const sh = await page.evaluate('(window.SONG || {}).short || null'); if (sh) { from = sh.from; to = sh.to; clip = true; } }   // 縦で範囲を省いたらショートの範囲だけ
    const C = (await page.evaluate('window.CUTS')).filter(c => c.b > from && c.a < to);
    times = C.map(c => { const a = clip ? Math.max(c.a, from) : c.a, b = clip ? Math.min(c.b, to) : c.b; return a + (b - a) * at; }); labels = C.map(c => `#${c.n} ${c.shot}${c.lines.length ? ' L' + c.lines.join(',') : ''}`);
  }
  const per = vert ? 6 : 3, cols = full ? 1 : Math.min(times.length, vert ? per : times.length <= 4 ? 2 : per);
  const data = await page.evaluate(({ times, cols, full, vert, labels }) => {
    const cw = full ? W : vert ? 432 : 960, ch = full ? H : vert ? 768 : 540, rows = Math.ceil(times.length / cols); const m = document.createElement('canvas'); m.width = cw * cols; m.height = ch * rows; const x = m.getContext('2d'); const errs = [];
    times.forEach((t, i) => { try { renderAt(t); } catch (e) { errs.push(t.toFixed(2) + 's: ' + e.message + '\n' + e.stack); } const px = (i % cols) * cw, py = Math.floor(i / cols) * ch; x.drawImage(document.getElementById('out'), px, py, cw, ch);
      if (!full) { const s = t.toFixed(2) + (labels ? '  ' + labels[i] : ''); x.font = (vert ? 20 : 24) + 'px monospace'; x.fillStyle = '#000'; x.fillRect(px, py, x.measureText(s).width + 14, 32); x.fillStyle = '#0f0'; x.fillText(s, px + 6, py + 23); } });
    return { url: m.toDataURL('image/jpeg', full ? .95 : .88), errs };
  }, { times, cols, full, vert, labels });
  if (data.errs.length) console.error(data.errs.join('\n'));
  fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true }); fs.writeFileSync(outFile, Buffer.from(data.url.split(',')[1], 'base64'));
  await browser.close(); srv.close(); console.log('wrote', outFile, `(${times.length} frames)`); if (data.errs.length) process.exit(2);
}
