#!/usr/bin/env bash
# 完成MP4の検収: ストリーム情報・音量を表示し、指定時刻（省略時は最初・最後のコマ＋等間隔 10 枚）のフレームをコンタクトシートにする
# usage: tools/qc.sh out/Title_MV.mp4 out/qc.jpg [12.0 45.3 100.5 ...]
set -euo pipefail
f="$1"; out="$2"; shift 2
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,bit_rate,pix_fmt,sample_rate,channels:stream=start_time -show_entries format=duration,size,bit_rate -of default=nw=1 "$f"
ffmpeg -hide_banner -nostats -i "$f" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|Peak):" | tr -s ' ' | sed 's/^/loudness:/' || true
w=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$f"); h=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$f")
dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
if [ "$#" -eq 0 ]; then set -- $(python3 -c "d=$dur; print(' '.join(f'{x:.2f}' for x in [0.1] + [d*(i+.5)/10 for i in range(10)] + [d-0.2]))"); fi   # 最初と最後のコマ＋等間隔 10 枚
if [ "$h" -gt "$w" ]; then sc="432:768"; cols=6; else sc="960:540"; cols=3; fi
d=$(mktemp -d); i=0
for t in "$@"; do i=$((i+1)); ffmpeg -loglevel error -ss "$t" -i "$f" -frames:v 1 -vf "scale=$sc,drawtext=text='$t':x=8:y=8:fontsize=24:fontcolor=lime:box=1:boxcolor=black" -q:v 3 "$d/$(printf %03d $i).jpg"; done
[ "$i" -lt "$cols" ] && cols=$i
ffmpeg -loglevel error -y -pattern_type glob -i "$d/*.jpg" -vf "tile=${cols}x$(( (i + cols - 1) / cols ))" -frames:v 1 -q:v 3 "$out"
rm -rf "$d"; echo "wrote $out"
