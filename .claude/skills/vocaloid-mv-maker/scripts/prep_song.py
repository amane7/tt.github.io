#!/usr/bin/env python3
"""曲と歌詞から、MV の時間データ（歌詞の1文字ごとの時刻・拍・音量の包絡）を作る。

  python3 prep_song.py <project> [--bpm 130] [--beat0 0.035] [--downbeat 0..3] [--lang ja] [--redo]

手順（途中結果は <project>/work/ にキャッシュ。--redo で作り直し）
  1. ボーカル分離（UVR-MDX-NET）          → work/stem_vocal.wav, work/stem_inst.wav
  2. 歌詞の強制アライメント（SenseVoice CTC） → work/align_raw.json
  3. テンポ・拍・小節頭の推定、音量包絡、キック/スネア → src/data/timing.js
  4. 曲の地図（行ごとの時刻、間奏、ショート候補、要確認の行） → work/songmap.md

歌詞ファイル <project>/lyrics.txt の書式
  ## verse1        ← セクション名（verse / pre / chorus / bridge / outro など。絵コンテの下書きに使う）
  歌詞の1行        ← 画面に出す単位で1行
  {Ah|ああ}        ← {表示|読み}。英単語・数字・当て字（{運命|さだめ}）は読みを書く。読みは音声認識が書きそうな表記で
"""
import sys, os, re, json, argparse, subprocess, time
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('project'); ap.add_argument('--bpm', type=float); ap.add_argument('--beat0', type=float); ap.add_argument('--downbeat', type=int)
ap.add_argument('--lang', default='ja'); ap.add_argument('--redo', action='store_true'); ap.add_argument('--models', default=os.environ.get('MV_MODELS', os.path.expanduser('~/.cache/vocaloid-mv/models')))
A = ap.parse_args()
P = os.path.abspath(A.project); WORK = os.path.join(P, 'work'); os.makedirs(WORK, exist_ok=True)
SONG = os.path.join(P, 'assets/audio/song_44k.wav'); LYR = os.path.join(P, 'lyrics.txt')
for f in (SONG, LYR):
    if not os.path.exists(f): sys.exit(f'ありません: {f}（new_project.py で作成してください）')
MD_SV = os.path.join(A.models, 'sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17'); MD_UVR = os.path.join(A.models, 'uvr_voc_ft.onnx')
for f in (MD_SV, MD_UVR):
    if not os.path.exists(f): sys.exit(f'モデルがありません: {f}（scripts/setup.sh を実行してください）')
fresh = lambda out, *src: (not A.redo) and os.path.exists(out) and all(os.path.getmtime(out) >= os.path.getmtime(s) for s in src)
PUNCT = set('「」『』（）()、。，．？?！! 　―—─…・〜～♪"\'')

# ---------------------------------------------------------------- 1) ボーカル分離
VOC, INS, V16 = (os.path.join(WORK, n) for n in ('stem_vocal.wav', 'stem_inst.wav', 'vocal_16k.wav'))
if not (fresh(VOC, SONG) and fresh(INS, SONG)):
    import sherpa_onnx, soundfile as sf
    print('[1/4] ボーカル分離 …（数分かかります）', flush=True); t0 = time.time()
    x, sr = sf.read(SONG, dtype='float32', always_2d=True)
    cfg = sherpa_onnx.OfflineSourceSeparationConfig(model=sherpa_onnx.OfflineSourceSeparationModelConfig(
        uvr=sherpa_onnx.OfflineSourceSeparationUvrModelConfig(model=MD_UVR), num_threads=4, debug=False, provider='cpu'))
    assert cfg.validate()
    out = sherpa_onnx.OfflineSourceSeparation(cfg).process(sample_rate=sr, samples=np.ascontiguousarray(x.T))
    st = [np.array(s.data) for s in out.stems]
    sf.write(VOC, st[0].T, out.sample_rate); sf.write(INS, st[1].T, out.sample_rate)
    print(f'      {time.time() - t0:.0f}s', flush=True)
else: print('[1/4] ボーカル分離 … キャッシュを使用')
if not fresh(V16, VOC):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', VOC, '-ac', '1', '-ar', '16000', V16], check=True)

# ---------------------------------------------------------------- 歌詞
lines = []; sec = 'song'
for raw in open(LYR, encoding='utf-8'):
    raw = raw.rstrip('\n').replace('﻿', '')
    if raw.startswith('## '): sec = raw[3:].strip(); continue
    if not raw.strip() or raw.startswith('#'): continue
    lines.append((sec, raw.strip()))
if not lines: sys.exit('lyrics.txt に歌詞がありません')
units = []   # (line, 表示, 読み)
for li, (_, raw) in enumerate(lines):
    for m in re.finditer(r'\{([^|}]*)\|([^}]*)\}|(.)', raw):
        units.append((li, m.group(3), m.group(3)) if m.group(3) is not None else (li, m.group(1), m.group(2)))

# ---------------------------------------------------------------- 2) 強制アライメント
ALN = os.path.join(WORK, 'align_raw.json')
if not fresh(ALN, V16, LYR):
    import onnxruntime as ort, soundfile as sf, kaldi_native_fbank as knf
    print('[2/4] 歌詞アライメント …', flush=True); t0 = time.time()
    sess = ort.InferenceSession(os.path.join(MD_SV, 'model.onnx'), providers=['CPUExecutionProvider'])
    meta = sess.get_modelmeta().custom_metadata_map
    neg_mean = np.array([float(v) for v in meta['neg_mean'].split(',')], dtype=np.float32); inv_std = np.array([float(v) for v in meta['inv_stddev'].split(',')], dtype=np.float32)
    LANG = int(meta.get('lang_' + A.lang, meta['lang_ja'])); NOITN = int(meta['without_itn'])
    tok2id = {}
    for line in open(os.path.join(MD_SV, 'tokens.txt'), encoding='utf-8'):
        p = line.rstrip('\n').rsplit(' ', 1)
        if len(p) == 2: tok2id[p[0]] = int(p[1])
    wav, sr = sf.read(V16, dtype='float32'); assert sr == 16000

    def feats(x):
        o = knf.FbankOptions(); o.frame_opts.dither = 0; o.frame_opts.snip_edges = True; o.frame_opts.samp_freq = 16000
        o.frame_opts.window_type = 'hamming'; o.mel_opts.num_bins = 80
        f = knf.OnlineFbank(o); f.accept_waveform(16000, (x * 32768).tolist()); f.input_finished()
        F = np.stack([f.get_frame(i) for i in range(f.num_frames_ready)])
        m, n = 7, 6; F = np.concatenate([np.repeat(F[:1], (m - 1) // 2, axis=0), F], axis=0); T = F.shape[0]; out = []; i = 0
        while i < T:
            if i + m <= T: out.append(F[i:i + m].reshape(-1))
            else: fr = F[i:]; out.append(np.concatenate([fr, np.repeat(F[-1:], m - fr.shape[0], axis=0)]).reshape(-1))
            i += n
        return (np.stack(out).astype(np.float32) + neg_mean) * inv_std

    def logprobs(x):
        X = feats(x)[None]
        lg = sess.run(None, {'x': X, 'x_length': np.array([X.shape[1]], dtype=np.int32), 'language': np.array([LANG], dtype=np.int32), 'text_norm': np.array([NOITN], dtype=np.int32)})[0][0][4:]
        lg = lg - lg.max(axis=1, keepdims=True); return lg - np.log(np.exp(lg).sum(axis=1, keepdims=True))

    FR, WIN, HOP = 0.06, 20.0, 10.0; dur = len(wav) / 16000; nT = int(np.ceil(dur / FR)) + 2
    seq = []; missing = {}
    for ui, (li, disp, al) in enumerate(units):
        for ch in al:
            if ch in PUNCT: continue
            if ch in tok2id: seq.append((tok2id[ch], ui))
            else: missing.setdefault(ch, li)
    if missing:
        print('  ! 読みを付けてください（音声認識の語彙に無い文字。{表示|よみ} と書く）:', ' '.join(f'{c}(行{l})' for c, l in missing.items()))
    if not seq: sys.exit('アライメントできる文字がありません')
    ids = sorted(set([0] + [t for t, _ in seq])); col = {t: i for i, t in enumerate(ids)}
    Em = np.full((nT, len(ids)), -30.0, dtype=np.float32); filled = np.zeros(nT, bool); st = 0.0
    while st < dur:
        en = min(dur, st + WIN); lp = logprobs(wav[int(st * 16000):int(en * 16000)])
        keep0 = st if st == 0 else st + (WIN - HOP) / 2; keep1 = en if en >= dur else st + WIN - (WIN - HOP) / 2
        for k in range(lp.shape[0]):
            t = st + k * FR
            if t < keep0 - 1e-6 or t >= keep1 - 1e-6: continue
            gi = int(round(t / FR))
            if gi < nT: Em[gi] = lp[k][ids]; filled[gi] = True
        st += HOP
        if en >= dur: break
    Em[~filled, 0] = 0.0
    S = [0]
    for t, _ in seq: S += [col[t], 0]
    S = np.array(S); L = len(S); NEG = -1e9
    dp = np.full((nT, L), NEG, dtype=np.float64); bp = np.zeros((nT, L), dtype=np.int8); dp[0, 0] = Em[0, S[0]]; dp[0, 1] = Em[0, S[1]]
    skip_ok = np.zeros(L, bool)
    for s in range(2, L):
        if S[s] != 0 and S[s] != S[s - 2]: skip_ok[s] = True
    for t in range(1, nT):
        a = dp[t - 1]; b = np.concatenate([[NEG], a[:-1]]); c = np.where(skip_ok, np.concatenate([[NEG, NEG], a[:-2]]), NEG)
        stack = np.stack([a, b, c]); k = stack.argmax(axis=0); dp[t] = stack[k, np.arange(L)] + Em[t, S]; bp[t] = k
    s = L - 1 if dp[nT - 1, L - 1] >= dp[nT - 1, L - 2] else L - 2; path = np.zeros(nT, dtype=np.int32)
    for t in range(nT - 1, -1, -1): path[t] = s; s -= int(bp[t, s])
    ts = [None] * len(seq); te = [None] * len(seq); tl = [-99.0] * len(seq)
    for t in range(nT):
        s = path[t]
        if s % 2 == 1:
            j = s // 2
            if ts[j] is None: ts[j] = t
            te[j] = t; tl[j] = max(tl[j], float(Em[t, S[s]]))
    ut = {}
    for j, (_, ui) in enumerate(seq):
        u = ut.setdefault(ui, {'s': ts[j] * FR, 'lp': []}); u['e'] = (te[j] + 1) * FR; u['lp'].append(tl[j])
    out = []
    for li, (sc, raw) in enumerate(lines):
        us = []
        for ui, (l, disp, al) in enumerate(units):
            if l != li: continue
            us.append({'d': disp, 't': round(ut[ui]['s'], 3), 'lp': round(float(np.mean(ut[ui]['lp'])), 2)} if ui in ut else {'d': disp, 't': None})
        tt = [u['t'] for u in us if u['t'] is not None]
        if not tt: sys.exit(f'行 {li}「{raw}」に時刻を付けられる文字がありません（読みを付けてください）')
        last = [ui for ui, (l, _, _) in enumerate(units) if l == li and ui in ut][-1]
        out.append({'sec': sc, 'text': re.sub(r'\{([^|}]*)\|[^}]*\}', r'\1', raw), 'start': round(min(tt), 3), 'end': round(ut[last]['e'], 3), 'units': us})
    json.dump(out, open(ALN, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'      {time.time() - t0:.0f}s', flush=True)
else: print('[2/4] 歌詞アライメント … キャッシュを使用')
al = json.load(open(ALN, encoding='utf-8'))

# ---------------------------------------------------------------- 3) 拍・包絡
import librosa
print('[3/4] テンポ・拍・音量の解析 …', flush=True)
sr = 22050
voc, _ = librosa.load(VOC, sr=sr, mono=True); ins, _ = librosa.load(INS, sr=sr, mono=True); mix, _ = librosa.load(SONG, sr=sr, mono=True)
DUR = len(mix) / sr; HOPB = 256
oenv = librosa.onset.onset_strength(y=ins, sr=sr, hop_length=HOPB); oenv = oenv / (oenv.max() + 1e-9); ot = np.arange(len(oenv)) * HOPB / sr


def comb(bpm, nph=48):
    """その BPM で拍の位置に onset がどれだけ乗るか。戻り値 (score, phase)"""
    per = 60.0 / bpm; n = int(DUR / per) - 1; k = np.arange(n)[None, :]; ph = (np.arange(nph) / nph * per)[:, None]
    sc = np.interp(ph + k * per, ot, oenv).mean(axis=1); i = int(sc.argmax()); return float(sc[i]), float(ph[i, 0])


if A.bpm: bpm = A.bpm
else:
    try: t0 = float(np.atleast_1d(librosa.feature.tempo(onset_envelope=oenv, sr=sr, hop_length=HOPB))[0])
    except AttributeError: t0 = float(np.atleast_1d(librosa.beat.tempo(onset_envelope=oenv, sr=sr, hop_length=HOPB))[0])
    cands = sorted({round(t0 * m, 2) for m in (0.5, 2 / 3, 1, 1.5, 2) if 80 <= t0 * m <= 200} or {t0})
    best = None
    for c in cands:
        for b in np.arange(c * 0.96, c * 1.04, 0.05):
            s, _ = comb(b, 24)
            if best is None or s > best[0]: best = (s, b)
    b0 = best[1]; best = None
    for b in np.arange(b0 - 0.12, b0 + 0.12, 0.004):
        s, _ = comb(b, 200)
        if best is None or s > best[0]: best = (s, b)
    bpm = best[1]
    for snap in (round(bpm), round(bpm * 2) / 2):          # DAW で作った曲はほぼ整数テンポ
        if abs(bpm - snap) < 0.07 and comb(snap, 400)[0] > best[0] * 0.97: bpm = float(snap); break
    bpm = round(bpm, 3)
BEAT = 60.0 / bpm
if A.beat0 is not None: beat0 = A.beat0
else:
    _, ph = comb(bpm, 400); beat0 = ph - 0.5 * HOPB / sr       # onset 包絡の山は実際の立ち上がりより少し遅れる
    while beat0 < 0: beat0 += BEAT
    while beat0 >= BEAT: beat0 -= BEAT
St = np.abs(librosa.stft(ins, n_fft=1024, hop_length=128)); fq = librosa.fft_frequencies(sr=sr, n_fft=1024); stt = np.arange(St.shape[1]) * 128 / sr
low = St[(fq >= 30) & (fq < 120)].sum(axis=0)
if A.downbeat is not None: db = A.downbeat % 4
else:
    # 小節頭の推定: 低域（キック）の強さ ＋ 和音の変わり目。自信が無ければ --downbeat で指定
    chroma = librosa.feature.chroma_cqt(y=librosa.effects.harmonic(ins), sr=sr, hop_length=512); ctm = np.arange(chroma.shape[1]) * 512 / sr
    nb = int((DUR - beat0) / BEAT) - 1; bt = beat0 + np.arange(nb) * BEAT
    bc = np.stack([chroma[:, (ctm >= t) & (ctm < t + BEAT)].mean(axis=1) if ((ctm >= t) & (ctm < t + BEAT)).any() else np.zeros(12) for t in bt])
    nov = np.r_[0, np.linalg.norm(np.diff(bc, axis=0), axis=1)]; lo = np.interp(bt + 0.02, stt, low)
    z = lambda v: (v - v.mean()) / (v.std() + 1e-9)
    sc = [float(z(nov)[c::4].mean() + 0.6 * z(lo)[c::4].mean()) for c in range(4)]; db = int(np.argmax(sc))
    print(f'      小節頭の候補スコア {["%.2f" % v for v in sc]} → {db}')
bar0 = beat0 + db * BEAT
print(f'      BPM {bpm}  beat0 {beat0:.3f}s  bar0 {bar0:.3f}s  曲長 {DUR:.1f}s')

CTC_LAG = 0.10      # CTC の出力は実際の発音の立ち上がりより約 0.1 秒遅れる
hop = 110; vr = librosa.feature.rms(y=voc, frame_length=512, hop_length=hop)[0]; vt = np.arange(len(vr)) * hop / sr; thr = 0.10 * np.percentile(vr, 95)
L = []; flags = {}
for i, o in enumerate(al):
    us = o['units']; chars = []
    timed = [(k, max(0.0, u['t'] - CTC_LAG)) for k, u in enumerate(us) if u['t'] is not None]
    nxt = al[i + 1]['start'] - CTC_LAG if i + 1 < len(al) else DUR
    tmap = {}
    for idx, (k, t) in enumerate(timed):
        d = us[k]['d']; tn = timed[idx + 1][1] if idx + 1 < len(timed) else min(t + 0.6, nxt); n = len(d)
        step = min((tn - t) / n, 0.09 if d.isascii() else 0.16) if n > 1 else 0
        tmap[k] = [(ch, round(t + j * step, 3)) for j, ch in enumerate(d)]
    out = []; last_t = timed[0][1]
    for k, u in enumerate(us):
        if u['t'] is None:      # 記号・空白：開き括弧は次の文字、それ以外は前の文字の時刻
            nt = next((tt for kk, tt in timed if kk > k), last_t)
            out.append([u['d'], round(nt if u['d'] in '「『（(' else last_t, 3)])
        else:
            for c, t in tmap[k]: out.append([c, t]); last_t = t
    lt = max(t for _, t in out) + CTC_LAG; j = int(lt * sr / hop); lim = int((nxt + CTC_LAG - 0.02) * sr / hop); q = 0
    while j < min(lim, len(vr) - 1):
        if vr[j] < thr:
            q += 1
            if q > 12: break
        else: q = 0
        j += 1
    end = max(vt[min(j, len(vt) - 1)] - q * hop / sr, lt + 0.12)
    lps = [u['lp'] for u in us if u.get('lp') is not None]; lp = float(np.mean(lps)); n_ch = sum(1 for c, _ in out if c not in PUNCT)
    # 要確認の目印: 認識の確信度が低い / 文字が詰まりすぎ / 歌っていない場所に乗っている
    act = float(np.mean([vr[min(len(vr) - 1, int((t + CTC_LAG) * sr / hop))] > thr for c, t in out if c not in PUNCT]))
    fl = []
    if lp < -4.0: fl.append(f'確信度が低い({lp:.1f})')
    if n_ch / max(0.3, end - out[0][1]) > 11: fl.append('文字が詰まりすぎ')
    if act < 0.6: fl.append(f'歌声の無い位置({act:.0%})')
    if fl: flags[i] = fl
    L.append({'i': i, 'sec': o['sec'], 'text': o['text'], 'start': round(out[0][1], 3), 'end': round(float(end), 3), 'chars': out, 'lp': round(lp, 2)})
for i in range(1, len(L)):
    if L[i]['start'] < L[i - 1]['start']: flags.setdefault(i, []).append('前の行より早い')

FPS = 60; n = int(DUR * FPS) + 1; tg = np.arange(n) / FPS


def env(y, fl=1024):
    r = librosa.feature.rms(y=y, frame_length=fl, hop_length=128)[0]; return np.interp(tg, np.arange(len(r)) * 128 / sr, r)


band = lambda lo_, hi_: np.interp(tg, stt, St[(fq >= lo_) & (fq < hi_)].mean(axis=0))
norm = lambda x, p=99.5: np.clip(x / (np.percentile(x, p) + 1e-9), 0, 1.5)
E = {'voc': norm(env(voc)), 'mix': norm(env(mix)), 'low': norm(band(20, 140)), 'mid': norm(band(200, 2000)), 'hi': norm(band(5000, 11000))}


def onsets(x, delta):
    o = librosa.onset.onset_strength(S=librosa.amplitude_to_db(x[None, :] + 1e-6), sr=sr, hop_length=128)
    pk = librosa.util.peak_pick(o, pre_max=6, post_max=6, pre_avg=20, post_avg=20, delta=delta, wait=14)
    return [[round(float(stt[p]), 3), round(float(o[p]), 2)] for p in pk]


kick = onsets(low, 4.0); snare = onsets(St[(fq >= 1500) & (fq < 7000)].sum(axis=0), 3.0)
nbar = int((DUR - bar0) / (4 * BEAT)) + 1; bars = []
for k in range(nbar):
    a = bar0 + k * 4 * BEAT; m = (tg >= a) & (tg < a + 4 * BEAT)
    bars.append([round(float(E['low'][m].mean()), 3), round(float(E['hi'][m].mean()), 3), round(float(E['voc'][m].mean()), 3)] if m.any() else [0, 0, 0])
data = {'bpm': bpm, 'beat': BEAT, 'beat0': round(beat0, 4), 'bar0': round(bar0, 4), 'dur': round(DUR, 3), 'fps_env': FPS, 'lines': L,
        'env': {k: [round(float(v), 3) for v in E[k]] for k in E}, 'kick': kick, 'snare': snare, 'bars': bars}
TJS = os.path.join(P, 'src/data/timing.js'); os.makedirs(os.path.dirname(TJS), exist_ok=True)
open(TJS, 'w', encoding='utf-8').write('window.TIMING=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')

# ---------------------------------------------------------------- 4) 曲の地図
print('[4/4] 曲の地図 → work/songmap.md')
barno = lambda t: (t - bar0) / (4 * BEAT)
md = [f'# 曲の地図', '', f'- 曲長 {DUR:.2f}s / BPM {bpm} / 1拍 {BEAT:.4f}s / 1小節 {4 * BEAT:.3f}s / beat0 {beat0:.3f}s / bar0 {bar0:.3f}s（bar(k) = bar0 + k×小節）', '',
      '| 行 | セクション | 開始 | 終了 | 小節 | 歌詞 | 要確認 |', '|---|---|---|---|---|---|---|']
prev_end = 0.0; gaps = []
for l in L:
    g = l['start'] - prev_end
    if g > 2 * 4 * BEAT * 0.9: gaps.append((prev_end, l['start']))
    md.append(f"| {l['i']} | {l['sec']} | {l['start']:.2f} | {l['end']:.2f} | {barno(l['start']):.1f} | {l['text']} | {'、'.join(flags.get(l['i'], []))} |"); prev_end = l['end']
if DUR - prev_end > 4 * BEAT: gaps.append((prev_end, DUR))
md += ['', '## 歌の無い区間（前奏・間奏・後奏。カットを置くときは at: か bar: で時刻を指定）', '']
md += [f'- {a:.2f}s 〜 {b:.2f}s（{b - a:.1f}s、小節 {barno(a):.1f} 〜 {barno(b):.1f}）' for a, b in gaps] or ['- なし']
# ショート候補: 最初のサビ（セクション名に chorus / サビ / hook を含む最初のかたまり）＋ 直前の1行
ch = [l for l in L if re.search(r'chorus|サビ|hook|drop', l['sec'], re.I)]
short = None
if ch:
    first = [l for l in ch if l['sec'] == ch[0]['sec']]; i0 = first[0]['i']; i1 = first[-1]['i']
    a = L[i0 - 1]['start'] - 0.15 if i0 > 0 and first[0]['start'] - L[i0 - 1]['start'] < 6 else first[0]['start'] - 0.3
    b = min(L[i1 + 1]['start'] - 0.2 if i1 + 1 < len(L) else DUR, first[-1]['end'] + 1.6)
    if b - a > 58: b = a + 58
    short = (round(max(0, a), 2), round(b, 2), i0, i1)
else:
    win = int(round(28 / (4 * BEAT))); en = np.array([b_[0] + b_[1] + b_[2] for b_ in bars]); k = int(np.argmax(np.convolve(en, np.ones(win), 'valid'))) if len(en) > win else 0
    short = (round(bar0 + k * 4 * BEAT, 2), round(min(DUR, bar0 + (k + win) * 4 * BEAT), 2), None, None)
md += ['', '## ショート版（9:16）の範囲の候補', '', f'- SONG.short = {{ from: {short[0]}, to: {short[1]} }}（{short[1] - short[0]:.1f}s）' + (f' … 行 {short[2]}〜{short[3]} のサビ＋直前の1行' if short[2] is not None else ' … いちばん音の厚い約28秒'),
       '- 切れ目は歌声の無い瞬間に置く（下の「歌の切れ目」から選ぶ）。60秒以内。', '', '## 歌の切れ目（行と行の間が 0.25 秒以上あいている所）', '']
for a, b in zip(L[:-1], L[1:]):
    if b['start'] - a['end'] >= 0.25: md.append(f"- 行{a['i']}→{b['i']}: {a['end']:.2f}s 〜 {b['start']:.2f}s")
md += ['', '## 小節ごとの音の厚み（低域 / 高域 / 歌。サビ・ドロップ・静かな所を探す目安）', '', '```']
emax = max((b_[0] + b_[1]) for b_ in bars) + 1e-9
for k in range(0, nbar, 8):
    md.append(f'{k:3d} ({bar0 + k * 4 * BEAT:6.1f}s) ' + ' '.join('▁▂▃▄▅▆▇█'[min(7, int((bars[j][0] + bars[j][1]) / emax * 7.99))] for j in range(k, min(nbar, k + 8))) + '   歌 ' + ''.join('█' if bars[j][2] > 0.25 else '·' for j in range(k, min(nbar, k + 8))))
md += ['```', '']
open(os.path.join(WORK, 'songmap.md'), 'w', encoding='utf-8').write('\n'.join(md))
json.dump({'short': {'from': short[0], 'to': short[1]}, 'gaps': gaps, 'flags': flags, 'bpm': bpm}, open(os.path.join(WORK, 'songmap.json'), 'w'), ensure_ascii=False)
for l in L: print(f"{l['i']:3d} {l['start']:7.2f}-{l['end']:7.2f} [{l['sec'][:8]:8s}] {l['text']}" + (f"   ← 要確認: {'、'.join(flags[l['i']])}" if l['i'] in flags else ''))
print(f'拍 {len(kick)} kick / {len(snare)} snare / {nbar} 小節。要確認 {len(flags)} 行。ショート候補 {short[0]}〜{short[1]}s')
print('次: work/songmap.md を読み、要確認の行は歌詞の読み（{表示|よみ}）を直して再実行。')
