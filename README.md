# Hadaya studio walkthrough

A first-person 3D walk around the Hadaya studio, built from a one-minute phone video and a few photos.

## Run it

Serve the `web` folder and open it in a browser:

    python3 -m http.server -d web 8000

then visit http://localhost:8000. Opening `index.html` directly from disk does not work, because browsers block modules on `file://`.

## What is where

- `web/index.html`, `web/app.js`: the page, walking, looking, route finding and the guided tour
- `web/scene.js`: the room, furniture and jewellery cases. Units are metres, estimated from the video
- `web/products.js`: the pieces in each showcase, with prices, text and links to the store. `web/shop.js` shows them, `web/shop` holds the store photos
- `web/tex`: pictures taken from the video and photos (cases, street front, signs, the pictures by the Zoola)
- `web/walk`, `web/walk.js`, `web/levels.js`: the street walk round to the Cardo and back: surfaces with their pictures in eleven stretches, loaded as one gets near, and the ways on the street and on the Cardo with the two stairs between them
- `web/light.json`: precomputed lighting, one colour per vertex, loaded by `web/light.js`
- `web/lib`: three.js (MIT licence, included)
- `dev`: lighting and test tools, which need Node with Playwright, ffmpeg, and Python with numpy. `dev/bvh.module.js` is three-mesh-bvh by Garrett Johnson (MIT)
- `dev/textures`: the scripts that cut the textures out of the video and photos, kept for reference. The originals are not in this repository
- `web/near.js`: the sharp versions of the pictures in the rooms (`web/tex/hd`, made from the full-size photos by `cases2.py`, `art-sharp.py`, `video-sharp.py`, `floor.py` and `ship.py` in `dev/textures`). One is loaded when a visitor comes near and let go when they leave
- `dev/cardo`: the scripts that made `web/walk` from the street videos: `model.py` the measured surfaces, `fuse.py` sharper frames (each one made from its neighbours in the video), `paint.py` the surfaces' pictures from them, `grain.py` the fine grain of the stone up close, `hall.py` the exhibition corner pieced together from single frames, `pillar.py` the columns of the covered street, each cut from the frame in front of it, `detail.py` fine relief for stone filmed only from afar, `mend.json` what covers the spots a motorbike or a stand hid, `pack.py` and `nav.py` the files for the page. The videos are not in this repository

## Changing the room

The lighting file matches the scene vertex by vertex. After adding, moving or removing anything in `web/scene.js`, rebuild it:

    node dev/bake.js 32 2 && python3 dev/encode.py

Labels and notes are plain text in `web/scene.js` and `web/app.js`, and can be edited without rebuilding.

## On its own website

    sh dev/site.sh https://tour.example.com small-main.mp4

The finished package, with hosting and embedding instructions, is in `site/`. The command makes `dist/tour`, a folder for any web host, and `dist/embed.html`, the piece to paste into a page of the store. `dev/site.js` tests the two together.

## Tests

    node dev/test.js logic   # every route between stops, every case reachable
    node dev/door.js         # the front door opens only when clicked, and the Zoola window hotspot
    node dev/shop.js         # every piece opens from the list and from the case
    node dev/walk.js         # random walking never crosses a wall, and the full tour
    node dev/round.js        # the walk round the Cardo: every stop, both stairs, no wall crossed
    node dev/walkview.js out.jpg "x,d,level,targetx,height,targetd"   # picture from any spot of that walk (level 1: the Cardo)
    node dev/look.js out.jpg "x,d,targetx,height,targetd"   # picture from any spot
