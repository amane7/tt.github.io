'use strict';
/* ============ dispatcher + post-processing ============ */
const SCENES = [];
/* 手書きのシーンを足すとき（custom.js）: scene = 16:9 だけ / vscene = 9:16 だけ / anyscene = 両方。z が大きいほど手前。 */
function scene(a, b, fn, z = 0) { if (!VERT) SCENES.push({ a, b, fn, z }); }
function vscene(a, b, fn, z = 0) { if (VERT) SCENES.push({ a, b, fn, z }); }
function anyscene(a, b, fn, z = 0) { SCENES.push({ a, b, fn, z }); }
let OUT, octx, SC, sctx, TMP, tctx, QC, qctx, VIG;

async function init() {
  const S = window.SONG || {};
  setPalette(S.palette || {});
  const all = LY.map(l => l.text).join('') + (window.FONT_TEXT || '') + [S.title, S.sub, S.credit, S.artist].filter(Boolean).join('') + '0123456789%×？！';
  await Promise.all(Object.keys(FONTS).map(k => document.fonts.load(fontStr(k, 40), all + 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz')));
  ART_META = await (await fetch('../assets/art/meta.json')).json();
  await Promise.all(Object.keys(ART_META).map(n => loadSprite(n, 2048)));
  for (const n in SPR) if (SPR[n].face) FACE[n] = SPR[n].face;   // 目元の位置は素材側のメタデータが正
  buildTextures();
  OUT = document.getElementById('out'); OUT.width = W; OUT.height = H; if (VERT) OUT.style.cssText = 'display:block;height:100vh;width:auto;max-width:100vw;margin:0 auto'; octx = OUT.getContext('2d');
  SC = mk(W, H); sctx = SC.getContext('2d'); TMP = mk(W, H); tctx = TMP.getContext('2d'); QC = mk(W / 4, H / 4); qctx = QC.getContext('2d');
  VIG = mk(W / 4, H / 4); { const x = VIG.getContext('2d'); const g = x.createRadialGradient(W / 8, H / 8, Math.min(W, H) / 8 * .55, W / 8, H / 8, Math.max(W, H) / 8 * 1.12); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = g; x.fillRect(0, 0, W / 4, H / 4); }
  if (window.buildStory) buildStory();          // storyboard.js の STORY(...) をカットに展開（shots.js）
  SCENES.sort((p, q) => p.z - q.z);
  window.READY = true;
}
function renderAt(t) {
  fxReset();
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.globalAlpha = 1; sctx.globalCompositeOperation = 'source-over'; sctx.filter = 'none';
  sctx.fillStyle = '#000'; sctx.fillRect(0, 0, W, H);
  for (const s of SCENES) if (t >= s.a && t < s.b) { sctx.save(); s.fn(sctx, t, t - s.a, s); sctx.restore(); }
  post(t);
}
function post(t) {
  const fr = Math.floor(t * 30 + 1e-4);
  // glitch slices (in place on SC)
  if (FX.glitch > 0.01) {
    tctx.globalCompositeOperation = 'copy'; tctx.drawImage(SC, 0, 0); tctx.globalCompositeOperation = 'source-over';
    const n = Math.round(3 + FX.glitch * 9), gs = (FX.gseed || 0) * 131 + fr * 17;
    for (let i = 0; i < n; i++) { const y = Math.floor(rnd(gs, i) * H), h = Math.floor(8 + rnd(gs, i + 50) * 110 * FX.glitch), dx = (rnd(gs, i + 90) - .5) * 360 * FX.glitch; sctx.drawImage(TMP, 0, y, W, h, dx, y, W, h); }
  }
  octx.setTransform(1, 0, 0, 1, 0, 0); octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over'; octx.filter = 'none';
  octx.fillStyle = '#000'; octx.fillRect(0, 0, W, H);
  const place = (ctx, src, dx) => { ctx.save(); ctx.translate(W / 2 + FX.sx + dx, H / 2 + FX.sy); ctx.rotate(FX.rot); ctx.scale(FX.zoom, FX.zoom); ctx.drawImage(src, -W / 2, -H / 2); ctx.restore(); };
  if (Math.abs(FX.rgb) > .4) {
    const chans = [['#ff0000', -FX.rgb], ['#00ff00', 0], ['#0000ff', FX.rgb]];
    octx.globalCompositeOperation = 'lighter';
    for (const [col, dx] of chans) {
      tctx.globalCompositeOperation = 'copy'; tctx.drawImage(SC, 0, 0); tctx.globalCompositeOperation = 'multiply'; tctx.fillStyle = col; tctx.fillRect(0, 0, W, H); tctx.globalCompositeOperation = 'source-over';
      place(octx, TMP, dx);
    }
    octx.globalCompositeOperation = 'source-over';
  } else place(octx, SC, 0);
  // bloom / diffusion
  if (FX.bloom > 0.01) {
    qctx.globalCompositeOperation = 'copy'; qctx.filter = 'blur(7px) contrast(1.5) brightness(.92)'; qctx.drawImage(OUT, 0, 0, W / 4, H / 4); qctx.filter = 'none';
    octx.save(); octx.globalCompositeOperation = 'screen'; octx.globalAlpha = FX.bloom; octx.imageSmoothingQuality = 'high'; octx.drawImage(QC, 0, 0, W, H); octx.restore();
  }
  if (FX.flash > 0.005) { octx.save(); octx.globalAlpha = sat(FX.flash); octx.fillStyle = FX.flashC; octx.fillRect(0, 0, W, H); octx.restore(); }
  if (FX.vig > 0.01) { octx.save(); octx.globalAlpha = FX.vig; octx.drawImage(VIG, 0, 0, W, H); octx.restore(); }
  if (FX.scan > 0.01) { octx.save(); octx.globalAlpha = FX.scan; octx.fillStyle = octx.createPattern(TEX.scan, 'repeat'); octx.fillRect(0, 0, W, H); octx.restore(); }
  if (FX.grain > 0.005) { octx.save(); octx.globalCompositeOperation = 'overlay'; octx.globalAlpha = FX.grain; const g = TEX.grain[fr % TEX.grain.length]; const fx = (fr * 7) % 2, fy = (fr * 3) % 2; octx.translate(fx ? W : 0, fy ? H : 0); octx.scale(fx ? -1 : 1, fy ? -1 : 1); if (VERT) { octx.translate(W, 0); octx.rotate(Math.PI / 2); octx.drawImage(g, 0, 0, H, W); } else octx.drawImage(g, 0, 0, W, H); octx.restore(); }
  if (FX.dark > 0.005) { octx.save(); octx.globalAlpha = sat(FX.dark); octx.fillStyle = '#000'; octx.fillRect(0, 0, W, H); octx.restore(); }
  if (FX.lb > 0.5) { octx.fillStyle = '#000'; octx.fillRect(0, 0, W, FX.lb); octx.fillRect(0, H - FX.lb, W, FX.lb); }
}
window.renderAt = renderAt;
window.addEventListener('load', () => init().then(() => {
  const q = new URLSearchParams(location.search);
  if (q.has('play')) { // 開発用プレビュー: index.html?play
    const au = new Audio('../assets/audio/song_44k.wav'); au.controls = true; au.style.cssText = 'position:fixed;left:8px;bottom:8px;width:60%'; document.body.appendChild(au);
    if (q.get('play')) au.currentTime = parseFloat(q.get('play'));
    const loop = () => { renderAt(au.currentTime); requestAnimationFrame(loop); }; loop();
  } else renderAt(parseFloat(q.get('t') || '0'));
}).catch(e => { console.error(e); window.READY_ERR = String(e && e.stack || e); }));
