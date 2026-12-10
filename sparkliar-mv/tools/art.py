"""透過済みのキャラクター素材 (assets/src) から MV 用スプライト (assets/art/*.png + meta.json) を作る。

  python3 tools/art.py assets/src assets/art [--esrgan DIR]

素材は切り抜き済み (RGBA) なので、ここでは色にも輪郭にも手を入れない。やるのは
  - 余白のトリミング
  - 「基準枠 (ref)」の付与 … シーン側のレイアウト（アンカー・高さ・顔の位置）は基準枠に対する比率で書いてある
  - 角・マイク・ロゴなど小さい素材の拡大（--esrgan に upscale.py と models/ のあるディレクトリを渡すと Real-ESRGAN、無ければ Lanczos）
"""
import sys, os, json, subprocess
import numpy as np, cv2
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
ESR = sys.argv[sys.argv.index('--esrgan') + 1] if '--esrgan' in sys.argv else None
os.makedirs(OUT, exist_ok=True)
WORK = os.path.join(OUT, '_work'); os.makedirs(WORK, exist_ok=True)
PAD = 14


def load(name):
    for ext in ('.webp', '.png'):
        p = os.path.join(SRC, name + ext)
        if os.path.exists(p): return clean(np.array(Image.open(p).convert('RGBA')))
    raise FileNotFoundError(name)


def clean(im):
    """本体から離れた、ごく薄い画素のかたまり（隅に残った透かしの跡など）だけを消す。絵そのものには触れない。"""
    a = im[..., 3]
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 12).astype(np.uint8), connectivity=8)
    for i in range(1, n):
        x, y, w, h, area = st[i]
        if a[y:y + h, x:x + w][lab[y:y + h, x:x + w] == i].max() < 64: im[y:y + h, x:x + w][lab[y:y + h, x:x + w] == i] = 0
    return im


def bbox(a, thr=12):
    ys, xs = np.where(a > thr); return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def save(name, im, ref=None, face=None):
    """im: RGBA, ref: (x,y,w,h) in im px, face: (ex,ey,fw) in im px (eye centre + face width)."""
    x0, y0, x1, y1 = bbox(im[..., 3])
    x0, y0 = max(0, x0 - PAD), max(0, y0 - PAD); x1, y1 = min(im.shape[1], x1 + PAD), min(im.shape[0], y1 + PAD)
    crop = im[y0:y1, x0:x1].copy()
    crop[crop[..., 3] == 0] = 0  # 透明画素の色を捨てる（容量）
    Image.fromarray(crop).save(os.path.join(OUT, name + '.png'), optimize=True)
    r = [0, 0, x1 - x0, y1 - y0] if ref is None else [ref[0] - x0, ref[1] - y0, ref[2], ref[3]]
    m = {'w': x1 - x0, 'h': y1 - y0, 'ref': [round(v, 2) for v in r]}
    if face: m['face'] = {'ex': round((face[0] - x0 - r[0]) / r[2], 4), 'ey': round((face[1] - y0 - r[1]) / r[3], 4), 'fw': round(face[2] / r[2], 4)}
    META[name] = m
    print(f'{name:12s} {m}')


META = {}

# ---- 1) キャラクター -------------------------------------------------------
# 旧スプライト（設定画から切り抜いた v1）と同じ枠に収まるよう、v1 のキャンバスを新素材の画素座標に写したもの。
#   new→old が  p_old = s * p_new + (tx, ty)  のとき  ref = (-tx/s, -ty/s, ow/s, oh/s)
# 係数は SIFT 対応点 + RANSAC で求めた（回転は 0 とみなす）。face は v1 で使っていた目元位置を同じ変換で写す。
FIT = {
    'front':    dict(s=1.74784, tx=-656.29, ty=-48.67, ow=1501, oh=3636, face=(.48, .185, .3)),
    'back':     dict(s=1.88801, tx=-811.96, ty=-90.13, ow=1319, oh=3614),
    'profile':  dict(s=0.72137, tx=-307.62, ty=-11.24, ow=801,  oh=1350, face=(.33, .55, .5)),
    'ex_smirk': dict(s=0.58475, tx=-83.25,  ty=-20.01, ow=978,  oh=1180, face=(.5, .555, .5)),
    'ex_sing':  dict(s=0.68724, tx=-85.16,  ty=-23.59, ow=1216, oh=1249, face=(.41, .545, .42)),
    'ex_prank': dict(s=0.64928, tx=-25.57,  ty=-19.98, ow=1254, oh=1200, face=(.475, .56, .42)),
    'ex_pout':  dict(s=0.66124, tx=-180.39, ty=-34.19, ow=992,  oh=1193, face=(.445, .6, .5)),
}
FACE_PX = {}
for name, f in FIT.items():
    im = load(name); s = f['s']
    ref = [-f['tx'] / s, -f['ty'] / s, f['ow'] / s, f['oh'] / s]
    if name == 'front':  # 新しい立ち絵は脚が少し短い → 足元（下端）を枠の下端に合わせる
        ref[3] = bbox(im[..., 3])[3] + PAD - ref[1]
    face = None
    if 'face' in f:
        ex, ey, fw = f['face']
        face = ((ex * f['ow'] - f['tx']) / s, (ey * f['oh'] - f['ty']) / s, fw * f['ow'] / s); FACE_PX[name] = face
    save(name, im, ref, face)

# 追加の表情（v1 には無かった絵）。同じ顔の絵との対応 p_base = s*p + t を使って、基準枠と目元位置を base から写す。
# こうしておくと、シーン側では名前を差し替えるだけで同じ位置・大きさに収まる。
REFPX = {n: (-f['tx'] / f['s'], -f['ty'] / f['s'], f['ow'] / f['s'], f['oh'] / f['s']) for n, f in FIT.items()}
EXTRA = {
    'ex_wink':  ('ex_smirk', 1.21413, -172.34, -3.12),   # ウインク＋爪を立てた手
    'ex_grin':  ('ex_smirk', 1.05376, -58.65, -23.54),   # 両目を開けたニヤリ
    'ex_angry': ('ex_pout',  0.98944, 17.88, 13.94),     # むくれ顔（怒りマーク）
    'ex_shout': ('ex_grin',  0.96996, -5.73, 15.34),     # 正面のシャウト
}
for name, (base, s, tx, ty) in EXTRA.items():
    bx, by, bw = FACE_PX[base]
    face = ((bx - tx) / s, (by - ty) / s, bw / s); FACE_PX[name] = face
    rx, ry, rw, rh = REFPX[base]
    REFPX[name] = ((rx - tx) / s, (ry - ty) / s, rw / s, rh / s)
    save(name, load(name), REFPX[name], face)
save('side', load('side'))


# ---- 2) 拡大して使う小物 ----------------------------------------------------
def upscale4(name, rgba):
    """RGBA を 4 倍に。色は黒地に合成して拡大、アルファは別に拡大して締める。"""
    a = rgba[..., 3:4].astype(np.float32) / 255
    rgb = (rgba[..., :3].astype(np.float32) * a).astype(np.uint8)
    src = os.path.join(WORK, name + '_in.png'); dst = os.path.join(WORK, name + '_x4.png')
    Image.fromarray(rgb).save(src)
    if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src) - 1e9:
        if ESR:
            subprocess.run([sys.executable, os.path.join(ESR, 'upscale.py'), os.path.abspath(src), os.path.abspath(dst)], cwd=ESR, check=True, stdout=subprocess.DEVNULL)
        else:
            Image.fromarray(rgb).resize((rgb.shape[1] * 4, rgb.shape[0] * 4), Image.LANCZOS).save(dst)
    up = np.array(Image.open(dst).convert('RGB')).astype(np.float32)
    A = cv2.resize(rgba[..., 3], None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
    A = np.clip((A - .5) * 1.8 + .5, 0, 1)
    # 黒地に合成した色を戻す（半透明部は不透明時の色に近づける）
    col = np.clip(up / np.maximum(cv2.GaussianBlur(A, (0, 0), 1.2), .35)[..., None], 0, 255)
    return np.dstack([col, A * 255]).astype(np.uint8)


def shrink(im, k):
    return np.array(Image.fromarray(im).resize((max(1, round(im.shape[1] * k)), max(1, round(im.shape[0] * k))), Image.LANCZOS))


def component(im, box, keep_all=False):
    """シート上の box=(x,y,w,h) にある部品だけを取り出す（隣の部品や見出し文字は消す）。"""
    x, y, w, h = box; p = 10
    x0, y0, x1, y1 = max(0, x - p), max(0, y - p), min(im.shape[1], x + w + p), min(im.shape[0], y + h + p)
    c = im[y0:y1, x0:x1].copy()
    if not keep_all:
        n, lab, st, _ = cv2.connectedComponentsWithStats((c[..., 3] > 40).astype(np.uint8), connectivity=8)
        main = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        keep = cv2.dilate((lab == main).astype(np.uint8), np.ones((7, 7), np.uint8))
        c[..., 3] = c[..., 3] * keep
    return c


# 角: 横顔の絵から手前の角を輪郭線に沿って切り出す（根元は髪に重なっているので輪郭線の中心で切る）
prof = load('profile')
poly = np.array([(1000, 40), (1300, 40), (1300, 462), (1286, 480), (1284, 500), (1282, 540), (1276, 590), (1262, 650), (1232, 706), (1192, 742),
                 (1140, 757), (1090, 754), (1045, 737), (1013, 707), (986, 660), (979, 610), (981, 560), (998, 510), (1035, 450), (1064, 406), (1060, 392), (1000, 380)], np.int32)
mask = np.zeros(prof.shape[:2], np.uint8); cv2.fillPoly(mask, [poly], 255, lineType=cv2.LINE_AA)
horn = prof.copy(); horn[..., 3] = (horn[..., 3].astype(np.float32) * mask / 255).astype(np.uint8)
x0, y0, x1, y1 = bbox(horn[..., 3]); horn = horn[y0 - 6:y1 + 6, x0 - 6:x1 + 6]
save('horn', shrink(upscale4('horn', horn), .4))

props = load('props')
save('mic', shrink(upscale4('mic', component(props, (440, 204, 146, 559))), .5))        # 立てたマイク（コードなし）
save('mic_wired', shrink(upscale4('mic_wired', component(props, (80, 206, 310, 603))), .5))  # 斜めのマイク（コードあり）
save('bandaid', shrink(upscale4('bandaid', component(props, (690, 1178, 223, 190))), .5))
save('pin', shrink(upscale4('pin', component(props, (700, 778, 238, 253))), .5))
save('zipper', shrink(upscale4('zipper', component(props, (689, 202, 200, 451))), .5))
save('spark_gold', component(props, (985, 1160, 200, 220), keep_all=True))
save('spark_pink', component(props, (1190, 1160, 190, 220), keep_all=True))

# ロゴ: 「Sparkliar」本体 / 「わたしは」 / 右の集中線マーク を別々に
lg = load('logo')
body = component(lg, (43, 131, 1202, 332))
up = shrink(upscale4('logo', body), .5)
star = ((915 - 33) * 2, (187 - 121) * 2)  # 「i」の火花の中心（切り出し後の座標 ×2）
x0, y0, x1, y1 = bbox(up[..., 3])
save('logo', up)
META['logo']['star'] = [round((star[0] - (x0 - PAD)) / META['logo']['w'], 4), round((star[1] - (y0 - PAD)) / META['logo']['h'], 4)]
save('logo_watashi', shrink(upscale4('logo_watashi', component(lg, (52, 84, 418, 119))), .5))
bur = lg.copy(); bur[:, :1280] = 0
save('logo_burst', shrink(upscale4('logo_burst', bur[80:340, 1280:1540]), .5))

json.dump(META, open(os.path.join(OUT, 'meta.json'), 'w'), indent=1)
print('wrote', len(META), 'sprites')
