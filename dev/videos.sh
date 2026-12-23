#!/bin/sh
# Web versions of the studio's videos: sh dev/videos.sh <folder of originals: main.mp4, gam.mp4, 01.mp4 ... 50.mp4>
# They go to web/videos, which is not kept in git (about 210 MB).
mkdir -p "$(dirname "$0")/../web/videos"; cd "$(dirname "$0")/../web/videos" || exit 1
for f in "$1"/*.mp4; do o=$(basename "$f"); [ -s "$o" ] && continue
  case $o in main.mp4|gam.mp4) V="-vf scale=1280:720 -crf 24 -maxrate 750k -bufsize 3000k";; *) V="-vf scale=960:540 -crf 25 -maxrate 1100k -bufsize 2200k";; esac
  ffmpeg -loglevel error -nostdin -y -i "$f" -map 0:v:0 -map 0:a:0 $V -pix_fmt yuv420p -c:v libx264 -preset slow -profile:v high -map_metadata -1 -movflags +faststart -c:a aac -b:a 96k -ac 2 -ar 44100 "$o"
done
