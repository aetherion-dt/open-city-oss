# Reading the alignment check

[Dubai hotel](https://city.atrn.ai/?lang=en#alignment) · [Marina Bay](https://city.atrn.ai/?lang=en#lab/7/12/sin/verify) · [Data credits](notices/README.md)

Move the blend slider to compare the uncropped photograph with a render of the map mesh. The renderer leaves out projected photographs and distant scenery so the original image cannot conceal a missing roof or a misplaced wall. Choose **Manual** to pick the same visible corner in the photograph and then on the mesh. Repeat across the frame. Undo removes a pending pick or the last completed pair. Closing the panel clears manual measurements.

## What each comparison measures

| JSON method | Observation | Comparison | Interpretation |
| --- | --- | --- | --- |
| `heldOut` | Keypoint on the second Dubai photograph | Reprojection of its matched reference feature with approximate map depth | Agreement outside the cells used to estimate the camera |
| `fit` | Five fountain controls | Reprojection of those same controls | Residuals on the original camera fit |
| `skyline` | Detected lower edge of sky | Predicted rooftop at the same image column | Vertical mismatch on a photo that may have informed the pose |
| `manual` | First click | Second click | Difference for a user-selected pair |

The Dubai checks depend on a calibrated reference, approximate depth and the estimated camera. A small residual can coexist with an incorrect building height. Nearby image features are correlated. No surveyed ground truth is available.

## Dubai example

The test photograph and hotel reference were taken by the same photographer on the same day from different angles. The test uses no GPS. The working image is 1,500 × 1,000 pixels.

1. Divide the input into 10 columns and 8 rows. Reserve the 16 cells where `(column + 2 × row) mod 5 = 0`, starting at zero. Split query features before geometric filtering and camera fitting.
2. Match descriptors against each reference. Keep the closest accepted match per reference keypoint in each set. Training takes precedence when a reference index appears in both. Select the camera using training matches only.
3. Project the reserved matches with that camera. All projectable matches appear by default. A separate homography fitted solely among the reserved matches identifies a consensus subset with MAGSAC and a threshold of 0.006 times the longer image dimension. This filter does not use camera residuals. It can also reject genuine matches when depths vary.
4. If the split prevents a fit, the studio retries with all features and omits the holdout check. Fewer than 16 reserved matches also suppress the check. The consensus option needs at least 12 inliers. Manual measurements remain available for a usable pose.

## Automatic camera refinement

After reference selection the studio fits one additional candidate using the original training inliers. This solve adjusts position, yaw, pitch, roll, focal length and a single radial coefficient using a robust soft L1 loss. The starting pose, inliers and reference are fixed before comparing candidates. Translation is bounded to ±8 m per axis, rotation to ±3° per angle and focal change to ±8%, within the original camera bounds. The radial coefficient is bounded so the fractional change in radius at the image corner is at most 8%. A failed or boundary solution leaves the original camera in place.

For ideal image offsets `d` from the center and focal length `f` in pixels, the predicted offset in the source photograph is `d × (1 + k1 × |d|² / f²)`. The comparison always uses the original photo coordinates. The diagnostic view resamples the mesh with the inverse of this mapping. Flight and façade projection sample the photograph with the forward mapping. Positive distortion may require a small centered crop during the flight to avoid sampling outside the image.

### Acceptance criteria

- Require 48 training inliers and 32 reserved pairs. At least half the reserved pairs and at least 24 must pass the separate consensus test. At least three cells must each contain four or more consensus points.
- Evaluate the same observed pixels and world points for both cameras. Reject invalid projections. Require the median to fall by at least 5% and at least 0.1 px, with no increase in P90 or RMSE. Apply these rules to both the full set and the consensus subset.
- The two buttons preview both cameras. Only the accepted camera is used in flight and manual measurements. The display filter and tolerance have no effect on the decision. GPS estimates, fountain controls and skyline comparisons are outside this refinement procedure.

The reserved points decide whether to accept the candidate. Evaluating a new site or camera independently would require additional photographs and external ground truth. A single coefficient can absorb errors in the reference model as well as lens distortion.

| Sample | Count | Median | P90 | RMSE | Maximum | Within 5 px |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| All, before | 251 | 3.97 | 5.52 | 123.30 | 1,392.14 | 201 |
| All, after | 251 | 2.01 | 4.39 | 121.77 | 1,366.20 | 227 |
| Consensus, before | 239 | 3.92 | 5.27 | 4.04 | 6.06 | 201 |
| Consensus, after | 239 | 1.96 | 3.50 | 2.48 | 7.06 | 227 |

The median over all points fell by 49.5%. The largest error in the consensus subset grew by 1 px. Refinement can improve aggregate agreement while individual features get worse. The image below shows the original camera.

Only 9 of the 16 reserved cells contain matches. Some of the largest discrepancies occur in cells with very few samples. Repeated windows can yield false correspondences. The raw RMSE is sensitive to these errors. Always report the selected sample and its size.

![Dubai cell medians and sample counts](images/alignment-grid.jpg)

*Dubai test photograph © [7777777kz](https://commons.wikimedia.org/wiki/File:Dubai,_view_from_The_Hotel_Address_-_panoramio_-_7777777kz_%281%29.jpg), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), resized with overlays. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.*

## Skyline example

At Marina Bay the app compares 85 of 96 columns in the bundled 1,920 × 1,080 example. The median absolute vertical difference is 22.32 px. Trees, clouds, bridges and incomplete roof geometry can all move the visible boundary. A column needs both a detected boundary and a projected building. The skyline test has different inputs and units of observation from the Dubai test.

![Skyline and rooftop offsets in Singapore](images/alignment-sky.jpg)

*Singapore photo by [ToNameOrNotToName](https://commons.wikimedia.org/wiki/File:Marina-bay-sands-wikipedia.jpg), CC0, composited. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.*

## Measurements and reproduction

Coordinates refer to the upright working image, with the origin at the top left. Each vector runs from the photo point `(x, y)` to the projected or selected point `(u, v)`. Error is the Euclidean length in pixels. P90 uses linear interpolation. RMSE is the square root of the mean squared length. The tolerance includes equality and starts at one three-hundredth of the image width rounded to 0.1 px. Empty cells are unmeasured. The overview shortens long vectors for readability. Select a point to inspect its full error.

For a comparable pair the JSON export includes the decision, previewed camera, selected camera and paired summaries for the full set, consensus and current filter. Reductions are computed from unrounded medians. Below 0.01 px the initial median is too small for a useful percentage, so the export reports a null reduction. The JSON download contains the current selection, excluded count, threshold, summary, populated grid cells, pixel pairs and credits. It omits the image, EXIF, camera pose and world coordinates. A filtered export excludes the rejected pairs. Download the full set for review.

From the project root with the [local studio dependencies](../README.md#local-studio) installed, run the following commands to regenerate the bundled diagnostic and check the independent browser projection. The final command needs the running loopback studio and Playwright with Chromium.

```sh
.venv/bin/python tools/test_pose.py
.venv/bin/python tools/alignment_sample.py
npm run build
npm test
.venv/bin/python tools/test_alignment.py
```

The static demo embeds the public example and its precomputed matches. The Python studio can re-estimate a pose for compatible Dubai photographs locally. Different OpenCV builds may produce different matches.
