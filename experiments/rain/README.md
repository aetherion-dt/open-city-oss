# Singapore rainfall replay

Compare two consecutive five-minute rainfall totals across stations that reported at both times. The interface is in Korean. It runs offline until you choose **최신 관측 조회** to fetch the latest observations.

![Station map and changes at 22:35 Singapore time](overview.jpg)

## Run from the repository root

```sh
node experiments/rain/build_rain.mjs
```

Open `output/Rain/index.html` in a browser. No API key or server is needed. Choose **다음** twice to reach 22:35 SGT. One station reported rain in each interval, but the location changed. **최대 증가** selects S907 (0 to 0.2 mm) and **최대 감소** selects S81 (0.2 to 0 mm). Each selection pauses playback and moves the orange ring. With reduced motion enabled, use the step buttons or slider.

## Compare an interval

Select S81 in the archive at 22:25 SGT. Press **시각 고정** to pin the time, then advance twice to 22:35. Both endpoints show zero, but the interval contains two changes. The 22:30 sample recorded rain and the 22:35 sample returned to zero. Times identify five-minute readings. Exact weather onset is unknown.

Move backward or forward to compare in chronological order. Switching stations keeps the pinned time. Missing observations or irregular steps in the interval block the comparison. Press **고정 해제** to clear the pin. Loading another dataset also resets it.

### Compare reporting gaps before and after a review

Pin a time and move to another reading. The network summary compares the earlier and later timestamps even when navigating backward. Equal missing counts can hide different affected stations. Select a station in the list to inspect it without losing the interval.

- **새 누락** reported at the earlier endpoint only.
- **양끝 누락** missed both endpoints, possibly reporting in between.
- **수신 재개** reported at the later endpoint only.
- **중간 누락** reported at both endpoints but missed an intermediate sample.

A network-wide gap or irregular timestamp suspends this comparison. The archive uses a fixed station roster. Reporting changes alone cannot establish equipment failure or repair.

## Jump to the next change

**다음 변화** previews the next reporting or wet/dry transition at the selected station and jumps to it in one step. Playback pauses and the pinned time stays fixed. Missing readings, resumed reporting and irregular intervals take precedence over interpreting a change in rain. The button skips unchanged samples and stops at the end without wrapping. For S81 at 22:25 SGT, the first two jumps are 22:30 and 22:35.

## Find a peak in the archive

Use the station button to jump to its largest five-minute rainfall total. The second button finds the largest number of reporting stations with rain. A jump pauses playback. Repeated taps cycle through tied peaks. The maximum count in this archive is two stations at 23:05 SGT.

The counters below the buttons show valid readings for the selected station and intervals when every listed station reported. Both use the expected five-minute slots between the first and last saved timestamps, including missing intervals. The archive has 25 slots. With gaps, peaks describe observed values only. Zero readings throughout a partial series cannot establish that the whole period was dry. Duplicate or off-cadence timestamps suppress the completeness ratios.

## Inspect station changes

At 22:35 SGT, expand **수신·강수 상태가 바뀐 지점** to see where rain started or stopped since the previous interval. Opening the list pauses replay. Select a row to highlight the station on the map.

The list also distinguishes missing observations, invalid values and changes to the station roster. A station removed from the current roster cannot be selected. Missing data alone cannot establish equipment failure. The list stays hidden if the previous five-minute observation is unavailable or no station changed reporting or rain status.

## Check rainfall over the last 30 minutes

The selected station shows six five-minute amounts, oldest first, ending at the selected timestamp. The total appears only when all six slots have valid readings. Zero counts as a reading. A dash marks an unconfirmed slot, and the counter shows how many slots are available.

Live queries accumulate observations in memory only. Fetching the same timestamp replaces that slot. Switching to the archive clears live history. The demo never fills live gaps with archive values. At 22:30 SGT in the archive, S81 totals 0.2 mm while S108 totals 0.0 mm.

### When can comparisons resume?

One new observation restores the latest reading. The 30-minute comparison requires six consecutive valid five-minute readings, including zeros. The panel shows the current streak and how many further readings are needed if reporting continues without gaps. A second interruption resets the streak. This estimate measures observation time, not repair time or a guaranteed delivery schedule.

The network summary separates missing latest readings, valid latest readings with insufficient history, and complete windows. Short archives and skipped manual queries can leave incomplete history even when equipment is working.

### Is rainfall increasing?

The two adjacent 15-minute totals split the same six observations into the earlier three and the most recent three. The difference compares totals at the displayed precision of 0.1 mm. Any missing slot suppresses the comparison. This describes past measurements and does not predict rainfall or flooding.

Select S81 at 22:30 SGT to see a 0.2 mm increase. Advance three steps to 22:45 to see a 0.2 mm decrease even though the 30-minute total is unchanged.

### Which station reports need attention?

Expand **개별 미확인 이력** to compare missing reports across the last six time slots. By default, stations with the longest current gap appear first, followed by total missing reports and station ID. Select a row to inspect the station at the same time.

Choose **수신 후 재누락 우선** to prioritize repeated gaps after confirmed recovery. Rows show the first and last missing sample times for each run in Singapore time. Two consecutive missing samples count as one run. A missing sample followed by a valid report and another missing sample counts as one recurrence. A gap in network coverage or station membership breaks the evidence chain. Counts cover only the six displayed slots.

The denominator counts slots where the station was listed and at least one station reported a valid value. Unavailable frames, network-wide gaps and absence from the roster break the streak. A missing latest frame suspends current comparison while retaining history. These counts cannot diagnose equipment failure.

### Which stations show the largest increase?

Expand **15분 강수 증가** to compare all reporting stations at the same timestamp. The summary shows the number with increases and how many had all six readings. Select a station to inspect it without changing the time. At 22:30 SGT in the archive, S81 increased by 0.2 mm.

Rows show positive differences between consecutive 15-minute totals, largest first, with ties ordered by station ID. Incomplete stations are excluded. The list describes observed changes and does not rank flood risk.

### How many recent intervals recorded rain?

The consecutive count starts at the selected timestamp and looks back through at most six five-minute readings. A zero ends the run. If the previous reading is missing or the window runs out, **최소** marks a lower bound. If the latest reading is missing, the count is withheld. Consecutive positive totals do not establish continuous rainfall within those intervals.

## Compare nearby readings

Expand **인근** to compare the three closest other stations at the selected time. Distances approximate straight lines using station coordinates. The count includes only valid readings. Missing stations retain their place in the list instead of being replaced by a more distant station. The comparison describes individual gauges and does not estimate rain between them.

The summary distinguishes rain at the selected station alone from rain also recorded nearby in the same five-minute interval. It reports a single wet station or four dry stations only when all four readings are valid. With partial coverage, positive nearby readings remain visible with a warning. Missing local data or incomplete evidence of dry surroundings pauses the comparison. These labels describe the four gauges, not the geographic extent of a storm.

### Can missing reports change the conclusion?

The four-gauge summary counts how many stations recorded rain in the same five-minute interval. The lower bound treats every unknown reading as dry and the upper bound treats every unknown reading as wet. For example, one wet, two dry and one missing gives 1–2 wet gauges. Two wet gauges already confirm simultaneous reports even if the other two are missing. With fewer than four stations listed, the comparison is unavailable.

The two-gauge check is descriptive. It does not estimate probability or set a warning threshold. Missing readings remain missing in all rainfall totals.

## Reading the display

- The coverage strip counts valid station readings divided by listed stations. Missing readings do not count as zero rainfall.
- The comparison separates changes at shared stations from wet stations entering or leaving coverage. A gap in the five-minute sequence disables comparison. Equal changes use the first matching station in the data.
- Each live query is manual. For a live comparison, request two consecutive observations without switching back to the archive. The browser checks the observation age against the device clock while the page is open and when it becomes visible again. After 15 minutes, the display marks the retained reading as delayed and the current conditions as unknown. These checks do not request new data or apply to archive playback. This threshold is a display choice.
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
