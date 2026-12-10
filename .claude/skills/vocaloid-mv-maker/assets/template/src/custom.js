'use strict';
/* ============================================================
   この曲だけの手書き演出（任意）。エンジンの関数は references/engine-api.md を参照。

   1) 絵コンテの1カットに描き足す …… storyboard.js の行に draw / mid を書く（こちらが手軽）
        { i: 8, shot: 'dark', text: '…', draw: (ctx, t, S) => { … } }     // カットの上に描く
        { i: 8, shot: 'dark', mid:  (ctx, t, S) => { … } }                // 背景とキャラの間に描く

   2) 新しいカット雛形を作る …… SHOT.名前 = (ctx, t, S) => { … } を定義して storyboard.js から shot:'名前' で使う
        SHOT.mycut = (ctx, t, S) => {
          fill(ctx, C.key);
          chr(ctx, S.spr('bust'), { fx: hv(1400, 540), fy: hv(480, 1250), fw: hv(420, 560), ol: [10, C.white] });
          S.text(ctx, t, hv({ x: 100, y: 90, w: 900, h: 900 }, { x: 70, y: 300, w: 940, h: 600 }), TS.onKey());
        };

   3) 時刻を直接指定して重ねる …… scene(a, b, fn, z)（16:9 のみ） / vscene（9:16 のみ） / anyscene（両方）
        anyscene(ct(8, 'エ') - .07, ct(8, 'エ') + .4, (ctx, t) => { FX.flash = Math.max(FX.flash, .3); }, 5);
   ============================================================ */
