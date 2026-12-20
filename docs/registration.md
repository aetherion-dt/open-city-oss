# Camera registration and rendering

The model uses local coordinates in metres with east along X and south along Z. Bearings are clockwise from north. The photograph sets the viewpoint and supplies colour during the transition. The geometry comes from the selected map.

See [Reading the alignment check](alignment.md) for image-space measurements and limitations.

## Inputs

The browser accepts JPEGs up to 16 MB and 50 megapixels with a short edge of at least 200 pixels and a maximum aspect ratio of 4 to 1. It decodes a local blob, revokes the URL and draws a working copy up to 2,304 pixels on the long side. Neither the photograph nor the pose is added to the scene URL or browser storage. Opening the online map separately requests public map tiles.

### Marina Bay

The detector in `src/registration.js` searches a 480-pixel-wide copy for three piers and a continuous horizontal deck. It compares colour across the sky gaps, checks six facade edges at several elevations, and rejects inconsistent widths and edge drift. The camera search samples the western waterfront at two-metre intervals with a six-metre offset toward the water. It fits projected tower centres and deck gaps, using a prior on bearing and a 4 m eye height. This resolves an otherwise ambiguous trade-off between zoom and distance. The estimated coordinates depend on those assumptions.

The bundled [photograph by ToNameOrNotToName](https://commons.wikimedia.org/wiki/File:Marina-bay-sands-wikipedia.jpg) and a separate [frontal view by C1815](https://commons.wikimedia.org/wiki/File:Singapore_Marina_Bay_Sands_Front_View.JPG) are both [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Both produced a camera fit in Chromium. The two-view demo includes a resized copy of the frontal view. A close view and a night view did not pass the silhouette checks. These examples test scene recognition and framing. They do not establish coordinate accuracy or a recognition rate.

### Other districts

The EXIF path uses the image direction relative to true north and GPS coordinates within the selected square. Magnetic bearings are rejected. The lens estimate uses the frame diagonal. A level camera and a height of 2 m are approximations, especially for high windows.

For two marked roof centres, the solver intersects the viewing rays with horizontal roof planes over a range of pitch angles. It refines crossings where the inferred baseline equals the mapped distance between centres. Rotating the baseline into map coordinates determines bearing and position. The method assumes zero roll, known focal length and eye height, and two distinct roofs at least 25 m apart and 3 m above the eye. Incorrect correspondences or building heights can still yield a plausible fit. In the Dubai preset the two roof targets are fixed. Dubai also has a separate local reference-image matcher.

### Skyline candidates

The dedicated Marina Bay route and a complete GPS and direction pair take priority. [Candidate review](https://city.atrn.ai/#lab/7/12/sin/skyline) deliberately bypasses that specialist route to demonstrate the general search on the same photograph.

`src/skyline.js` samples 96 columns on a 384-pixel-wide copy of the image. It tracks the sky from above and rejects flat, sparse or very noisy boundaries. The search assumes a level horizon and the entered height and lens. Defaults are 2 m and 28 mm for uploads, with a 4 m height for the Singapore example. It keeps up to 260 roofs selected by height above the eye and footprint area. When a usable GPS location exists without a direction, the search starts there. Otherwise, it samples a 13 by 13 grid inside the square. The first pass evaluates the roof angles every two degrees of heading.

A second pass projects roof edges in perspective and refines position, heading and pitch. The score counts columns within 4.6% of image height. The candidate needs at least two contributing roofs with four hits each, 66% agreement among usable samples and a capped mean vertical error below 5.2% of image height. Review the orange photograph boundary against the mint projection. Multiple locations can match, and matching columns are correlated. No geolocation accuracy has been established for this search. The synthetic test checks a known camera under ideal conditions.

## Playback and tests

`src/drape.js` captures the depth of the original view at full photo aspect ratio. During transition, the renderer rejects occluded, back-facing and grazing surfaces for the detailed façade texture. The viewing camera holds its pose through 4.15 seconds, while the wall projection stays fixed and fades by 7.65 seconds. Errors in the map or viewpoint can still cause colour spill and double edges.

`src/route.js` compares 20 starting headings for a map-only flight. A photo flight starts at the estimated eye. If this lies inside a mapped solid, the planner raises the start above that roof and displays a warning. For either mode, the planner compares arcs and samples 100 intervals against footprint bounds, adjusting height and scoring obstructions. The route is a visualization. Missing geometry, inferred heights, trees, roof equipment and distant scenery can still intersect the view.

## Browser video export

On HTTPS or localhost, the page checks WebCodecs support for H.264 with AAC or VP8 with Opus. Audio is optional. A device with no encoder for the selected resolution can try 720p. Each frame is drawn directly from WebGL at its presentation timestamp and credited on a second canvas. [Mediabunny 1.66.8](https://www.npmjs.com/package/mediabunny/v/1.66.8) multiplexes the tracks in memory. Its unmodified source is available in the linked package under MPL-2.0. The original score in `src/record.js` uses synthesized tones. A short AAC encoder tail can extend the audio by a few milliseconds past the 432 video frames. Closing the save dialog releases the download URL. User photo pixels may be visible in the output. Coordinates and EXIF are not deliberately embedded.

With the [local studio](../README.md#local-studio) running, use the Python environment with Pillow, Playwright and Chromium. The browser test includes a synthetic EXIF fixture and a two-point projection with a known camera. Set the optional MARINA_CHECK environment variable to the path of the independent photograph to test that file as well.

```sh
npm run build
npm test
python tools/test_photo.py
python tools/test_flight.py
```

The export test uses FFprobe and a browser with video encoding support. To render the standalone demo with the separate offline score, install FFmpeg, then run the commands below. Each output has 432 frames at 24 fps and a stereo synthesizer score. The renderer selects high quality, downsamples to 1080p and adds credits at output resolution. The two formats use separate frame directories under the ignored .cache folder. Videos are written to `output/Marina-Bay-V20-wide.mp4` and `output/Marina-Bay-V20-tall.mp4`.

```sh
python tools/score.py
python tools/marina.py wide
python tools/marina.py tall
```
