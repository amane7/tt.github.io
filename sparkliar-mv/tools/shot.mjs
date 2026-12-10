// 静止画プレビュー: node tools/shot.mjs out/name.jpg t1 t2 ...   (--full で原寸の単体フレーム / --vert で 9:16 ショート版)
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.mp3': 'audio/mpeg', '.css': 'text/css' };
export function serve() {
  return new Promise(res => { const s = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); } }); }); s.listen(0, '127.0.0.1', () => res(s)); });
}
export async function openPage(browser, port, vert = false) {
  const page = await browser.newPage({ viewport: vert ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 } });
  page.on('console', m => { if (m.type() === 'error') console.error('[page]', m.text()); }); page.on('pageerror', e => console.error('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${port}/src/index.html${vert ? '?v' : ''}`);
  await page.waitForFunction('window.READY||window.READY_ERR', null, { timeout: 120000 });
  const err = await page.evaluate('window.READY_ERR'); if (err) throw new Error(err);
  return page;
}
if (process.argv[1].endsWith('shot.mjs')) {
  const args = process.argv.slice(2); const full = args.includes('--full'), vert = args.includes('--vert'); const a = args.filter(x => x !== '--full' && x !== '--vert'); const outFile = a[0]; const times = a.slice(1).map(Number);
  const srv = await serve(); const browser = await chromium.launch(); const page = await openPage(browser, srv.address().port, vert);
  const cols = full ? 1 : vert ? Math.min(times.length, 6) : Math.min(times.length, times.length <= 4 ? 2 : 3);
  const data = await page.evaluate(({ times, cols, full, vert }) => {
    const cw = full ? W : vert ? 432 : 960, ch = full ? H : vert ? 768 : 540, rows = Math.ceil(times.length / cols); const m = document.createElement('canvas'); m.width = cw * cols; m.height = ch * rows; const x = m.getContext('2d'); const errs = [];
    times.forEach((t, i) => { try { renderAt(t); } catch (e) { errs.push(t + ': ' + e.message + '\n' + e.stack); } x.drawImage(document.getElementById('out'), (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch); if (!full) { x.font = '26px monospace'; x.fillStyle = '#000'; x.fillRect((i % cols) * cw, Math.floor(i / cols) * ch, 110, 34); x.fillStyle = '#0f0'; x.fillText(t.toFixed(2), (i % cols) * cw + 6, Math.floor(i / cols) * ch + 26); } });
    return { url: m.toDataURL('image/jpeg', .9), errs };
  }, { times, cols, full, vert });
  if (data.errs.length) console.error(data.errs.join('\n'));
  fs.mkdirSync(path.dirname(outFile), { recursive: true }); fs.writeFileSync(outFile, Buffer.from(data.url.split(',')[1], 'base64'));
  await browser.close(); srv.close(); console.log('wrote', outFile);
}
