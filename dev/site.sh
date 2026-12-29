#!/bin/sh
# The tour as a website of its own, for any web host: sh dev/site.sh [address it will have, such as https://tour.example.com] [small main.mp4]
# It goes to dist/tour, and dist/embed.html holds the piece to paste into a page of the store.
# Cloudflare Pages takes no file over 25 MiB, so the memorial video needs its smaller version (dev/videos.sh settings with -crf 25 -maxrate 540k).
cd "$(dirname "$0")/.." || exit 1
[ -d web/videos ] || { echo "web/videos is missing: run dev/videos.sh first"; exit 1; }
rm -rf dist/tour; mkdir -p dist/tour; cp -R web/. dist/tour/; [ -n "$2" ] && cp "$2" dist/tour/videos/main.mp4
ADDR="${1%/}" python3 - <<'P'
import os, re
addr = os.environ['ADDR'] or 'https://YOUR-TOUR-ADDRESS'; p = 'dist/tour/index.html'; s = open(p).read()
text = 'Walk through the Hadaya jewellery studio in 3D: look into the cases, watch the Smart Sayings and read Hadaya\'s Book.'
head = f'<title>Hadaya studio walkthrough</title>\n<meta name="description" content="{text}">\n<meta property="og:title" content="Hadaya studio walkthrough">\n<meta property="og:description" content="{text}">'
if os.environ['ADDR']: head += f'\n<meta property="og:image" content="{addr}/thumb.jpg">'
s, n = re.subn(r'<title>.*?</title><link rel="artifact-thumbnail"[^>]*>\n<meta name="claude:search"[^>]*>', lambda m: head, s, flags=re.S); assert n == 1
open(p, 'w').write(s)
open('dist/tour/_headers', 'w').write('/videos/*\n  Cache-Control: public, max-age=604800\n/tex/*\n  Cache-Control: public, max-age=604800\n/book/art/*\n  Cache-Control: public, max-age=604800\n/walk/*.jpg\n  Cache-Control: public, max-age=86400\n/*\n  X-Robots-Tag: noindex, nofollow\n')
open('dist/embed.html', 'w').write(open('dev/embed.html').read().replace('TOUR_ADDRESS', addr))
big = [(f, os.path.getsize(os.path.join(r, f))) for r, _, fs in os.walk('dist/tour') for f in fs if os.path.getsize(os.path.join(r, f)) > 25 * 2**20]
print('files:', sum(len(fs) for _, _, fs in os.walk('dist/tour')), 'over 25 MiB:', big)
P
