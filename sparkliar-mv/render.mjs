// 本番レンダ: node render.mjs [--from 秒] [--to 秒] [--workers 3] [--crf 18] [--maxrate 14M] [--out out/Sparkliar_MV.mp4] [--noaudio]
// 9:16 ショート版: node render.mjs --vert --from 33.727 --to 70.3 --fadein 0.12 --fadeout 1.3 --out out/Sparkliar_Short.mp4
// 各ワーカー(Chromiumページ)が連続したフレーム区間を描画 → JPEG を ffmpeg(libx264) にパイプ → 連結 → 音声を多重化
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import { spawn, spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
import { serve, openPage } from './tools/shot.mjs';

const root = path.dirname(new URL(import.meta.url).pathname);
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] ?? true); };
const FPS = 30, DUR = 194.04;
const from = parseFloat(arg('from', '0')), to = parseFloat(arg('to', String(DUR)));
const NW = parseInt(arg('workers', '3')), CRF = String(arg('crf', '18')), JQ = parseFloat(arg('jq', '0.95')), MAXR = String(arg('maxrate', '14M'));
const out = path.resolve(root, arg('out', 'out/Sparkliar_MV.mp4')), noAudio = process.argv.includes('--noaudio');
const VERT = process.argv.includes('--vert'), FIN = parseFloat(arg('fadein', '0')), FOUT = parseFloat(arg('fadeout', '0'));
const AUDIO = path.join(root, 'assets/audio/song_44k.wav');
const f0 = Math.round(from * FPS), f1 = Math.ceil(to * FPS - 1e-6), total = f1 - f0;
const tmp = path.join(root, 'out/_chunks'); fs.mkdirSync(tmp, { recursive: true });

const srv = await serve(); const port = srv.address().port; const browser = await chromium.launch();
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
console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
