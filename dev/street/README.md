How the street outside was measured and painted (web/street.js, web/street/).

1. Put frames of the videos and the photos in `img/` (one letter per video, then the frame number). They stay out of the repository.
2. `sift.py`, `match.py`: find where each frame was taken (pycolmap). `align.py`, `ground.py`: put that on the tour's plan, in metres.
3. `geom.py`: the surfaces, measured. `overlay.py` draws them over the frames to check them.
4. `bake.py`: paints every surface from the frames that see it. `finish.py`: fills what no frame saw, and writes `web/street/`.

To go further along the street, add the new frames under a new letter, match them with the old ones, and add surfaces to `geom.py`.
