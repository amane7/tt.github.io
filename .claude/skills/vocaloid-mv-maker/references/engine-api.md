# エンジンの描画API（見せ場を手で描くとき）

`storyboard.js` の `draw` / `mid`、または `src/custom.js` の中で使える関数。すべてグローバル。実装は `src/core.js`（エンジン）・`src/kit.js`（部品）・`src/shots.js`（カット雛形）にあり、雛形の中身は一番の手本になる（似た見た目の雛形を探して読む）。

## 目次
1. 決まりごと（必ず守る）
2. 座標・時間・拍
3. 歌詞の時刻
4. 色
5. 動きの部品（イージング・乱数）
6. キャラクター
7. 文字
8. 背景・図形・粒子
9. 画面全体の効果（FX）
10. カットの中で使える値（S）と、雛形ごとの配置
11. 自作カットの書き方
12. 例

---

## 1. 決まりごと

- **絵は時刻 t だけで決まること。** `Math.random()`、`Date.now()`、前のフレームの状態を持つ変数は使わない（並列レンダーでチャンクごとに絵が変わる・撮り直すたびに変わる）。乱数は `rnd(seed, i)`、揺れは `noise(t * 速さ, seed)`。
- **両方の向きで動くこと。** 座標は `hv(横の値, 縦の値)` で書き分ける。片方だけで良い演出は `only:'h'` / `'v'` のカットに書く。
- `ctx.save()` したら `ctx.restore()`。`globalAlpha`・`globalCompositeOperation`・`filter` を変えたら戻す。
- 重い処理（`ctx.filter = 'blur()'` の多用、数千個の粒子）はレンダー時間に直結する。粒子は 100〜200 個まで。

## 2. 座標・時間・拍

| 名前 | 意味 |
|---|---|
| `W`, `H` | 画面サイズ（横 1920×1080、縦 1080×1920） |
| `VERT` | 縦（9:16）なら true |
| `hv(h, v)` | 横なら h、縦なら v を返す |
| `DUR` | 曲の長さ（秒） |
| `BEAT`, `BAR` | 1拍・1小節の秒数 |
| `bar(k)` | 小節 k の頭の秒 |
| `beatPos(t)`, `barPos(t)` | t が何拍目・何小節目か（小数） |
| `beatIdx(t, div=1)` | 拍の番号（整数）。拍ごとに絵を切り替えるときの種に |
| `beatPulse(t, decay=.18, div=1)` | 拍の頭で 1、すぐ 0 に落ちる値。拍に合わせて脈打たせる |
| `kick(t)`, `snare(t)` | キック／スネアが鳴った瞬間に 1、すぐ落ちる値（音源から検出） |
| `env('mix', t)` | 音量の包絡（0〜1）。`'mix'` 全体 / `'voc'` 歌声 / `'low'` 低音 / `'mid'` 中音 / `'hi'` 高音 |
| `hit(t, t0, decay=.25)` | t0 の瞬間に 1、その後 decay 秒で落ちる。t0 より前は 0。**一撃の基本** |
| `prog(t, a, b)` | a で 0、b で 1 になる進み具合（範囲外は 0/1 に固定） |

## 3. 歌詞の時刻

| 名前 | 意味 |
|---|---|
| `LY[i]` | 歌詞の行 `{ text, sec, start, end, chars:[[文字, 秒], …] }` |
| `lineText(i)` | 行 i の表示文字列 |
| `ct(i, '語', nth=0)` | 行 i の中で「語」の1文字目が歌われる秒（nth = 何回目の出現か） |
| `sub(i, '語')` | `{ t0, t1 }` 語の最初と最後の文字の秒 |

カットの中では `S.a` / `S.b`（カットの始まり・終わり）、`S.pages[n].t0`（n ページ目が出る秒）も使える（一覧は 10 章）。文字は歌われる 0.07 秒前に出るので、語と同時に何かを起こすなら `ct(i, '語') - .07` を基準にする。

## 4. 色

`C.key` `C.acc` `C.base` `C.pop`（`SONG.palette`）と、派生色 `C.keyL`（明）`C.keyD`（暗）`C.accL` `C.accD` `C.base2` `C.base3` `C.deep`（最暗部）、固定色 `C.ink` `C.black` `C.paper` `C.paper2` `C.grey` `C.white` `C.red`。

- `mix(a, b, k)` 2色を混ぜる（k=0 で a、1 で b）
- `rgba(c, alpha)` 半透明にする

色は直書きせず `C.*` から作る。そうしておけば配色を変えたときに見せ場も一緒に変わる。

## 5. 動きの部品

- イージング `E.outE`（勢いよく入って止まる。標準）、`E.outB`（少し行き過ぎて戻る）、`E.outC`、`E.inQ`、`E.inC`、`E.ioC`、`E.outEl`（ばね）、`E.bounce`。使い方：`const k = E.outE(prog(t, a, a + .3));`
- `lerp(a, b, k)`、`sat(x)`（0〜1 に固定）、`clamp(x, a, b)`、`frac(x)`、`TAU`
- `rnd(seed, i)` 0〜1 の決まった乱数、`rr(seed, i, a, b)` 範囲つき
- `noise(x, seed)`、`fbm(x, seed)` −1〜1 のなめらかな揺れ
- `cam(ctx, zoom, rot, cx, cy, dx, dy)` 以降の描画全体を拡大・回転（`ctx.save()` の中で）

## 6. キャラクター

```js
const g = chr(ctx, 'ex_smirk', { fx: hv(1450, 540), fy: hv(470, 1230), fw: hv(400, 560), ol: [12, C.white], sh: [-26, 20, C.key] });
```

- **`chr(ctx, name, o)`** 顔を基準に置く。`fx, fy` = 目の中心を置く座標、`fw` = 顔の幅(px)。どの絵でも同じ見え方になる。戻り値 `{fx, fy, fw, top, bottom, left, right, k}`。
  - `ol: [太さ, 色]` フチ、`sh: [dx, dy, 色]` ずらした影、`sil: 色` シルエットにする、`tint: [色, 濃さ, 合成]` 色をかぶせる、`rot`、`flip`、`a`（不透明度）
  - 下が切れている絵は切れ目が画面内に出ないよう自動で下げる・拡大する（`cover:false` で無効）。`topMin: y` 頭がこの y より上に出ないよう下げる。
- **`chrFull(ctx, name, { x, y, h })`** 全身を足元基準で置く（x = 中心、y = 足元、h = 身長px）
- **`sticker(ctx, name, o)`** 白フチ＋影のステッカー風（`chr` と同じ引数）
- **`eyeBand(ctx, name, { x, y, w, h, skew, zoom, bg, half, border, bw, rot })`** 斜めの帯に目元のアップ。`zoom` = 顔幅(px)
- **`glowEyes(ctx, g, 色, 脈動)`** シルエットの上に光る目（g は `chr` の戻り値）
- **`nightLit(ctx, draw, 暗さ, { x, y, r, a })`** 暗く沈めて光源の側だけ照らす
- **`spr(ctx, name, { x, y, h, ax, ay, sc, rot, flip, a, ol, sh, sil, tint })`** 素の描画。`ax, ay` = 基準点（0〜1）。小物（role: prop）はこれで置く
- `S.spr('bust')` / `S.spr('full')` そのカットの `spr` 指定（無ければ既定の絵）の名前
- `SPR[name]` があるかで絵の有無を確かめられる。`roleOf(name)`、`sprByRole('bust')`

## 7. 文字

- **`S.text(ctx, t, R, st)`** そのカットの歌詞をマークアップどおりに自動で組む。`R = { x, y, w, h, align:'l'|'c'|'r', valign:'t'|'c'|'b' }`、`st` = 文字スタイル。
  - スタイルは `TS.paper()` `TS.dark()` `TS.plate()` `TS.onKey()` `TS.onAcc()` `TS.hero()` `TS.pop()` `TS.soft()` `TS.hud()`。一部だけ変える：`Object.assign(TS.dark(), { cap: hv([150, 230, 330], [130, 200, 310]) })`（`cap` = [普通, 強調, 主役] の最大サイズ）
  - 戻り値の `info.hero`（主役の語の位置 `{x, y, w, h, t0}`）を使うと、語の位置に合わせて何かを描ける
- **`label(ctx, '文字', x, y, { f, s, c, align, a, rot, tr, o, ow })`** 歌詞以外の1行（クレジット、飾りの英字）。時間で出し入れするときは `a` に `prog(…)` を入れる
- **`block(ctx, t, { i, x, y, align, rows, anim, lh, tEnd })`** 歌に合わせて1文字ずつ出す文字組みの本体。`rows: [[ ['文字', {f, s, c, …}], … ], …]`。`i` を付けると行 i の歌詞時刻で出る。`{ t: 秒, dt: 間隔 }` を付けると任意の時刻で出る
- **`vtext(ctx, t, { i, cols:[…], x, y, size, f, c, gap, anim })`** 縦書き
- 書体キー：`dela`（極太ゴシック）`zk`（角ゴシック太）`zkm`（同・中）`min`（明朝）`dot`（ドット）`anton` `bebas`（英字）`reg` `boku` `potta` `rock`（飾り）
- 文字アニメ：`'slam'`（大→定位置）`'pop'` `'rise'` `'drop'` `'fade'` `'soft'` `'side'` `'spin'` `'squash'` `'type'`
- `textW(f, size, '文字')` 幅を測る
- 歌詞にない日本語を `label` で出すときは、フォントの読み込み対象に入るよう `custom.js` の先頭で `window.FONT_TEXT = '出す文字ぜんぶ';` と書く

## 8. 背景・図形・粒子

背景
- `fill(ctx, 色)`、`grad(ctx, 上, 下)`、`radial(ctx, x, y, r, 中, 外)`、`paperBg(ctx, 色)`
- `darkBg(ctx, t, o)`、`sketchBg(ctx, t, 色, 見出し)`、`chorusBg(ctx, t, { cx, cy })`、`hudBg(ctx, t, { tag })`
- `halftone(ctx, 色, 向き0〜3, サイズ, 濃さ)` 網点のグラデーション（向き：0 左 / 1 右 / 2 上 / 3 下 から濃く）
- `sunburst(ctx, cx, cy, 本数, 回転, 色0, 色1)` 放射、`speedLines(ctx, cx, cy, 本数, seed, 色, 内径, ばらつき, 太さ)` 集中線
- `stripes(ctx, 色, 間隔, ずれ, 角度, 太さ比)`、`dotGrid(ctx, 色, 間隔, 半径)`、`checker(ctx, { hy, f, camH, tile, cx, scroll, c0, c1, fade })` 遠近のある市松の床
- `glow(ctx, x, y, r, 色, 濃さ)` 光

粒子（どれも t から決まる）
- `embers(ctx, t, { n, seed, color:[…], size, rise, alpha })` 立ちのぼる火の粉
- `burst(ctx, t, { t0, x, y, n, seed, speed, life, color:[…], size })` t0 に弾ける
- `sparkler(ctx, t, { x, y, power, seed, scale })` 線香花火
- `flames(ctx, t, { y, h, colors:[…], seed, speed })` 下から上がる炎

図形・小道具
- `impact(ctx, t, t0, x, y, 色, 半径, 秒)` 衝撃の輪、`ring(ctx, x, y, r, 色, 太さ)`、`star4(ctx, x, y, r, 色)` キラッ
- `slashLine(ctx, t, t0, cx, cy, 角度, 色)` 斬撃の線、`halfShift(ctx, 角度, 距離)` 画面を切ってずらす
- `scribble(ctx, x0, y0, x1, y1, 振幅, 回数, 色, 太さ, 進み)` 手書きの取り消し線、`marker(ctx, x, y, w, h, 色, 進み)` 蛍光ペン、`maru(ctx, x, y, rx, ry, 色, 太さ, 進み)` 手書きのマル
- `tape`、`torn`（ちぎれた紙）、`splat`（インクはね）、`stitch` / `stitchRow`（縫い目）、`arrowLine`、`rrect`
- `speechBox`（吹き出し）、`tagLabel`（札）、`ticker`（流れる帯）、`hazard`（警告の縞）、`hudCorners`、`ruler`
- `pawn(ctx, x, y, 倍率, 色, 角つき)` チェスの駒（x,y は足元。倍率 1 で幅 約116px・高さ 約210px）、`mask(ctx, x, y, 倍率, 色, 目の色, ひび0〜1)` 仮面（x,y は中心。倍率 1 で幅 約350px）
- `spotCone`（スポットライト）、`doodleSmile`、`zipper` / `zipClip`（ファスナーで画面を開く）
- `titleMark(ctx, t, { x, y, w, t0 })` 曲名（ロゴ画像 or 文字）を叩き込む

引数の詳細は `src/core.js` / `src/kit.js` の各関数の1行コメントにある。大きさの引数は部品によって「px」と「倍率」があるので、初めて使う部品は1枚出して確かめる（倍率に px の数字を入れると画面全体が1色で埋まる）。

## 9. 画面全体の効果（FX）

毎フレーム初期値に戻るので、カットの中で値を入れる。複数のカットが重なるときは `Math.max` で。

| 名前 | 効果 | 目安 |
|---|---|---|
| `shake(t, 強さ)` | 画面揺れ | 一撃で 15〜26 |
| `FX.flash` | 白フラッシュ（`FX.flashC` で色） | `Math.max(FX.flash, hit(t, t0, .15) * .8)` |
| `FX.rgb` | 色ずれ | 常時 2、一撃で +10〜18 |
| `FX.zoom`, `FX.rot` | 画面全体の拡大・回転 | `1 + hit(t, t0, .3) * .05` |
| `FX.bloom` | にじむ光 | 0.2〜0.45 |
| `FX.vig` | 周辺減光 | 明るい場面 0.12、暗い場面 0.5〜0.7 |
| `FX.grain` | フィルムの粒 | 0.05〜0.08 |
| `FX.glitch` + `FX.gseed` | 横ずれグリッチ | 0.4〜0.6 を数フレームだけ |
| `FX.scan` | 走査線 | 0.16 |
| `FX.sat` | 彩度 | 0.9 で少し落とす |
| `FX.dark` | 黒へのフェード | `E.inQ(prog(t, a, b))` |
| `FX.lb` | 上下の黒帯(px) | 映画的にしたい所 |

## 10. カットの中で使える値（S）と、雛形ごとの配置

`draw` / `mid` / 自作カットの第3引数 `S` は、そのカットの情報。

| 名前 | 意味 |
|---|---|
| `S.a` / `S.b` | カットの始まり / 終わりの秒。行の歌い出しの 0.03 秒前に切り替わる（`at` / `bar` を書いた行はその時刻） |
| `S.o` | 絵コンテのその行そのもの（`S.o.tone`、自分で足したキーも読める） |
| `S.n` | 何番目のカットか（0〜）。交互に左右を振る・色を変えるときの種 |
| `S.lines` | このカットに入っている歌詞の行番号の配列 |
| `S.flip` | `side: 'l'` のとき true |
| `S.seed` | カットごとに違う乱数の種 |
| `S.pages` | ページの配列。`pages[n].t0` / `.t1` = そのページが出る / 消える秒、`.i` = 行番号、`.rows` = 行分けされた文字 |
| `S.pageAt(t)` | 時刻 t に出ているページ（無ければ null）。「1ページ目のあいだだけ描く」は `if (S.pageAt(t) !== S.pages[0]) return;` |
| `S.text(ctx, t, R, st)` | 歌詞を枠 `R = { x, y, w, h, align, valign }` に組んで描く。`st` は `TS.dark()` などの書体 |
| `S.textH(ctx, R, st)` | その枠に組んだときの歌詞の高さ(px)。歌詞の下に物を置くとき、`R.y + S.textH(…)` が歌詞の下端 |
| `S.spr('bust')` | このカットで使う絵の名前（絵コンテの `spr`、無ければ `SONG.bust` などの既定の絵）。`S.spr('full')` は全身の絵を優先 |

文字は歌われる 0.07 秒前に出る。語と同時に何かを起こすなら `ct(i, '語') - .07`。

**雛形がキャラと歌詞を置く場所**（描き足す物が重ならない場所を選ぶための表。座標は 16:9 が 1920×1080、9:16 が 1080×1920。「顔」は目の中心と顔の幅）

| 雛形 | 16:9 | 9:16 |
|---|---|---|
| `paper` `dark` `shadow` `voices` `hud` `soft` | 顔 (1450, 470) 幅 400。歌詞は左 x100〜1020, y90〜990。`side:'l'` で顔 x470・歌詞は右 x900〜1820 | 顔 (540, 1230) 幅 560。歌詞は上 x70〜1010, y300〜900 |
| `burst` | 顔 (1490, 430) 幅 290（全身寄り）。歌詞 x90〜1070, y70〜1010。`side:'l'` で顔 x440・歌詞 x860〜1840 | 顔 (560, 1270) 幅 390。歌詞 x60〜1020, y290〜930 |
| `colors` | 顔 (1400, 420) 幅 300。歌詞 x80〜980。`side:'l'` で顔 x520・歌詞 x940〜1840 | 顔 (540, 1190) 幅 420。歌詞 x60〜1020, y290〜890 |
| `stage` | 全身。足元 (1300, 1010)、高さ 930、頭上の円 y470。歌詞 x90〜910。`side:'l'` で足元 x620・歌詞 x1020〜1840 | 足元 (540, 1800)、円 y1060。歌詞は上中央 x70〜1010, y290〜790 |
| `eyes` | 目の帯：中心 y820・高さ 330。歌詞はその上 y70〜630。`top: true` で帯 y250・歌詞は下 y470〜1010 | 帯：中心 y1180・高さ 470。歌詞は上 y300〜900（下揃え） |
| `slam` | キャラなし。歌詞は中央 x130〜1790, y90〜990 | 歌詞は中央 x70〜1010, y330〜1410 |
| `night` | 顔 (570, 520) 幅 420、花火 (930, 780)。歌詞は右端の縦書き（x1670 から左へ）。`side:'l'` で顔 x1350・花火 (990, 780)・縦書きは左 | 顔 (540, 1270) 幅 560、花火 (800, 1510)。縦書きは右上（x930 から左へ、y310〜） |
| `spark` | キャラなし。花火 (960, 700)。歌詞 x260〜1660, y230〜560 | 花火 (540, 1120)。歌詞 x90〜990, y520〜880 |

- 9:16 では、歌詞が長いとキャラは歌詞の下端より下へ自動で下がる（縮む）。表の顔の位置は「歌詞が短いとき」の値。
- 9:16 の上 150px と下 360px は投稿先のボタンや説明文に隠れる。歌詞は自動でその内側に入るが、描き足す物は自分で y150〜1560 に収める。
- `night` は横顔の絵を使うことが多い。顔が花火の側を向くように `side` と `flipSpr: true`（絵を左右反転）を合わせる。背を向けていると意味が変わる。
- 数字を当てにしすぎない。描き足したら `node tools/shot.mjs out/x.jpg <秒> [--vert]` で1枚出して、重なりを目で確かめる。

## 11. 自作カットの書き方

`src/custom.js` に書き、絵コンテから `shot: '名前'` で使う。

```js
SHOT.mirror = (ctx, t, S) => {
  const k = E.outE(prog(t, S.a, S.a + .3)), name = S.spr('bust');
  ctx.save(); cam(ctx, 1 + kick(t) * .012);
  fill(ctx, C.deep); halftone(ctx, C.key, 3, hv(700, 900), .5);
  if (S.o.mid) S.o.mid(ctx, t, S);                       // 絵コンテの mid を受ける場所
  chr(ctx, name, { fx: hv(1300, 760) + (1 - k) * 300, fy: hv(480, 1200), fw: hv(380, 400), flip: true, sil: C.keyD });  // 奥：影の自分
  chr(ctx, name, { fx: hv(620, 330) - (1 - k) * 300, fy: hv(480, 1300), fw: hv(380, 440), ol: [10, C.white] });           // 手前：本人
  S.text(ctx, t, hv({ x: 460, y: 740, w: 1000, h: 300, align: 'c' }, { x: 70, y: 300, w: 940, h: 560, align: 'c' }), TS.dark());
  ctx.restore();
  FX.flash = Math.max(FX.flash, hit(t, S.a, .15) * .6); FX.vig = .5;
};
```

- カットは「背景 → `mid` → キャラ → 歌詞 → FX」の順に描く。歌詞は最後（キャラの上）。
- `S.text` を呼ばないカットは歌詞が出ない（`title` のように意図的な場合だけ）。
- 縦では、歌詞の下端より上にキャラの頭が出ないよう `...under(ctx, S, R, st)` を `chr` のオプションに混ぜる（雛形の `dark` を参照）。
- 時刻を直接指定して全カットの上に重ねるなら `anyscene(a, b, (ctx, t) => { … }, z)`（16:9 だけは `scene`、9:16 だけは `vscene`。z が大きいほど手前）。

## 12. 例

**語が歌われた瞬間に衝撃を足す**（絵コンテの行に書く）

```js
{ i: 12, shot: 'burst', fire: true, text: '今日も[勝手に]|[[命]]を|燃やしましょう',
  draw: (ctx, t, S) => { const t0 = ct(12, '命') - .07, h = hit(t, t0, .3);
    if (h > .01) { shake(t, h * 20); FX.flash = Math.max(FX.flash, h * .5); burst(ctx, t, { t0, x: hv(520, 540), y: hv(520, 620), n: 70, seed: 5, speed: 2200, life: .9, color: [C.accL, '#fff'], size: 6 }); } } },
```

**打ち消したい語に取り消し線**

```js
draw: (ctx, t, S) => { if (S.pageAt(t) !== S.pages[0]) return;      // 1ページ目（その語が出ている間）だけ
  const k = prog(t, ct(9, '事') + .1, ct(9, '事') + .45);
  if (k > 0) scribble(ctx, hv(140, 90), hv(300, 420), hv(900, 760), hv(290, 410), 16, 14, C.key, 10, k, 7); }
```

線の座標は、先に `node tools/shot.mjs out/x.jpg <秒>` で1枚出して語の位置を見てから決める（文字の位置は行ごとに変わる）。

**背景とキャラの間に小物を並べる**

```js
mid: (ctx, t, S) => { for (let n = 0; n < 5; n++) { const k = E.outB(prog(t, S.a + n * .12, S.a + n * .12 + .3)); if (k > 0) pawn(ctx, hv(200 + n * 180, 140 + n * 200), hv(1000, 1720) + (1 - k) * 200, hv(1.1, 1), n === 2 ? C.acc : C.keyL, n === 2); } }
```
