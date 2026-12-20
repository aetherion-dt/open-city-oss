# Multi-view façade projection

[Try the Dubai pair](https://city.atrn.ai/?lang=en#views) · [Single-image refinement](alignment.md) · [Data credits](notices/README.md)

Use the two thumbnails to jump to each camera. Drag the upper slider to move between views or press Play. The lower slider controls the amount of photo texture. **Source colors** shows which photo contributes to each visible surface. Select a building to see the selected photo or the model material.

## What the example tests

Two images from the same hotel and photographer look across Dubai Fountain at different angles. Both cameras are estimated separately without GPS using [the Dubai references](notices/README.md#scene-data-and-imagery). The first image is also a calibration reference. The pair tests internal consistency in a familiar scene. Nearby features can be correlated. Independent geolocation accuracy and real façade dimensions have not been measured.

| Pair measurement | Bundled result |
| --- | ---: |
| Mutual descriptor matches | 1,322 |
| Smaller convex hull as a fraction of its image | 43.77% |
| Median of the two-way error | 1.59 px |
| 90th percentile | 3.03 px |
| Within 12 px | 1,301 |

The app matches RootSIFT descriptors directly between photos in both directions. A match must be mutual and pass distance and ratio tests. Each pixel is back-projected through its own camera to the approximate map surface and then into the other image. The larger of the two errors is retained for each correspondence after scaling to a 1,500 px long edge. This score uses a different set of points and a different metric from the single-camera holdout check.

A pair needs 32 mutual matches, a convex hull covering at least 3% of each image, median error at most 8 px and at least 70% of matches within 12 px. All photos must be connected through accepted pairs. With three or four views, some pairs may fail even if an indirect connection exists. The panel shows the count of accepted pairs and the worst accepted median. The JSON file records individual outcomes. The interpolated camera move follows photo order and includes an illustrative lift.

## Choosing the source

Each camera renders the building mesh into an ID and depth buffer. Visible wall pixels receive more weight when the surface faces the camera and lies away from the image edge. The strongest source with at least 48 weighted pixels wins per map shape. Ties retain the earlier photo. The fragment shader checks depth and facing again before sampling, with radial compensation where available. Roofs, back faces and hidden faces keep the model material.

Counts describe building shapes, including mapped parts. Different graphics devices can yield slightly different counts. Source choice depends on map visibility. Scaffolding, trees, old construction, reflections and missing buildings can still appear on the wrong surface. This process textures existing geometry. It does not reconstruct hidden sides or solve a new city mesh from photos.

## Local images

Run the [local studio](../README.md#local-studio) and visit [Multi-view](http://127.0.0.1:8358/?lang=en#views). Choose two to four overlapping Dubai photographs within the reference coverage. Each file must be at most 24 MB and 56 megapixels. The batch limit is 48 MB. The loopback process works in memory, discards metadata from its JPEG responses and refuses GPS-only estimates, repeated viewpoints and disconnected sets. The public site has no upload endpoint for this feature.

The report contains pair statistics, OSM feature identifiers, selected source letters and weighted pixel counts. It excludes the photos, filenames, camera poses and EXIF. Even without GPS the map identifiers can reveal the area, so review the report before sharing it.

## Reproduction

Run these commands from the repository root with the local dependencies installed. Start the studio before running the last two checks. The browser check also needs Playwright and Chromium.

```sh
.venv/bin/python tools/multiview_sample.py
npm run build
npm test
.venv/bin/python tools/test_views_api.py
.venv/bin/python tools/test_multiview.py
```
