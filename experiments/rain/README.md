# Is the nearest rain gauge enough?

A building manager who checks one rain gauge wants to know whether it says anything about their building. This page puts that question to one measured day in Singapore: 10 December 2026, 91 gauges, one reading every five minutes.

![Map of Singapore with the rain of the day at 91 gauges, two of them compared: Kranji Reservoir 30.2 mm and Kranji Road 5.6 mm](overview.jpg)

Tap a gauge on the map. It becomes A, and its nearest neighbour becomes B. Their totals, the time the rain began and both running totals stand side by side. Play or drag the slider to watch the rain arrive on the map and in the curves. Pick any other gauge as B from the list, which is sorted by distance.

Choose **Largest cumulative gap on timeline** to pause at the first displayed time with the greatest absolute difference. The dashed segment joins the curves there. Move the slider with the arrow keys to see which gauge leads as the map changes. Kranji Reservoir (A) led Kranji Road (B) by 26.0 mm at 14:15 Singapore time. Their lead narrowed to 24.6 mm by the end of the day.

The comparison uses cumulative readings at slider positions only. It can miss peaks before noon or between the coarser evening steps. It is unavailable if either gauge has missing readings in the loaded period. The latest readings use their own observation window.

## Follow a shower across gauges

Select **Explore 5-minute rain on map**. From the end of the day it jumps to the earliest displayed time when A recorded its largest positive increase over the preceding five minutes. Use the arrows, replay or the slider to compare A and B. The cards and curves remain cumulative. **Return to totals** restores the original map at the same time.

At 13:40 Kranji Reservoir recorded 10.4 mm in five minutes, up 7.0 mm. Kranji Road recorded zero. Advance once to 13:45: the first gauge fell to 2.6 mm and the second rose to 2.0 mm.

Columns represent nonzero readings. Teal indicates an increase, orange a decrease. The map clips tall columns at its upper edge. Read the exact amounts and changes below it. A cross means a missing reading, and a question mark means the previous reading was unavailable. The arrows change displayed times, which are farther apart late in the day. Differences still use adjacent raw five-minute readings. The display shows where rain was measured; it does not infer a storm track between gauges.

## What this day shows

| Distance to the nearest gauge | Gauges | Differ by a factor of two or more |
| --- | ---: | ---: |
| Within 2 km | 54 | 6 |
| 2 to 3 km | 24 | 10 |
| More than 3 km | 10 | 8 |
| All | 88 | 24 |

These are gauge totals of a single day. They do not give the rain at a building, they say nothing about other days, and they are neither a forecast nor a statement about flooding.

## Run it

From the repository root, with Node.js. No package, key or server is needed.

```sh
node experiments/rain/build_rain.mjs          # writes output/Rain/index.html
python3 experiments/rain/test_rain.py         # Playwright for Python, add "webkit" for the Safari engine
```

Add `?lang=en`, `?lang=ko` or `?lang=ja` to the address to choose the language.

The page works offline. **Get latest readings** asks the public service once for the current day in Singapore, only when pressed, and shows the last two hours in the same view. The newest reading is left out while gauges are still reporting.

## How it is calculated

- A total is the sum of 288 five-minute readings, added in tenths of a millimetre. The rain counts as begun when the sum reaches 1 mm.
- Distance is the great-circle distance between the published positions.
- The factor is the larger total divided by the smaller one. It is not calculated when both stay under 1 mm.
- A missing reading is not zero. Three gauges have gaps that day: Bedok Stadium 1, Sunset Way 7 and Airport Boulevard 9 of 288. Their totals are lower limits, so they are neither compared nor used as a neighbour.
- The list places the gauge Rivervale Drive 0.3 km from Fernvale Lane, although OpenStreetMap shows the street of that name about 3 km further east. The published position is used as it is. Without that gauge the result is 22 of 87.
- The slider starts at 12:00 with the rain since midnight counted, moves in steps of 5 minutes until 20:00 and of 15 minutes after that.

`model.js` holds the calculation, `view.js` the drawing and the text, `rain.html` the page. `test_rain.py` repeats the calculation in Python with a different distance formula and compares the results.

## Data

`nea-rain.json` and `land.json` contain information from [Rainfall across Singapore](https://data.gov.sg/datasets/d_6580738cdd7db79374ed3152159fbd69/view) by the National Environment Agency and [Master Plan 2019 Region Boundary (No Sea)](https://data.gov.sg/datasets/d_bf4d24df9129d5a8ff8cf82e20959ee0/view) by the Urban Redevelopment Authority, accessed on 25 December 2026 from data.gov.sg and made available under the terms of the [Singapore Open Data Licence version 1.0](https://data.gov.sg/open-data-licence).

`prepare_data.py` fetches both again. The readings are unchanged. The outline is simplified to 80 m and leaves out islands under 0.2 km². The coast of Malaysia is not drawn.

## 한국어 요약

건물 관리자가 가장 가까운 우량계 하나만 봐도 되는지 실제 하루 기록으로 확인하는 화면입니다. 2026년 12월 10일 싱가포르에서 빠진 값이 없는 관측소 88곳 가운데 24곳은 가장 가까운 관측소와 하루 강수량이 2배 이상 달랐습니다. 가장 가까운 관측소가 2 km 안에 있으면 54곳 중 6곳, 3 km보다 멀면 10곳 중 8곳이었습니다. 지도에서 한 곳을 누르면 가장 가까운 관측소와 비교하고, 재생하면 비가 내린 순서를 볼 수 있습니다. 하루치 우량계 합계이며 건물 위치의 강수량, 예보, 침수 여부는 알려 주지 않습니다. 값이 없는 것과 0 mm를 구분합니다.

## 日本語の概要

最寄りの雨量計だけを見れば十分かを、実測した1日の記録で確かめる画面です。2026年12月10日のシンガポールでは、欠測のない観測所88か所のうち24か所で、1日の雨量が最寄りの観測所と2倍以上違いました。最寄りの観測所が2 km以内なら54か所中6か所、3 kmより遠いと10か所中8か所でした。地図で1か所を選ぶと最寄りの観測所と比べ、再生すると雨が降った順序を見られます。雨量計の1日分の合計であり、建物の位置の雨量、予報、浸水の有無は分かりません。欠測と0 mmは区別します。
