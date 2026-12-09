#!/usr/bin/env bash
# 完成MP4の検収: ストリーム情報 / 指定時刻のフレームを書き出してコンタクトシート化
# usage: tools/qc.sh out/Sparkliar_MV.mp4 out/qc.jpg 12.0 45.3 100.5 ...
set -euo pipefail
f="$1"; out="$2"; shift 2
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,bit_rate,pix_fmt,sample_rate,channels -show_entries format=duration,size,bit_rate -of default=nw=1 "$f"
d=$(mktemp -d); i=0
for t in "$@"; do i=$((i+1)); ffmpeg -loglevel error -ss "$t" -i "$f" -frames:v 1 -vf "scale=960:540,drawtext=text='$t':x=8:y=8:fontsize=26:fontcolor=lime:box=1:boxcolor=black" -q:v 3 "$d/$(printf %03d $i).jpg"; done
cols=3; [ "$i" -le 4 ] && cols=2
ffmpeg -loglevel error -y -pattern_type glob -i "$d/*.jpg" -vf "tile=${cols}x$(( (i + cols - 1) / cols ))" -frames:v 1 -q:v 3 "$out"
rm -rf "$d"; echo "wrote $out"
