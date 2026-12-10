#!/usr/bin/env python3
"""新しい MV プロジェクトを作る（テンプレートを複製し、曲・歌詞・絵を所定の場所に置く）。

  python3 new_project.py <dir> --song 曲.mp3 --lyrics 歌詞.txt --art 絵のフォルダ or ファイル… --title "曲名"
                         [--artist "名義"] [--sub "キャッチコピー"] [--credits "Music: …" "Illust: …"] [--no-install]

できるもの
  <dir>/assets/audio/song_44k.wav   曲（44.1kHz ステレオに変換）
  <dir>/lyrics.txt                  歌詞（## セクション名 を入れて整える → prep_song.py）
  <dir>/assets/src/                 絵の原本（→ art_prepare.py）
  <dir>/song.json                   曲名・名義など（→ tools/draft.mjs が SONG に入れる）
  <dir>/src, tools, render.mjs      MV キット一式
"""
import sys, os, re, json, shutil, argparse, subprocess

ap = argparse.ArgumentParser()
ap.add_argument('dir'); ap.add_argument('--song', required=True); ap.add_argument('--lyrics', required=True); ap.add_argument('--art', nargs='+', required=True)
ap.add_argument('--title', required=True); ap.add_argument('--artist', default=''); ap.add_argument('--sub', default=''); ap.add_argument('--credits', nargs='*', default=[])
ap.add_argument('--no-install', action='store_true')
A = ap.parse_args()
P = os.path.abspath(A.dir); TPL = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'template'))
if os.path.exists(os.path.join(P, 'src')): sys.exit(f'{P} には既にプロジェクトがあります（別の名前にするか、消してから実行）')
for f in [A.song, A.lyrics] + A.art:
    if not os.path.exists(f): sys.exit(f'ありません: {f}')

shutil.copytree(TPL, P, dirs_exist_ok=True)
os.replace(os.path.join(P, 'gitignore.txt'), os.path.join(P, '.gitignore'))
for d in ('assets/audio', 'assets/src', 'assets/art', 'work', 'out', 'src/data'): os.makedirs(os.path.join(P, d), exist_ok=True)

# 曲 → 44.1kHz ステレオ WAV
wav = os.path.join(P, 'assets/audio/song_44k.wav')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', A.song, '-vn', '-ac', '2', '-ar', '44100', '-c:a', 'pcm_s16le', wav], check=True)
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav], capture_output=True, text=True).stdout.strip())

# 歌詞: ## が無ければ、空行で区切られた連を ## part1, part2 … にしておく（あとで verse / chorus などに直す）
raw = open(A.lyrics, encoding='utf-8').read().replace('﻿', '').replace('\r\n', '\n').replace('\r', '\n')
head = ('# 1行 = 画面に出す1単位。"## 名前" でセクションを区切る: intro / verse1 / pre1 / chorus1 / verse2 / bridge / final / outro など\n'
        '# （名前の頭で演出が決まる: verse・A=Aメロ, pre・B=Bメロ, chorus・サビ・final・last=サビ, bridge・C・落ち=Cメロ, outro=終わり）\n'
        '# 英単語・数字・当て字は {表示|読み} と書く（例 {Ah|ああ} {Sparkliar|スパークライア} {運命|さだめ}）。歌っていない行は消す。\n')
if re.search(r'^## ', raw, re.M): body = raw.strip() + '\n'
else:
    st = [s.strip() for s in re.split(r'\n\s*\n', raw) if s.strip()]
    body = '\n'.join(f'## part{k + 1}\n{s}' for k, s in enumerate(st)) + '\n'
open(os.path.join(P, 'lyrics.txt'), 'w', encoding='utf-8').write(head + body)
nl = sum(1 for l in body.split('\n') if l.strip() and not l.startswith('#'))

# 絵
n = 0
for a in A.art:
    files = [os.path.join(dp, f) for dp, _, fs in os.walk(a) for f in sorted(fs)] if os.path.isdir(a) else [a]
    for f in files:
        if os.path.splitext(f)[1].lower() not in ('.png', '.webp', '.jpg', '.jpeg'): continue
        dst = os.path.join(P, 'assets/src', os.path.basename(f)); k = 1
        while os.path.exists(dst): k += 1; dst = os.path.join(P, 'assets/src', f'{os.path.splitext(os.path.basename(f))[0]}_{k}{os.path.splitext(f)[1]}')
        shutil.copy2(f, dst); n += 1
if not n: sys.exit('絵（png / webp / jpg）が1枚もありません')

json.dump({'title': A.title, 'artist': A.artist, 'sub': A.sub, 'credit': 'MUSIC VIDEO', 'credits': A.credits},
          open(os.path.join(P, 'song.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

if not A.no_install:
    r = subprocess.run(['npm', 'install', '--no-audit', '--no-fund', '--loglevel=error'], cwd=P)
    if r.returncode: sys.exit('npm install に失敗しました（フォントが入りません）。ネットワークを確認して、プロジェクトの中で npm install を実行してください')
    if subprocess.run(['node', '-e', "require('playwright')"], cwd=P, capture_output=True).returncode:
        print('playwright を入れます …')
        subprocess.run(['npm', 'install', '-D', '--no-audit', '--no-fund', '--loglevel=error', 'playwright'], cwd=P, check=True)
        subprocess.run(['npx', 'playwright', 'install', 'chromium'], cwd=P, check=True)

print(f'''作成: {P}
  曲 {dur:.1f}s / 歌詞 {nl} 行 / 絵 {n} 枚
次の手順
  1. lyrics.txt を整える（セクション名、{{表示|読み}}）
  2. python3 {os.path.dirname(os.path.abspath(__file__))}/prep_song.py {P}
  3. python3 {os.path.dirname(os.path.abspath(__file__))}/art_prepare.py {P}   → work/art_sheet.jpg を見て art.json を直し、もう一度
  4. cd {P} && node tools/draft.mjs   → src/storyboard.js を仕上げる''')
