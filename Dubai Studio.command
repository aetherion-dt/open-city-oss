#!/bin/zsh
set -e
cd "${0:A:h}"
if [[ -x .venv/bin/python ]]; then
  py=.venv/bin/python
else
  py=python3
fi
if ! "$py" -c 'import cv2,scipy,pillow_heif' 2>/dev/null; then
  echo 'README.md의 로컬 스튜디오 환경 설정을 먼저 진행해 주세요.'
  exit 1
fi
if ! curl -fsS http://127.0.0.1:8358/studio 2>/dev/null | grep -q '"local": true'; then
  "$py" tools/studio.py &
  pid=$!
  trap 'kill "$pid" 2>/dev/null || true' EXIT
  for i in {1..120}; do
    if curl -fsS http://127.0.0.1:8358/studio 2>/dev/null | grep -q '"local": true'; then break; fi
    sleep .25
  done
fi
open http://127.0.0.1:8358/
if [[ -n "$pid" ]]; then wait "$pid"; fi
