#!/usr/bin/env bash
# MV 制作の道具とモデルを用意する。何度実行してもよい（足りないものだけ入れる）。
#   bash scripts/setup.sh [--esrgan]
#   --esrgan : 小さい素材をきれいに拡大する Real-ESRGAN も入れる（torch が必要。任意）
# モデルの置き場所: $MV_MODELS（既定 ~/.cache/vocaloid-mv/models、合計 約1.2GB）
set -uo pipefail
MODELS="${MV_MODELS:-$HOME/.cache/vocaloid-mv/models}"; mkdir -p "$MODELS"
ESRGAN=0; for a in "$@"; do [ "$a" = "--esrgan" ] && ESRGAN=1; done
fail=0
need() { if command -v "$1" >/dev/null 2>&1; then echo "✓ $1"; else echo "✗ $1 がありません … $2"; fail=1; fi; }
need ffmpeg  "apt-get install -y ffmpeg / brew install ffmpeg"
need ffprobe "ffmpeg に同梱"
need node    "Node.js 18 以上"
need npm     "Node.js に同梱"
need python3 "Python 3.9 以上"
need curl    "apt-get install -y curl"
[ "$fail" = 0 ] || { echo "上の道具を入れてから、もう一度実行してください。"; exit 1; }

# ---- Python パッケージ
PKGS="numpy scipy librosa soundfile pillow opencv-python-headless onnxruntime kaldi-native-fbank sherpa-onnx"
[ "$ESRGAN" = 1 ] && PKGS="$PKGS torch"
missing=$(python3 - $PKGS <<'PY'
import sys, importlib.util
name = {'pillow': 'PIL', 'opencv-python-headless': 'cv2', 'kaldi-native-fbank': 'kaldi_native_fbank', 'sherpa-onnx': 'sherpa_onnx'}
print(' '.join(p for p in sys.argv[1:] if importlib.util.find_spec(name.get(p, p)) is None))
PY
)
if [ -n "$missing" ]; then
  echo "pip install: $missing"
  python3 -m pip install -q $missing 2>/dev/null || python3 -m pip install -q --user $missing 2>/dev/null || python3 -m pip install -q --break-system-packages $missing || { echo "✗ pip install に失敗しました: $missing"; exit 1; }
fi
echo "✓ Python パッケージ"

# ---- モデル
get() {  # get <保存名> <URL>
  if [ -s "$MODELS/$1" ]; then echo "✓ $1"; return 0; fi
  echo "… $1 をダウンロード"
  curl -L --fail --retry 4 --retry-delay 3 -sS -o "$MODELS/$1.part" "$2" && mv "$MODELS/$1.part" "$MODELS/$1" && echo "✓ $1" || { rm -f "$MODELS/$1.part"; echo "✗ $1 を取得できません（$2）"; return 1; }
}
SV=sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17
get uvr_voc_ft.onnx "https://github.com/k2-fsa/sherpa-onnx/releases/download/source-separation-models/UVR-MDX-NET-Voc_FT.onnx" || fail=1
if [ -s "$MODELS/$SV/model.onnx" ] && [ -s "$MODELS/$SV/tokens.txt" ]; then echo "✓ $SV"; else
  get "$SV.tar.bz2" "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$SV.tar.bz2" && tar xjf "$MODELS/$SV.tar.bz2" -C "$MODELS" && rm -f "$MODELS/$SV.tar.bz2" "$MODELS/$SV/model.int8.onnx" && rm -rf "$MODELS/$SV/test_wavs" && echo "✓ $SV" || fail=1
fi
# 以下は任意（無くても動く）: 背景が透過でない絵の AI 切り抜き、高品質拡大
get isnet-anime.onnx "https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-anime.onnx" || echo "  （任意。背景つきの絵は「縁からの塗りつぶし」で抜きます）"
[ "$ESRGAN" = 1 ] && { get RealESRGAN_x4plus_anime_6B.pth "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth" || echo "  （任意）"; }

# ---- ブラウザ（レンダリング用）
if node -e "require('playwright')" >/dev/null 2>&1; then echo "✓ playwright"; else echo "△ playwright は各プロジェクトに new_project.py が入れます（npm i -D playwright && npx playwright install chromium）"; fi

[ "$fail" = 0 ] && echo "準備完了: モデル $MODELS" || { echo "✗ 必須モデルを取得できませんでした。ネットワーク（github.com へのダウンロード）を確認してください。"; exit 1; }
