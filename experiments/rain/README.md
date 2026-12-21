# Singapore rainfall replay

Compare two consecutive five-minute rainfall totals across stations that reported at both times. The interface is in Korean. It runs offline until you choose **최신 관측 조회** to fetch the latest observations.

![Station map and changes at 22:35 Singapore time](overview.jpg)

## Run from the repository root

```sh
node experiments/rain/build_rain.mjs
```

Open `output/Rain/index.html` in a browser. No API key or server is needed. Choose **다음** twice to reach 22:35 SGT. One station reported rain in each interval, but the location changed. **최대 증가** selects S907 (0 to 0.2 mm) and **최대 감소** selects S81 (0.2 to 0 mm). Each selection pauses playback and moves the orange ring. With reduced motion enabled, use the step buttons or slider.

## Reading the display

- The coverage strip counts valid station readings divided by listed stations. Missing readings do not count as zero rainfall.
- The comparison separates changes at shared stations from wet stations entering or leaving coverage. A gap in the five-minute sequence disables comparison. Equal changes use the first matching station in the data.
- Each live query is manual. For a live comparison, request two consecutive observations without switching back to the archive. A delay over 15 minutes at retrieval triggers a local freshness warning. This threshold is a display choice.
- The map shows station coordinates. The inset points from Marina Bay toward the selected station. Neither estimates rainfall between stations or predicts flooding.

## Browser checks

With Python Playwright and Chromium Headless Shell installed, run the following from the repository root. The default test uses the saved observations and synthetic boundary cases. Set `CHECK_PUBLIC=1` to also query the public endpoint.

```sh
python experiments/rain/test_rain.py
```

## Sources and reuse

The [MIT licence](../../LICENSE) covers the experiment code. The following data have separate terms.

- Contains information from [Rainfall across Singapore](https://data.gov.sg/datasets/d_6580738cdd7db79374ed3152159fbd69/view), National Environment Agency, accessed on 2026-12-21 from [data.gov.sg](https://api-open.data.gov.sg/v2/real-time/api/rainfall?date=2026-12-20), available under the [Singapore Open Data Licence version 1.0](https://developers.data.gov.sg/open-data-licence). The archive retains 25 observations per station from 21:55 to 23:55 SGT on 2026-12-20 across 92 stations. Device identifiers, pagination and response metadata were omitted. The screenshot uses these observations. Live requests are subject to the [API terms](https://developers.data.gov.sg/privacy-and-terms#api-terms).
- The inset draws building footprints from the repository’s [Singapore district](../../data/sin.json). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
