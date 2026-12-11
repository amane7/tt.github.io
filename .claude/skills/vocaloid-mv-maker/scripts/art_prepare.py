#!/usr/bin/env python3
"""キャラクター素材 (assets/src) → MV 用スプライト (assets/art/*.png + meta.json)。

  python3 art_prepare.py <project> [--esrgan]

1回目は <project>/art.json（素材の台帳）を自動で作る。work/art_sheet.jpg を見て台帳を直し、もう一度実行する。

art.json
  { "sprites": {
      "front":    { "src": "front.webp", "role": "full", "face": [0.48, 0.19, 0.30] },
      "ex_smirk": { "src": "smirk.png",  "role": "bust", "face": [0.50, 0.55, 0.50] },
      "logo":     { "src": "logo.png",   "role": "logo" },
      "mic":      { "src": "props.webp", "role": "prop", "box": [440, 204, 146, 559], "upscale": 2 } } }

  role   full = 全身（足まで写っている） / bust = バストアップ・顔・表情差分 / logo = タイトルロゴ（名前は logo にする） / prop = 小物
  face   [目の中心 x, 目の中心 y, 顔の幅] を「切り抜き後の絵」に対する比率 0〜1 で。art_sheet.jpg の目盛りで読む。
         キャラクターの絵には必ず付ける（顔を基準に配置・目元カットインをするため）。自動検出は初期値にすぎない。
  box    シート画像から1つだけ切り出すときの範囲 [x, y, w, h]（元画像のピクセル）。keep_all: true で範囲内を全部残す
  cut    bust は「下が切れている絵」として、切れ目が画面に出ないように置く。切れていない絵なら false
  matte  背景が透過でない絵の抜き方: "auto"（既定） / "flood"（縁からつながる単色背景だけを抜く） / "isnet"（AI 切り抜き） / "none"
  upscale  小さい素材の拡大倍率 2 or 4（--esrgan で Real-ESRGAN、無ければ Lanczos）

透過済みの素材は色にも輪郭にも一切手を入れない（余白を切るだけ）。背景抜きは「透過素材が無いとき」の最後の手段で、
肌や白い服が背景と同じ色だと穴が開く。抜いた結果は必ず art_sheet.jpg（市松模様の上に置いてある）で確かめること。
"""
import sys, os, json, argparse, subprocess, colorsys
import numpy as np, cv2
from PIL import Image

ap = argparse.ArgumentParser(); ap.add_argument('project'); ap.add_argument('--esrgan', action='store_true')
ap.add_argument('--models', default=os.environ.get('MV_MODELS', os.path.expanduser('~/.cache/vocaloid-mv/models')))
A = ap.parse_args()
P = os.path.abspath(A.project); SRC = os.path.join(P, 'assets/src'); OUT = os.path.join(P, 'assets/art'); WORK = os.path.join(P, 'work'); MAN = os.path.join(P, 'art.json')
os.makedirs(OUT, exist_ok=True); os.makedirs(WORK, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__)); PAD = 14; MAXDIM = 2600
EXT = ('.png', '.webp', '.jpg', '.jpeg')
_cache = {}


def load_src(fn):
    if fn not in _cache:
        p = os.path.join(SRC, fn)
        if not os.path.exists(p): sys.exit(f'art.json: 素材がありません {p}')
        _cache[fn] = np.array(Image.open(p).convert('RGBA'))
    return _cache[fn].copy()


def has_alpha(im): return (im[..., 3] < 250).mean() > 0.01


def matte_flood(im, tol=14):
    """縁からつながっている「背景色に近い」画素だけを透明にする。絵の内側の同じ色には触れない。"""
    rgb = im[..., :3]; lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    border = np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]); bg = np.median(border, axis=0)
    near = (np.linalg.norm(lab - bg, axis=2) < tol).astype(np.uint8)
    n, lab_cc = cv2.connectedComponents(near, connectivity=4)
    edge = np.unique(np.concatenate([lab_cc[0], lab_cc[-1], lab_cc[:, 0], lab_cc[:, -1]])); edge = edge[edge != 0]
    bgm = np.isin(lab_cc, edge)
    a = np.where(bgm, 0, 255).astype(np.uint8)
    a = cv2.GaussianBlur(cv2.erode(a, np.ones((3, 3), np.uint8)), (0, 0), 0.8)
    out = im.copy(); out[..., 3] = a
    return out, float((np.linalg.norm(border - bg, axis=1) < tol).mean())   # 縁のうち背景色に近い画素の割合（高い = 単色背景）


def matte_isnet(im):
    import onnxruntime as ort
    mp = os.path.join(A.models, 'isnet-anime.onnx')
    if not os.path.exists(mp): return None
    sess = ort.InferenceSession(mp, providers=['CPUExecutionProvider']); h, w = im.shape[:2]
    x = cv2.resize(im[..., :3], (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
    x = ((x - 0.5) / 1.0).transpose(2, 0, 1)[None]
    y = sess.run(None, {sess.get_inputs()[0].name: x})[0][0, 0]; y = (y - y.min()) / (y.max() - y.min() + 1e-9)
    a = cv2.resize(y, (w, h), interpolation=cv2.INTER_LINEAR); a = np.clip((a - 0.5) * 2.2 + 0.5, 0, 1)
    out = im.copy(); out[..., 3] = (a * 255).astype(np.uint8); return out


def clean(im):
    """本体から離れた、ごく薄い画素のかたまり（透かしの跡など）だけを消す。"""
    a = im[..., 3]; n, lab, st, _ = cv2.connectedComponentsWithStats((a > 12).astype(np.uint8), connectivity=8)
    for i in range(1, n):
        x, y, w, h, _ = st[i]; m = lab[y:y + h, x:x + w] == i
        if a[y:y + h, x:x + w][m].max() < 64: im[y:y + h, x:x + w][m] = 0
    return im


def bbox(a, thr=12):
    ys, xs = np.where(a > thr)
    if not len(xs): return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def component(im, box, keep_all=False):
    x, y, w, h = [int(v) for v in box]; p = 0 if keep_all else 10      # keep_all は指定した範囲そのまま（隣の文字や絵を巻き込まない）
    x0, y0, x1, y1 = max(0, x - p), max(0, y - p), min(im.shape[1], x + w + p), min(im.shape[0], y + h + p)
    c = im[y0:y1, x0:x1].copy()
    if not keep_all:
        n, lab, st, _ = cv2.connectedComponentsWithStats((c[..., 3] > 40).astype(np.uint8), connectivity=8)
        if n > 1:
            main = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); keep = cv2.dilate((lab == main).astype(np.uint8), np.ones((7, 7), np.uint8)); c[..., 3] = c[..., 3] * keep
    return c


def upscale(name, rgba, k):
    a = rgba[..., 3:4].astype(np.float32) / 255; rgb = (rgba[..., :3].astype(np.float32) * a).astype(np.uint8)
    src = os.path.join(WORK, name + '_in.png'); dst = os.path.join(WORK, name + '_x4.png'); Image.fromarray(rgb).save(src)
    ok = False
    if A.esrgan:
        r = subprocess.run([sys.executable, os.path.join(HERE, 'upscale.py'), src, dst, os.path.join(A.models, 'RealESRGAN_x4plus_anime_6B.pth')], stdout=subprocess.DEVNULL)
        ok = r.returncode == 0 and os.path.exists(dst)
        if not ok: print(f'  ! {name}: Real-ESRGAN が使えないので Lanczos で拡大します')
    if not ok: Image.fromarray(rgb).resize((rgb.shape[1] * 4, rgb.shape[0] * 4), Image.LANCZOS).save(dst)
    up = np.array(Image.open(dst).convert('RGB')).astype(np.float32)
    Al = cv2.resize(rgba[..., 3], None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255; Al = np.clip((Al - .5) * 1.8 + .5, 0, 1)
    col = np.clip(up / np.maximum(cv2.GaussianBlur(Al, (0, 0), 1.2), .35)[..., None], 0, 255); big = np.dstack([col, Al * 255]).astype(np.uint8)
    f = k / 4.0
    return big if abs(f - 1) < 1e-3 else np.array(Image.fromarray(big).resize((max(1, round(big.shape[1] * f)), max(1, round(big.shape[0] * f))), Image.LANCZOS))


_casc = None


def detect_face(im):
    """アニメ顔の検出（lbpcascade_animeface）。戻り値 (目の中心x, 目の中心y, 顔幅) px。見つからなければ None。"""
    global _casc
    cp = os.path.join(A.models, 'lbpcascade_animeface.xml')
    if _casc is None: _casc = cv2.CascadeClassifier(cp) if (os.path.exists(cp) and hasattr(cv2, 'CascadeClassifier')) else False   # OpenCV 5 には無い → 目で合わせる
    if not _casc: return None
    a = im[..., 3:4].astype(np.float32) / 255; rgb = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    k = min(1.0, 1200 / max(rgb.shape[:2])); g = cv2.equalizeHist(cv2.cvtColor(cv2.resize(rgb, None, fx=k, fy=k), cv2.COLOR_RGB2GRAY))
    fs = _casc.detectMultiScale(g, scaleFactor=1.08, minNeighbors=4, minSize=(int(60 * k) + 24, int(60 * k) + 24))
    if not len(fs): return None
    x, y, w, h = max(fs, key=lambda f: f[2] * f[3]) / k
    return (x + w / 2, y + h * 0.58, w * 0.95)


def guess_role(name, im, cut_b):
    n = name.lower()
    if any(k in n for k in ('logo', 'title', 'ロゴ')): return 'logo'
    if any(k in n for k in ('prop', 'item', 'parts', 'icon', '小物')): return 'prop'
    b = bbox(im[..., 3]); h, w = b[3] - b[1], b[2] - b[0]
    return 'full' if (h / w >= 2.0 and not cut_b) else 'bust'      # 縦に細長い＝全身とみなす（違っていたら台帳で直す）


# ---------------------------------------------------------------- 台帳
if not os.path.isdir(SRC) or not [f for f in os.listdir(SRC) if f.lower().endswith(EXT)]: sys.exit(f'素材がありません: {SRC} に PNG / WebP / JPG を置いてください')
first = not os.path.exists(MAN)
if first:
    man = {'sprites': {}}
    for f in sorted(os.listdir(SRC)):
        if f.lower().endswith(EXT): man['sprites'][os.path.splitext(f)[0].replace(' ', '_')] = {'src': f}
else: man = json.load(open(MAN, encoding='utf-8'))

META = {}; SHEET = []; pal_px = []
for name, sp in man['sprites'].items():
    im = load_src(sp['src']); note = []
    if not has_alpha(im):
        mode = sp.get('matte', 'auto')
        if mode != 'none':
            fl, flat = matte_flood(im)
            if mode == 'isnet' or (mode == 'auto' and flat < .5):
                r = matte_isnet(im)
                if r is not None: im = r; note.append('背景をAIで切り抜き')
                else: im = fl; note.append('背景が単色でない（isnet モデル無し）→ 縁から抜いた。要確認')
            else: im = fl; note.append('単色背景を抜いた')
            note.append('※透過素材ではありません。穴・縁の残りを確認')
    im = clean(im)
    if sp.get('box'): im = component(im, sp['box'], sp.get('keep_all', False))
    b = bbox(im[..., 3])
    if b is None: print(f'  ! {name}: 不透明な画素がありません。スキップ'); continue
    a = im[..., 3]; cut_b = bool((a[-2:, :] > 128).any(axis=0).mean() > 0.04) and not sp.get('box')
    if sp.get('upscale'): im = upscale(name, im, float(sp['upscale'])); b = bbox(im[..., 3])
    x0, y0 = max(0, b[0] - PAD), max(0, b[1] - PAD); x1, y1 = min(im.shape[1], b[2] + PAD), min(im.shape[0], b[3] + PAD)
    crop = im[y0:y1, x0:x1].copy()
    if max(crop.shape[:2]) > MAXDIM:
        k = MAXDIM / max(crop.shape[:2]); crop = np.array(Image.fromarray(crop).resize((round(crop.shape[1] * k), round(crop.shape[0] * k)), Image.LANCZOS))
    crop[crop[..., 3] == 0] = 0
    h, w = crop.shape[:2]
    role = sp.get('role') or guess_role(name, crop, cut_b); sp.setdefault('role', role)
    m = {'w': w, 'h': h, 'ref': [0, 0, w, h], 'role': role, 'cutB': bool(sp.get('cut', role == 'bust'))}   # バストアップは下が切れている前提（"cut": false で解除）
    if role in ('full', 'bust'):
        if sp.get('face'): face = [float(v) for v in sp['face']]; src_face = '台帳'
        else:
            d = detect_face(crop)
            if d: face = [round(d[0] / w, 3), round(d[1] / h, 3), round(d[2] / w, 3)]; src_face = '自動検出（要確認）'
            else: face = [0.5, 0.16, 0.3] if role == 'full' else [0.5, 0.45, 0.5]; src_face = '仮の値（要修正）'
            sp['face'] = face
        m['face'] = {'ex': face[0], 'ey': face[1], 'fw': face[2]}; note.append('顔: ' + src_face)
        op = crop[crop[..., 3] > 200][::max(1, (crop[..., 3] > 200).sum() // 20000), :3]; pal_px.append(op)
    Image.fromarray(crop).save(os.path.join(OUT, name + '.png'), optimize=True)
    META[name] = m; SHEET.append((name, crop, m, note))
    print(f"{name:14s} {w}x{h} {role:5s}{' 下が切れている絵' if m['cutB'] else ''} {' / '.join(note)}")
json.dump(META, open(os.path.join(OUT, 'meta.json'), 'w'), indent=1)
for f in os.listdir(OUT):   # 台帳から外したスプライトの古い PNG は消す
    if f.endswith('.png') and f[:-4] not in META: os.remove(os.path.join(OUT, f))
# 台帳は「1スプライト1行」で書き戻す（毎回同じ形なので、行単位で直しやすい）
_items = list(man['sprites'].items()); _rest = {k: v for k, v in man.items() if k != 'sprites'}
with open(MAN, 'w', encoding='utf-8') as fo:
    fo.write('{\n' + ''.join(f' {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)},\n' for k, v in _rest.items()) + ' "sprites": {\n')
    fo.write(',\n'.join(f'  {json.dumps(n, ensure_ascii=False) + ":":<14} {json.dumps(sp, ensure_ascii=False)}' for n, sp in _items) + '\n }\n}\n')

# ---------------------------------------------------------------- 確認用シート（市松の上に置き、目盛りと顔の位置を描く）
CELL = 520; cols = min(4, max(1, len(SHEET))); rows = (len(SHEET) + cols - 1) // cols
sheet = np.zeros((rows * (CELL + 46), cols * CELL, 3), np.uint8); sheet[:] = (30, 30, 34)
for n, (name, crop, m, note) in enumerate(SHEET):
    cx, cy = (n % cols) * CELL, (n // cols) * (CELL + 46); h, w = crop.shape[:2]; k = min((CELL - 24) / w, (CELL - 24) / h)
    sm = cv2.resize(crop, (max(1, round(w * k)), max(1, round(h * k))), interpolation=cv2.INTER_AREA); sh, sw = sm.shape[:2]; ox, oy = cx + (CELL - sw) // 2, cy + 40 + (CELL - sh) // 2
    yy, xx = np.mgrid[0:sh, 0:sw]; chk = np.where(((yy // 16 + xx // 16) % 2)[..., None] == 0, np.array([200, 60, 200], np.uint8), np.array([70, 200, 90], np.uint8))
    al = sm[..., 3:4].astype(np.float32) / 255; sheet[oy:oy + sh, ox:ox + sw] = (sm[..., :3] * al + chk * (1 - al)).astype(np.uint8)
    for i in range(11):
        c = (255, 255, 255) if i % 5 == 0 else (150, 150, 150)
        cv2.line(sheet, (ox + round(sw * i / 10), oy), (ox + round(sw * i / 10), oy + sh), c, 1); cv2.line(sheet, (ox, oy + round(sh * i / 10)), (ox + sw, oy + round(sh * i / 10)), c, 1)
        if i % 2 == 0:
            cv2.putText(sheet, f'{i / 10:.1f}', (ox + round(sw * i / 10) - 10, oy - 4), cv2.FONT_HERSHEY_SIMPLEX, .38, (255, 255, 0), 1, cv2.LINE_AA); cv2.putText(sheet, f'{i / 10:.1f}', (max(cx, ox - 26), oy + round(sh * i / 10) + 4), cv2.FONT_HERSHEY_SIMPLEX, .38, (255, 255, 0), 1, cv2.LINE_AA)
    if 'face' in m:
        f = m['face']; fx, fy, fw = ox + round(f['ex'] * sw), oy + round(f['ey'] * sh), round(f['fw'] * sw)
        cv2.drawMarker(sheet, (fx, fy), (0, 255, 255), cv2.MARKER_CROSS, 26, 2); cv2.line(sheet, (fx - fw // 2, fy), (fx + fw // 2, fy), (0, 255, 255), 2)
        cv2.line(sheet, (fx - fw // 2, fy - 12), (fx - fw // 2, fy + 12), (0, 255, 255), 2); cv2.line(sheet, (fx + fw // 2, fy - 12), (fx + fw // 2, fy + 12), (0, 255, 255), 2)
    cv2.putText(sheet, f"{name} [{m['role']}]" + (' cut' if m['cutB'] else ''), (cx + 8, cy + 24), cv2.FONT_HERSHEY_SIMPLEX, .62, (255, 255, 255), 2, cv2.LINE_AA)
Image.fromarray(sheet).save(os.path.join(WORK, 'art_sheet.jpg'), quality=88)

# ---------------------------------------------------------------- 顔まわりの拡大シート（全身の絵は顔が小さく、上のシートでは face を読み切れない）
FZ = [(n_, c_, m_) for n_, c_, m_, _ in SHEET if 'face' in m_]
if FZ:
    cols = min(4, len(FZ)); rows = (len(FZ) + cols - 1) // cols
    zs = np.zeros((rows * (CELL + 46), cols * CELL, 3), np.uint8); zs[:] = (30, 30, 34)
    for n, (name, crop, m) in enumerate(FZ):
        cx, cy = (n % cols) * CELL, (n // cols) * (CELL + 46); h, w = crop.shape[:2]; f = m['face']; r = max(f['fw'] * w * 1.5, 48)
        x0, x1 = int(max(0, f['ex'] * w - r)), int(min(w, f['ex'] * w + r)); y0, y1 = int(max(0, f['ey'] * h - r)), int(min(h, f['ey'] * h + r))
        sub = crop[y0:y1, x0:x1]; k = min((CELL - 70) / sub.shape[1], (CELL - 70) / sub.shape[0])
        sm = cv2.resize(sub, (max(1, round(sub.shape[1] * k)), max(1, round(sub.shape[0] * k))), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC); sh, sw = sm.shape[:2]; ox, oy = cx + 44 + (CELL - 60 - sw) // 2, cy + 56 + (CELL - 70 - sh) // 2
        yy, xx = np.mgrid[0:sh, 0:sw]; chk = np.where(((yy // 16 + xx // 16) % 2)[..., None] == 0, np.array([200, 60, 200], np.uint8), np.array([70, 200, 90], np.uint8))
        al = sm[..., 3:4].astype(np.float32) / 255; zs[oy:oy + sh, ox:ox + sw] = (sm[..., :3] * al + chk * (1 - al)).astype(np.uint8)
        for ax, (lo, hi, full) in enumerate(((x0, x1, w), (y0, y1, h))):   # 目盛りは「絵全体に対する比率」
            span = (hi - lo) / full; step = next(s_ for s_ in (.01, .02, .05, .1, .2) if span / s_ <= 10); v = np.ceil(lo / full / step) * step
            while v * full <= hi + 1e-6:
                q = round((v * full - lo) * k)
                if ax == 0: cv2.line(zs, (ox + q, oy), (ox + q, oy + sh), (190, 190, 190), 1); cv2.putText(zs, f'{v:.2f}', (ox + q - 14, oy - 5), cv2.FONT_HERSHEY_SIMPLEX, .4, (255, 255, 0), 1, cv2.LINE_AA)
                else: cv2.line(zs, (ox, oy + q), (ox + sw, oy + q), (190, 190, 190), 1); cv2.putText(zs, f'{v:.2f}', (ox - 40, oy + q + 4), cv2.FONT_HERSHEY_SIMPLEX, .4, (255, 255, 0), 1, cv2.LINE_AA)
                v += step
        fx, fy, fw = ox + round((f['ex'] * w - x0) * k), oy + round((f['ey'] * h - y0) * k), round(f['fw'] * w * k)
        cv2.drawMarker(zs, (fx, fy), (0, 255, 255), cv2.MARKER_CROSS, 30, 2); cv2.line(zs, (fx - fw // 2, fy), (fx + fw // 2, fy), (0, 255, 255), 2)
        cv2.line(zs, (fx - fw // 2, fy - 14), (fx - fw // 2, fy + 14), (0, 255, 255), 2); cv2.line(zs, (fx + fw // 2, fy - 14), (fx + fw // 2, fy + 14), (0, 255, 255), 2)
        cv2.putText(zs, f"{name}  face: [{f['ex']}, {f['ey']}, {f['fw']}]", (cx + 8, cy + 24), cv2.FONT_HERSHEY_SIMPLEX, .55, (255, 255, 255), 2, cv2.LINE_AA)
    Image.fromarray(zs).save(os.path.join(WORK, 'art_faces.jpg'), quality=90)

# ---------------------------------------------------------------- 配色の提案（キャラクターの色から）
def hx(rgb): return '#%02x%02x%02x' % tuple(int(round(v)) for v in rgb)
pal = {}
if pal_px:
    px = np.concatenate(pal_px).astype(np.float32) / 255; hsv = np.array([colorsys.rgb_to_hsv(*p) for p in px[::max(1, len(px) // 6000)]])
    sat = hsv[(hsv[:, 1] > .45) & (hsv[:, 2] > .4)]
    if len(sat) > 30:
        hist, _ = np.histogram(sat[:, 0], bins=36, range=(0, 1), weights=sat[:, 1] * sat[:, 2]); k1 = int(hist.argmax()); h1 = (k1 + .5) / 36
        dist = np.minimum(abs(np.arange(36) - k1), 36 - abs(np.arange(36) - k1)); h2c = hist * (dist >= 5); h2 = (int(h2c.argmax()) + .5) / 36 if h2c.max() > hist.max() * .04 else (.125 if min(abs(h1 - .125), 1 - abs(h1 - .125)) > .12 else .52)
    else: h1, h2 = .9, .13
    rgb = lambda h_, s_, v_: [c * 255 for c in colorsys.hsv_to_rgb(h_ % 1, s_, v_)]
    pal = {'key': hx(rgb(h1, .95, .92)), 'acc': hx(rgb(h2, .72, .88)), 'base': hx(rgb(h1 - .12, .52, .24)), 'pop': hx(rgb(h1 + .5, .5, .9))}
    json.dump(pal, open(os.path.join(WORK, 'palette.json'), 'w'), indent=1)
    sw = np.zeros((90, 4 * 180, 3), np.uint8)
    for i, (k, v) in enumerate(pal.items()):
        sw[:, i * 180:(i + 1) * 180] = [int(v[j:j + 2], 16) for j in (1, 3, 5)]; cv2.putText(sw, f'{k} {v}', (i * 180 + 8, 52), cv2.FONT_HERSHEY_SIMPLEX, .55, (255, 255, 255), 2, cv2.LINE_AA)
    Image.fromarray(sw).save(os.path.join(WORK, 'palette.jpg'))
print(f'\n{len(META)} 個のスプライト → assets/art/   確認用: work/art_sheet.jpg（全体） / work/art_faces.jpg（顔まわりの拡大）' + (f"\n配色の提案（キャラの色から）: palette: {json.dumps(pal)}  → work/palette.jpg" if pal else ''))
if first: print('art.json を作りました。art_sheet.jpg で role を、art_faces.jpg で face（目の中心と顔幅。水色の十字と横棒）を確かめて直し、もう一度実行してください。')
if not any(m['role'] in ('full', 'bust') for m in META.values()): print('! キャラクターの絵（role: full / bust）が1枚もありません')
