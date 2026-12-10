#!/usr/bin/env bash
set -eu
src="$(dirname "$0")/files"
if [ ! -f "$src/song.mp3" ] || [ ! -f "$src/lyrics.txt" ] || [ ! -d "$src/art" ]; then
  echo "このテストには素材が必要です: $src/ に song.mp3・lyrics.txt・art/（キャラ絵）を置いてください。権利のある素材なのでリポジトリには入れません（.gitignore 済み）。" >&2
  exit 1
fi
cp -R "$src/." .
