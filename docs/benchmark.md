# Regional photo checks

[Open the Marina Bay example](https://city.atrn.ai/?lang=en#lab/7/12/sin/views). Use Roof lines to compare the map projection (mint) and detected boundary (orange). The JSON download includes map IDs and the number of supported columns. Both [source photographs](registration.md) are CC0.

| Chromium sample | Comparable columns | Within 5% of frame height | Median vertical difference |
| --- | ---: | ---: | ---: |
| Bay | 84 | 59 | 2.05% |
| Front | 96 | 82 | 1.64% |

One shared roof part (OSM 116800998) passed the consistency check. The elevated deck provides limited evidence and no building height was changed. These are in-sample image residuals. They cannot establish survey accuracy, recognition probability or performance in other cities. Columns are correlated and camera fitting can absorb height errors.

For each view, sample 96 columns and project nearby mapped roofs. Pair checks require at least 24 comparable columns per view, 55% within tolerance and a consistent shared roof. Every view must be connected through accepted pairs. For ground-based parts with six or more supporting samples in each of two or more views, estimate a height offset from alternate samples using the projected change per metre. Discard changes above 12%, conflicting views and changes without a predicted median error reduction above 10% on the remaining samples in each supporting view. This linear approximation holds the camera fixed. Trial geometry disappears on exit.

Run `node tools/check_roofs.mjs` for synthetic tests. Known poses over Seoul, New York and Singapore give unchanged heights. The selected Tokyo and San Francisco views lack sufficient evidence. A controlled 80 m model recovers a simulated 84 m roof to within 0.1 m. Opposing offsets produce no edit.

After building and starting the local studio, run `python tools/test_regional_photos.py` with Playwright and Chromium. This checks the bundled pair, duplicate rejection and mobile entry for Seoul and New York. Those two cities still need independent real photo sets. For regional imports choose 2–4 overlapping daytime JPEGs up to 16 MB each. Without metadata, street-level camera height and a 28 mm equivalent lens are assumed. Trees, crops, haze, night scenes and similar skylines can cause rejection or false matches. Occluded walls and reflections remain illustrative.
