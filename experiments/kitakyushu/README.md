# Two timescales in Kitakyushu

Compare foot traffic near Kokura Station with cooling and heating loads at the Hibikino research campus. Each area has its own year, observations and units. Use the area switch to change questions. A map pin, the time slider, a chart bar and the comparison card all address the same observation.

[Kokura Station](https://labs.atrn.ai/demo/city/kitakyushu/?area=center&place=6&date=2025-11-04&hour=9) · [Hibikino campus](https://labs.atrn.ai/demo/city/kitakyushu/?area=campus&place=1&date=2018-07-18&hour=14) · [한국어](https://labs.atrn.ai/demo/city/kitakyushu/?lang=ko) · [日本語](https://labs.atrn.ai/demo/city/kitakyushu/?lang=ja)

## Open the viewer

With the Open City dependencies installed, run these commands from the repository root.

```sh
node experiments/kitakyushu/build.mjs
node --test experiments/kitakyushu/model.test.mjs
```

Open `output/Kitakyushu/index.html`. The build contains the records, map data, Three.js and its license. It runs offline. Add either query to open a specific observation.

- `?area=center&place=6&date=2025-11-04&hour=9&lang=en` shows 294 crossings westbound and 113 eastbound. Select the comparison card to see 246 westbound and 424 eastbound at 17:00.
- `?area=campus&place=1&date=2018-07-18&hour=14&lang=en` shows 543.27 kW of cooling at the Media building. The matched hour on 4 August has 358.097 kW.

Use `lang=ko` or `lang=ja` for Korean or Japanese. Map buttons work without dragging. A plan view is available when WebGL 2 is missing. A dash denotes a time outside the survey. Cooling and heating use absolute load in the viewer and a signed value in the CSV. Dates and hours are local to Japan.

## Sources, changes and limits

**Foot traffic.** [Kitakyushu City’s Kokura pedestrian survey](https://data.bodik.jp/dataset/401005_hokousyatsuukoutyousa), fiscal 2025, station workbook, CC BY. The city counts for 50 minutes and scales to one hour. Survey totals for sites 1 and 2 take precedence over rounded subcounts. Directions follow the survey sketch. The third sheet has an older year in the tab name. The survey description and date in the table both give 4 November 2025. There are 375 observations on 2, 3 and 4 November. Only sites 6, 11 and 12 have evening observations. Coordinates and bearings were manually approximated from the survey sketch. Counts can include repeated crossings. They do not measure unique visitors, route choice or ad impressions.

**District heating and cooling.** Wei Liao, Xiaoyu Jin and Yanxue Li, [20-year Data of Energy Station at Kitakyushu Campus, v2](https://doi.org/10.6084/m9.figshare.24978645.v2), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See also the [dataset paper](https://doi.org/10.1038/s41597-024-04244-6). The extractor checks all 61,320 hourly observations in the seven 2018 workbooks. The signed load agrees with (supply °C − return °C) × flow in m³/h × 7/6 to within 0.000001 kW before rounding. The sample keeps 216 rows for three series on 24 January, 18 July and 4 August. This check verifies consistency with the source calculation. It cannot validate the physical sensors or estimate electricity savings.

Building associations use the [KSRP campus guide](https://www.ksrp.or.jp/info/map.html) and the [University of Kitakyushu facilities map](https://www.kitakyu-u.ac.jp/env/lang-en/map.html). These are approximate name matches. The map does not establish meter coordinates or the extent served.

| Source series | PLATEAU geometry used as a locator |
| --- | --- |
| Media building | bldg_fa1e6e94-6fac-4040-9ff3-7413964a0c42 |
| GYM | bldg_7c9b3850-0a9d-4002-967f-f8573d8b5b45 |
| Measurement building | bldg_32c8911b-934e-4378-9ac9-fcb03f1c9a70 |

**City geometry.** Adapted from MLIT [Project PLATEAU](https://www.mlit.go.jp/plateau/faq/), Kitakyushu City, 2020 LOD1 buildings and 2023 roads and land use. The extractor reads Draco-compressed leaf tiles with the original geocentric offsets and converts them to local east/south coordinates. It simplifies roof or footprint rings, retains height, clips road, park and water polygons and flattens the ground. The two extracts contain 1,451 and 375 distinct building IDs. Some IDs have more than one component. Map shadows and the columns above the sites are illustrative. The map and measurement years differ.

## Rebuild the data

Python 3.12, curl and the packages in [requirements.txt](requirements.txt) reproduce these extracts. Run inside this directory. Use separate folders for original records and derived files.

```sh
python3 -m pip install -r requirements.txt
python3 prepare.py /tmp/kitakyushu-input /tmp/kitakyushu-output --fetch
cmp readings.json /tmp/kitakyushu-output/readings.json
cmp campus.json /tmp/kitakyushu-output/campus.json
cmp center.json /tmp/kitakyushu-output/center.json
```

[inputs.json](inputs.json) records source URLs, workbook members and SHA-256 digests. The extractor requests only the 2018 files from the Figshare archive using byte ranges. Omit `--fetch` to verify a cached copy without network access. The survey locations and approximate name matches are fixed inputs. Maps from different releases may have different feature IDs.
