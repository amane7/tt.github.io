# Sparkliar — Music Video

楽曲「Sparkliar」のリリックMV（1920×1080 / 30fps / 3:14）を、コードだけで生成するプロジェクトです。
HTML Canvas 2D で「時刻 t の純関数」として全フレームを描き、Playwright(Chromium) でキャプチャして ffmpeg で H.264 にします。

> 音源・キャラクター画像・完成した動画は **このリポジトリに含めていません**（`.gitignore` 済み）。
> 手元で再レンダする場合は下記の場所に素材を置いてください。

## コンセプト

- **ジッパー** = 閉じ込めた本音／「liar」　**線香花火** = 「Spark」、勝手に燃やす命
- カラースクリプト: 黒（イントロ）→ 生成りのスケッチブック（Aメロ）→ 闇とマゼンタ（Bメロ）→ 最大出力のサビ
  → HUD（2番）→ 線香花火の夜（落ちサビ）→ マゼンタ反転（ラスサビ1）→ 金色（ラスサビ2）→ アウトロ／「ぽとり」
- 歌詞は1文字単位で歌唱タイミングに同期（強制アライメント）。キック／スネア／音量エンベロープにも反応します。

## 構成

| パス | 内容 |
| --- | --- |
| `src/core.js` | タイミング・イージング・歌詞ブロック／縦書き・スプライト・パーティクル・ジッパー等の描画部品 |
| `src/main.js` | シーン登録と合成、ポスト処理（RGBずれ・ブルーム・グレイン・ビネット・グリッチ） |
| `src/scenes_a.js` | イントロ／Aメロ／Bメロ／ブレイク |
| `src/scenes_b.js` | サビ1／間奏／2番 |
| `src/scenes_c.js` | 落ちサビ（ブリッジ）／ラスサビ1・2／アウトロ／エンドカード |
| `src/data/timing.js` | 歌詞の文字タイミング・拍グリッド(130BPM)・音量エンベロープ（`tools/build_timing.py` が生成） |
| `lyrics.txt` | 歌詞（`{表示|読み}` でアライメント用の読みを指定） |
| `tools/` | 素材づくり：ボーカル分離 → CTC強制アライメント → タイミング生成、設定画の4倍アップスケール → 切り抜き |
| `render.mjs` | 本番レンダ（並列キャプチャ → x264 → 音声多重化） |
| `tools/shot.mjs` | 任意の時刻の静止画コンタクトシートを書き出すプレビュー |

## 使い方

```bash
npm install            # フォント(@fontsource)。playwright と ffmpeg は別途必要
# 素材を配置:
#   assets/audio/Sparkliar.mp3 , assets/audio/song_44k.wav（44.1kHz WAV）
#   assets/art/*.png（tools/art.py が設定画から切り出す RGBA スプライト）
node tools/shot.mjs out/preview.jpg 12 45 100 150   # 静止画プレビュー
node render.mjs                                      # out/Sparkliar_MV.mp4 を生成（4コアで約9分）
node render.mjs --from 39 --to 47 --out out/part.mp4 # 一部だけ
node tools/shot.mjs out/thumbnail.jpg --full 177     # 1920×1080 の単体フレーム（サムネイル用）
tools/qc.sh out/Sparkliar_MV.mp4 out/qc.jpg 12 45 100 # エンコード後の動画から検収用シートを作る
```

ブラウザで `src/index.html?play` を開くと音源つきのリアルタイムプレビューになります（要ローカルHTTPサーバ）。

## 素材パイプライン（参考）

1. `tools/separate_vocals.py` … UVR-MDX(sherpa-onnx) でボーカル／伴奏を分離
2. `tools/align.py` … SenseVoice(CTC) の出力に歌詞を強制アライメントして1文字ごとの時刻を得る
3. `tools/build_timing.py` … 拍グリッド・キック／スネア検出・エンベロープと合わせて `src/data/timing.js` を出力
4. `tools/upscale.py` → `tools/art.py` … 設定画を Real-ESRGAN(anime 6B) で4倍にし、ポーズ・表情・小物を切り抜き
