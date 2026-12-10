// 本番レンダ
//   node render.mjs                 16:9 フル（out/<曲名>_MV.mp4）
//   node render.mjs --short         9:16 ショート（storyboard.js の SONG.short の範囲。out/<曲名>_Short.mp4）
//   オプション: --from 秒 --to 秒 --workers 3 --crf 18 --maxrate 14M --out パス --noaudio --fadein 秒 --fadeout 秒 --vert --light
//   --light  : 仕上がりを投稿用の軽量版（CRF 23 / 6Mbps 上限）にも書き出す（<名前>_light.mp4）
// 各ワーカー(Chromiumページ)が連続したフレーム区間を描画 → JPEG を ffmpeg(libx264) にパイプ → 連結 → 音声を多重化
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import { spawn, spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
import { serve, openPage } from './tools/shot.mjs';

const root = path.dirname(new URL(import.meta.url).pathname);
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] ?? true); };
const has = k => process.argv.includes('--' + k);
const FPS = 30, SHORT = has('short'), VERT = SHORT || has('vert');
const srv = await serve(); const port = srv.address().port; const browser = await chromium.launch();
const probe = await openPage(browser, port, VERT);
const info = await probe.evaluate(() => ({ dur: DUR, song: window.SONG || {}, warn: window.STORY_WARN || [] })); await probe.close();
const sh = info.song.short;
if (SHORT && !sh) { console.error('SONG.short（from/to）が storyboard.js にありません'); process.exit(1); }
const slug = String(info.song.title || path.basename(root)).replace(/[\\/:*?"<>|\s]+/g, '_');
const from = parseFloat(arg('from', SHORT ? sh.from : 0)), to = parseFloat(arg('to', SHORT ? sh.to : info.dur));
const FIN = parseFloat(arg('fadein', SHORT ? (sh.fadein ?? .1) : 0)), FOUT = parseFloat(arg('fadeout', SHORT ? (sh.fadeout ?? 1.2) : 0));
const NW = parseInt(arg('workers', '3')), CRF = String(arg('crf', '18')), JQ = parseFloat(arg('jq', '0.95')), MAXR = String(arg('maxrate', '14M'));
const out = path.resolve(root, arg('out', `out/${slug}_${SHORT ? 'Short' : VERT ? 'Vert' : 'MV'}.mp4`)), noAudio = has('noaudio');
const AUDIO = path.join(root, 'assets/audio/song_44k.wav');
const f0 = Math.round(from * FPS), f1 = Math.ceil(to * FPS - 1e-6), total = f1 - f0;
const tmp = path.join(root, 'out/_chunks' + (VERT ? '_v' : '')); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
for (const w of info.warn) console.log('! ' + w);
console.log(`${VERT ? '9:16' : '16:9'}  ${from.toFixed(2)}–${to.toFixed(2)}s  ${total} frames → ${path.relative(root, out)}`);

const t0 = Date.now(); let done = 0;
const per = Math.ceil(total / NW);
const timer = setInterval(() => { const el = (Date.now() - t0) / 1000, fps = done / el; process.stdout.write(`\r${done}/${total} frames  ${fps.toFixed(1)} fps  eta ${fps > 0 ? ((total - done) / fps / 60).toFixed(1) : '?'} min   `); }, 5000);

async function worker(k) {
  const a = f0 + k * per, b = Math.min(f1, a + per); if (a >= b) return null;
  const file = path.join(tmp, `chunk_${String(k).padStart(2, '0')}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-vf', 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF, '-maxrate', MAXR, '-bufsize', '28M', '-g', '60', '-threads', '2',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-video_track_timescale', '15360', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise((res, rej) => ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg exit ' + c))));
  const page = await openPage(browser, port, VERT);
  for (let f = a; f < b; f++) {
    const url = await page.evaluate(({ t, q }) => { renderAt(t); return document.getElementById('out').toDataURL('image/jpeg', q); }, { t: (f + .5) / FPS, q: JQ });
    const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    done++;
  }
  ff.stdin.end(); await closed; await page.close(); return file;
}
const files = (await Promise.all([...Array(NW).keys()].map(worker))).filter(Boolean);
clearInterval(timer); await browser.close(); srv.close();
console.log(`\nrendered ${total} frames in ${((Date.now() - t0) / 60000).toFixed(1)} min`);

const list = path.join(tmp, 'list.txt'); fs.writeFileSync(list, files.map(f => `file '${f}'`).join('\n'));
fs.mkdirSync(path.dirname(out), { recursive: true });
const args = ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list];
if (!noAudio) {
  args.push('-ss', String(f0 / FPS), '-t', String(total / FPS), '-i', AUDIO, '-map', '0:v', '-map', '1:a');
  const af = []; if (FIN > 0) af.push(`afade=t=in:st=0:d=${FIN}`); if (FOUT > 0) af.push(`afade=t=out:st=${(total / FPS - FOUT).toFixed(3)}:d=${FOUT}`);
  if (af.length) args.push('-af', af.join(','));
  args.push('-c:a', 'aac', '-b:a', '256k');
}
args.push('-c:v', 'copy', '-movflags', '+faststart', out);
const r = spawnSync('ffmpeg', args, { stdio: 'inherit' }); if (r.status !== 0) process.exit(1);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
if (has('light')) {
  const lo = out.replace(/\.mp4$/, '_light.mp4');
  const r2 = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-maxrate', '6M', '-bufsize', '12M', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', lo], { stdio: 'inherit' });
  if (r2.status === 0) console.log('wrote', lo, (fs.statSync(lo).size / 1e6).toFixed(1) + ' MB');
}
