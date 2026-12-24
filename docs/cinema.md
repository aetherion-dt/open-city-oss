# 3D civic simulations

[잠실에서 시작](https://city.atrn.ai/?lang=ko#lab/7/12/sel/cinema/event) · [Try Jamsil](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/event)

잠실·신주쿠·미드타운·마리나베이에서 주제를 고르고 재생하거나 시간 막대를 움직입니다. 조건 편집에서 지도에 시설을 배치한 뒤 3D로 돌아오세요. 직접 배치하지 않은 경우 예시 시설을 표시합니다. 행사·그늘·침수 영상은 같은 구도를 전후 각각 9초씩 보여줍니다. 통행량과 침수는 가정에 따른 모의 결과입니다. 실제 대피 경로나 기상 예보로 사용할 수 없습니다.

Choose a layer, scrub time or press Play. Drag to orbit and scroll to zoom. Collapse the dock on small screens. Use Edit in 2D to change the scenario, then return with 3D. The four bundled districts use archived data. Custom map selections do not include these simulations.

| Layer | Interpretation |
| --- | --- |
| Transit | Moving lights follow connected mapped segments. Direction, speed and spacing are illustrative. |
| Walk | Network distance at the selected speed determines the 5, 10 and 15 minute bands. |
| Event | A synthetic arrival window distributes walkers across access points. Compare connected routes with and without the closure. No measured crowd counts or evacuation guidance. |
| Shade | Building shadows sampled every 15 minutes from 08:00 to 18:00. Trial canopies assume a 6 m radius. |
| Flood | Peak simulated depth so far, sampled by minute. Red highlights paths meeting the depth threshold. No live forecast. |
| Flight | A compressed afternoon and evening. The tower envelope, trees, windows and distant skyline are visual approximations. |

Event, shade and flood exports repeat the camera path for two 9-second passes. If no measures are placed, shade and flood show labelled examples. Use a WebCodecs-capable Chromium browser. With the local studio running and Playwright installed, reproduce the samples from the project root.

```sh
python tools/test_cinema.py
python tools/render_civic.py sky wide 1080
python tools/render_civic.py event tall 1080
python tools/render_civic.py flood wide 1080
```

Keep the on-screen credits in exported footage. See [data sources and attribution](notices/README.md).

## Street and print views · V74–78

[잠실 거리 산책](https://city.atrn.ai/?lang=ko#lab/7/12/sel/cinema/street) · [뉴욕 판화](https://city.atrn.ai/?lang=ko#lab/7/12/nyc/cinema/print)

비행·산책에서 거리 산책을 누르면 도로 중심선을 따라 낮은 시점으로 이동합니다. 다음 거리로 구간을 바꾸고, 드래그로 시선을 돌리거나 더블클릭으로 구도를 초기화하세요. 판화 효과는 시간과 구도를 유지하며 켜고 끌 수 있습니다. 분석 화면으로 이동하면 자동으로 꺼집니다.

Open Explore → Street. Next block cycles through five straight road segments per district, ranked by length, width, nearby buildings and distance to the centre. Drag to look around, scroll to zoom and double-click to reset. Print style uses a depth outline, a limited ink palette and a halftone screen. The effect is confined to flight and street views and is included in video exports.

The camera moves above road centrelines. This is a synthetic scene. It does not use street photographs. Window interiors, planting, drainage covers, traffic and pedestrians are illustrative. Walkers follow estimated pavement offsets. Vehicles follow individual segments without signal timing, collision avoidance or one-way restrictions. They do not feed the policy models.

```sh
python tools/render_civic.py street wide 1080
python tools/render_civic.py street wide 1080 print
python tools/render_civic.py sky tall 1080 print
```

## Visual styles · V79–83

비행·산책에서 자연색, 판화, 모형, 수채화, 야경을 선택합니다. 모형은 도시의 일부를 잘라 받침대 위에 보여 주는 항공 전용 화면입니다. 거리 산책으로 전환하면 자연색으로 돌아갑니다. 스타일을 바꾸면 재생 위치가 유지되며, 모형은 오전 10시부터 오후 4시까지, 야경은 오후 8시부터 11시 48분까지의 빛을 연출합니다. 다른 세 스타일은 오후 3시부터 9시까지입니다.

두 손가락이나 휠로 확대하고 드래그로 회전하세요. 장면 링크를 누르면 재생이 멈추고 현재 구도를 복사합니다. 화면 크기에 따라 구도는 조금 달라집니다. 영상 저장은 전체 18초를 다시 렌더링합니다.

In Explore, choose a swatch to switch between Natural, Print, Model, Wash and Night. The timeline keeps its relative position across lighting presets.

| Style | Rendering | Local time |
| --- | --- | --- |
| Model | A clipped district on a layered plinth, with a narrow field of view and selective focus. Aerial only. Choosing Street returns to Natural. | 10:00–16:00 |
| Wash | Paper grain, diffuse pigment and thin depth contours | 15:00–21:00 |
| Night | Window and road lighting, reflected highlights and horizontal flares | 20:00–23:48 |

Natural and Print retain the 15:00–21:00 flight. No style modifies a policy calculation. The model boundary can cut through buildings, and lighting is illustrative.

Pinch or scroll to zoom. Copy link pauses playback and encodes the district, camera, street index, framing, style, date and timeline position in a URL fragment. The link contains no photo or policy edits. Different screen sizes can change framing. Export renders the full 18 seconds.

```sh
python tools/render_civic.py model wide 1080
python tools/render_civic.py street wide 1080 wash
python tools/render_civic.py night wide 1080
python tools/render_civic.py street tall 1080 night
```

## Miniature policy comparisons · V84–88

모형에서 **나무 심어 보기**를 누르거나 행사·그늘·침수 중 하나를 선택합니다. 원형 표식을 누르거나 **지점 확대**를 사용하세요. 시행 전후를 바꾸면 재생이 멈추며 같은 시각과 구도를 유지합니다. 위 숫자는 선택한 상태의 전체 결과이고 아래 화살표는 전체 시행 전후입니다. 확대하면 해당 지점의 수치가 추가됩니다.

그늘에서 나무·그늘막과 개수를, 침수에서 시설 수를 고릅니다. 앞에서부터 선택한 수만큼 적용하는 미리보기입니다. 조건 편집에서 2D 배치를 바꿀 수 있습니다. 나무는 그늘막 후보지에 적용하는 일시적인 가정입니다. 주제를 다시 열면 배치 전체를 사용합니다. 나무의 생장이나 식재 가능 여부는 평가하지 않습니다.

Choose **Try planting trees** in Model, or open Event, Shade or Flood. Tap a ring or select Inspect. Switch between scenarios to freeze playback at the same time and camera. The large number describes the current state, the arrow compares district totals, and the last line describes the selected site. The count control previews a prefix of the site list. Returning to a topic restores the full list. Use Edit in 2D for custom placements. Tree previews reuse shade sites and are temporary.

| Study | What changes | Interpretation |
| --- | --- | --- |
| Shade | Gold paths receive sun. Mint highlights added shade. | Compare a 4 m mature-tree radius with a 6 m canopy radius at the same sites. Paths already in building shade are excluded. Overlapping coverage is counted once across the district. Individual site figures can overlap. |
| Flood | Blue columns show peak depth to date. Red paths meet the threshold. Mint marks paths falling below it. | Approximate 32 m cells. Water height is exaggerated 40 times and capped at 8 model metres. The selected cell reports unscaled simulated depth. Ripples are decorative. |
| Event | A striped barrier closes the busiest link. Grey shows former routes. | Compare distinct transit access nodes reachable over the walking graph. The highlighted link reports its original trial flow. No live occupancy data. |

Symbols are enlarged. A cutaway removes obstructing geometry during inspection without editing the source map or the solvers. Comparison videos repeat the same camera movement, holding the final measurement for one second per pass. These exploratory results are unsuitable for flood warnings, evacuation guidance or engineering design.

```sh
python tools/render_civic.py trees wide 1080
python tools/render_civic.py shade wide 1080
python tools/render_civic.py flood wide 1080
python tools/render_civic.py event tall 1080
```

## Policy studio · V89–93

[잠실 정책 실험실](https://city.atrn.ai/?lang=ko#lab/7/12/sel/cinema/studio) · [Open Jamsil](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio)

A·B는 같은 가상 예산을 쓰는 독립 대안입니다. 처음에는 예시가 들어 있습니다. 표식을 눌러 지우거나 예산을 높인 뒤 도구를 고르세요. 모형을 누르면 시설을 추가하고, 번호를 끌면 옮깁니다. 추천 추가는 선택한 시설 하나의 후보지를 찾습니다. 비교 화면에서 두 안을 나란히 살펴보고, 발표 화면에서 화살표 키나 버튼으로 기준·A·B·비교 순서로 이동합니다. 제안서 저장은 두 장면과 수치를 담은 HTML 파일을 만듭니다. 브라우저 인쇄에서 PDF로 저장할 수 있습니다. 새로고침하면 편집 내용은 사라집니다.

Choose A or B. Increase the budget or remove a numbered marker to free points. Choose a tool and tap the model to place it. Drag a marker to move it. Undo applies to the selected plan. Compare shows paired snapshots. Present steps through the baseline, A, B and comparison. Save proposal downloads a standalone HTML report with embedded images. Print it to PDF if needed. Unsaved edits reset on reload.

![Comparison in Jamsil](images/policy-comparison.jpg)

- Budgets use illustrative points. A tree costs 10, a canopy 15, a pump 25 and a tank 30. Shade locations snap to nearby sampled paths within 45 m. Drainage facilities snap to non-water cells. No constructability, population or real cost data is inferred.
- Suggest adds one facility. Shade suggestions screen up to 600 exposed samples for additional shaded path length. Drainage suggestions test up to eight cells ranked by affected path length, using the runoff model to compare district gains. The search can miss better placements.
- The base preset inherits rain and event inputs. The other presets pair 30 mm/h with 500 arrivals or 90 mm/h with 3,000. All three overlay 14:00 sun exposure with cumulative peak water depth. The display exaggerates water height and marker size. This is a stress test without temperature physics or live forecasts.
- Flooded walking links are excluded at the threshold. Original transit access nodes must remain reachable within the time budget. Event demand is divided equally among distinct surviving nodes and routed over shortest paths. Sun exposure per arrival covers network segments only. A dash indicates unavailable results. Recommendations do not certify safe routes.
- Run `npm test` for solver checks and `python tools/test_workbench.py` for the Chromium interaction and report tests with the local studio running.

## District review

Files stores one project per district in browser storage. Export JSON for portability. Open the same district and date before importing. Loading replaces both plans and clears undo history. Version 1 checks the scenario, site coordinates and budget. Results are recalculated with the current model.

Equity divides paths into four quadrants around the map centre. Shares use path length within 150 m straight-line distance of mapped services or transit, not residents or network travel time. Missing facilities and map edges can bias results. [US Census Bureau QuickFacts](https://www.census.gov/quickfacts/fact/table/newyorkcountynewyork/AGE295223) provides a static New York County snapshot for context only (July 2025 population estimate, age shares and uninsured share under 65). No county rates are assigned to individual paths or districts.

Rank compares weighted reductions in exposed path metres per additional point. It screens up to 600 sunny samples or eight wet cells per facility type. Optionally double the contribution of the quadrant with the lowest public proximity, including ties unless all are equal. This is a one-step heuristic. It does not measure demographic equity or establish site feasibility.

Poll exports a standalone HTML page. Open it in a browser to adjust the relative weights of sunshine and flooding for both plans. The response JSON includes the project, weight and choice. Return files manually. There is no automatic submission, identity check or vote verification.

## District links and replay

The landing card counts mapped bus stops within 150 metres of both a shop and a public amenity. District lets you test 150, 300 and 500 metres. Distances are straight-line and clipped to the available point inventory. Opposite stops may be separate points. The external [Bangi Market reference point](https://jpn.clubrichtour.co.kr/bbs/board.php?bo_table=public_trdit_mrkt&wr_id=540) from the national traditional market dataset is compared only to included stops. It is outside the Jamsil model.

Songpa context uses 2025 registered residents from [Songpa District](https://www.songpa.go.kr/chief/selectBbsNttView.do?bbsNo=376&key=5716&nttNo=19274734) and average daytime and nighttime presence from Seoul and KT (OA-15379, [DataKorea annual table](https://www.datakorea.io/profile/region/11710)). These are static district figures with different definitions. They are not summed, assigned to paths or used to predict demand.

Replay applies sites in list order and recalculates each prefix. Its banner shows intermediate values. The comparison table retains final plans. The sequence illustrates staging, not construction time.

Feedback processes up to 500 files per batch, each up to 32 KiB. It accepts matching project snapshots and displays unweighted choices and average priority. New files carry a random response ID. Duplicate IDs count once per batch. Legacy files have no ID. Repeat submissions by a person remain possible. Counts are local and not representative survey results.

## City day

Open Policy studio → City day. The local clock runs from 07:00 to 23:00 in 15-minute steps. A phase button pauses at a representative time. Reduced-motion users start paused. The four periods are illustrative. Only Songpa has population context, using the two 2025 averages above. The values are not hourly observations and do not drive the animation.

The blue lines and stop inventory use bundled OpenStreetMap bus relations. Only relations with both geometry and stops appear. Illustrative vehicles follow continuous segments without filling missing links. Direction, frequency, order and operating status are unverified. The Bangi Market distance uses the nearest included stop on the selected route, not a ride or last-mile itinerary.

Mint links show a walking test from up to 24 evenly spaced entries in the list of mapped residential buildings. The shopping phase targets shops. Other phases use the nearest reachable bus stop across all lines. The panel shows matched samples, sample size and mean distance among matches. The 720 m limit includes endpoint connectors. A building centre or point of interest may not be its entrance. Unmatched samples can reflect mapping gaps. These are not household counts or measured trips.

From 17:00 the event model splits a trial attendance across connected transit access nodes over 30 minutes. After 21:00 illustrative pedestrians travel back along the paths. Closing the busiest baseline walking edge recalculates access and peak volume. This does not model vehicle congestion, capacity or evacuation. Plan markers remain visible. This view is independent of the workbench runoff and 14:00 shade calculations.

Regenerate the residential subset with `python3 tools/residences.py` using matching OSM XML extracts at `.cache/{sel,tyo,nyc,sin}.osm`. Coordinates come from bundled map building centres matched by OSM way ID. © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).

## Map edits

In Policy studio choose Map edits. Pick a tool, tap the model, compare Before and After, or zoom to the site. Mint ribbons indicate added path length and red ribbons indicate losses. The JPEG card captures the same camera for both states. Each preview tests one change independently of A/B, is temporary and supports one undo. A shared tool link opens the suggested site, not a user's edited coordinates.

- **New or relocated stop.** Snap to the nearest included bus segment with both endpoints inside the model. Recalculate paths within 150 m straight-line of any mapped bus stop, removing the old stop when relocating. This does not verify service, route compatibility, pedestrian barriers or siting feasibility.
- **Market walk.** Designate a trial pedestrian area along mapped paths within 100 m of the nearest connected path node. The length adds branches, so it can exceed 100 m. Highlight shops within 30 m of a designated sample. Existing rights of way, vehicle diversions, market boundaries, footfall and revenue are not inferred.
- **Shade.** Combine the 14:00 building shadow mask with a 12 m shade radius. No temperature prediction.
- **Rain.** Compare a two-hour 90 mm/h storm with and without a 500 m³ tank. Show peak depth in its cell and paths below 10 cm. A drop in one cell need not change the path total. This is a hypothetical runoff exercise.
- **Lighting.** Show a 35 m lamp footprint at 22:00, excluding existing lamps, occlusion and photometry.

Lengths sum the horizontal lengths of path samples up to four metres. Suggestions screen up to 64 regularly spaced samples. Market walks test up to 12 shop locations and score each nearby shop as 40 additional metres. Rain tests up to 16 non-water cells ranked by affected length, with local depth reduction as a tie-breaker. These rules are exploratory.

## Combined policies

[Try the Jamsil portfolio](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/mix). Start with four illustrative sites. Select a tool and tap the map to add a facility. For relocation first select the existing stop. Remove individual sites from the list or undo the last edit. Save keeps one portfolio per district in this browser. Loading validates geometry and budget. The link opens the example, not the local edits. Single-site previews and A/B projects are separate.

Each path sample is counted once in the improved total, even if several tests pass. Gold means two or more distinct gains. Explore overlap isolates exact combinations. Red shows losses, and pink indicates both gain and loss on one path. A mixed path contributes to both reported totals. Costs use trial points (new stop 25, relocation 15, market 30, shade 15, tank 30, lamp 10). Budget allocation follows site location. Coverage follows path location and can cross quadrant boundaries. The gap is the range in percentage points among quadrants with paths. It measures geographic coverage, not population equity.

The same distance and weather assumptions apply as for map edits. All moved stops are removed and all destinations added before recomputing access. Shade, market and lighting areas are unions within each category. Tanks are simulated together. Overlap indicates co-location, not causal synergy. Time of day changes the rendering only. Shade remains a 14:00 test. Existing lighting is not measured.

Play film stages up to four groups over about 12 seconds, with daylight fading to night. Record saves WebM locally where MediaRecorder and canvas recording are supported. Keep the tab visible. Frame rate varies by hardware.

## Comparing recommendations

[Open the comparison workspace](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/mix/compare). A budget is a ceiling in virtual points. Each alternative starts from existing conditions, independent of the current editable portfolio. Use a plan to replace the portfolio and continue editing. Undo restores the previous version. Save explicitly to persist changes.

**Gaps** counts walking samples meeting at least two screening criteria. They are outside a 150 m straight-line bus-stop radius, in direct sun at 14:00, or at least 10 cm deep in the two-hour 90 mm/h runoff exercise. Rank 100 m grid cells by the length meeting two or more conditions. This is an exploratory screen, not a safety assessment.

**Candidates** come from up to 48 evenly spaced path samples and the first sample in each of the ten highest-ranked cells. Test bus additions, shade and lamps at those locations, market walks near up to ten shops and tanks in up to twelve affected cells. Exclude repeated sites of the same type within three metres and candidates with measured path losses. Stop relocation is available in the manual editor only.

- **Efficiency** greedily adds the most previously uncovered improved metres per point.
- **Equity** compares five greedy runs. Each maximizes marginal change per point in the sum of quadrant coverage fractions raised to a power (0.08, 0.2, 0.5, 0.75 or 0.92). Select the highest minimum coverage minus the range, breaking ties by total gain. Coverage is geographic. The same sites can serve more than one objective.
- **Safety** reserves a tank first if one reduces peak depths on affected paths. Score newly improved metres by number of baseline exposure criteria, plus a depth credit for each affected metre proportional to the peak reduction capped at 10 cm. Then allocate the remaining budget to shade. A 1 cm reduction and a crossing below the 10 cm threshold are separate measures. Only the threshold test counts as a drainage gain in total improved length.

All plans are re-evaluated with the combined model. No global optimum, measured outcomes or relative monetary value of different benefits is implied. A small coverage gap can also accompany low coverage everywhere. Read the total and distribution together.

In paired views, mint shows gains exclusive to the left plan, blue to the right and gold common paths. Compare either plan to the baseline or zoom both together. Shared paths can receive different improvements. Rounded lengths can differ by a metre. The 12-second briefing cycles through baseline gaps and the three strategies. Lighting is illustrative and does not change calculations.

## City walk

Choose **Shade walk** on the home screen. Each of the five steps says what to do and waits for **Next**. A step on the street plays its walk once, unless reduced motion is preferred. **Play** runs through all steps. Picking a profile or a trip keeps the current step, so that results can be compared. The last step opens district recommendations as a separate exercise. The guide leaves existing plans intact.

The guide samples starting nodes near residential buildings and transit stops, plus a subset of network nodes. Each trip ends within 100 m of a mapped education, transit, retail or health facility. Connecting paths to entrances are excluded. Among connected shortest walks of 60–850 m with at least 8 m of continuous sun, it favors lengths near 300 m. Unavailable trip types are disabled. These examples do not establish actual journeys or wheelchair access.

At 14:00 the model tests building occlusion at 1.5 m on samples up to 4 m long. Orange indicates direct sun and blue indicates existing shade. The longest contiguous sunny run up to 32 m becomes a fully shaded canopy in mint. Each displayed duration is the rounded sum of exposed lengths divided by walking speed. The route stays fixed. The eye heights and speeds below are illustrative inputs, not population measurements.

| Profile | Speed (m/s) | Eye height (m) |
| --- | ---: | ---: |
| Child | 0.9 | 1.15 |
| Adult | 1.3 | 1.62 |
| Older adult | 0.75 | 1.50 |
| Wheelchair user | 0.6 | 1.12 |

Street view straightens the selected stretch and scales the roof to its length. The shops, buildings, traffic, pedestrians, trees and lighting are illustrative. Rendered shadows do not feed back into the network calculation. The exercise estimates neither temperature nor health outcomes. Run `.venv/bin/python tools/test_guide.py` against a local build to check the four districts.

## District guides

Choose a district on the landing page and open Heat, Flood, Bus routes or Crowds. The guide moves from a map to a street comparison and back to the results map. A change of topic updates the link. Scenario controls pause playback. Both the street and the final map have Before and After switches. Reduced-motion mode starts paused. The final action opens the existing editor or City Day with its own controls and defaults.

- **Heat.** Select the site using the 12 m shade experiment at 14:00. Hold the site fixed while testing a 6, 9 or 12 m radius. Sum newly shaded path samples across the district. The illustrated roof spans the diameter. No temperature model is used.
- **Flood.** Choose a tank site with the 90 mm/h experiment. At that same site, compare two hours of 60, 90 or 120 mm/h rain with and without 500 m³ of storage. The striped staff marks 10 cm intervals. The local peak can drop even if no paths move below 10 cm. The street shows a uniform illustrative surface at the local peak. This is a scenario exercise, not a forecast or route recommendation.
- **Bus routes.** Use the bus service with the most mapped stops as the baseline. Replace its stop pattern with another mapped service. Choices are ordered by the total length that changes coverage, including losses. Coverage means a path sample within 150 m straight-line distance of any stop on the selected service. The marker shows a changed sample. A bus illustrates access nearby. No route order, frequency, capacity or network-wide demand is inferred.
- **Crowds.** Assign 3,000 attendees equally to distinct reachable transit nodes and follow shortest paths to the example venue. Divide the highest segment load by 30, 60, 90 or 120 minutes and round up. People on the street illustrate the relative arrival rate. These values are neither observed counts nor a crowd safety assessment.

The four guides share stylized street geometry. Only the map, model outputs and selected parameters are district-specific. Run `.venv/bin/python tools/test_field.py` against the local build to check all four districts.

## Festival mission

Open a festival mission from the home page. The district selector loads a fresh mission. Day, After rain and Night change lighting and reflections only. Use Play if reduced motion is enabled. Before and My plan freeze the clock for a matched comparison.

The mission combines two independent district exercises in a single street illustration. **Add a canopy** uses the recommended 12 m radius at 14:00 and reports newly shaded path length. **Arrive over 60 min** distributes the same 3,000 arrivals over 60 minutes instead of 30. The busiest segment's average rate is rounded up to whole people per minute. The two sites can differ. No interaction between weather and crowd behavior is modeled. Compare plans starts a separate district exercise.

The inset displays district road polylines and estimated width in metres. The renderer selects the nearest shared vertex to the event flow peak with a through road at least 7 m wide and a transverse branch. It uses their widths and relative angle in a straightened, schematic street. If no suitable junction exists it uses a generic 7 m road without an inset. Junction distances, sidewalks, buildings, shops, signal phases, people and vehicles are illustrative. The crossing uses a repeating 16-second animation with an eight-second pedestrian phase. It is not a traffic or safety simulation.

Use `.venv/bin/python tools/test_mission.py` to check all four districts, lighting, crossing, narrow screens, mission completion and the transition to district planning.

## Resident day

The illustrated itinerary joins three independent examples. Choose a fictional resident, jump to a time or use the slider. Before and After pause playback and hold the same point in the scene. Each scene plays once and waits for the next choice. **Play** runs through the six short sequences. With reduced motion nothing plays until Play is pressed.

- Morning assumes buses depart from 08:00 every 12 minutes or every six minutes. Jiwoo, Minseo and Jeonghui reach the stop at 08:02, 08:04 and 08:01 respectively. Waiting time is the difference to the next departure. Boarding is compressed into seconds. No live timetable is used.
- Afternoon uses the district shopping walk from City walk. Illustrative speeds are 1.30, 1.08 and 0.75 m/s. Divide exposed metres by speed and round each duration to the nearest second. The rendered walk shows only part of the path.
- Evening applies the district arrival exercise to 3,000 attendees. The peak segment rate is a shared flow measure, separate from an individual's travel time.

Scenes share a stylized street. Shop opening, deliveries, cyclists, attire and passenger queues are illustrative. No person is tracked. Run `.venv/bin/python tools/test_life.py` against the local server to exercise the four districts, profile selection, timeline, camera and festival transition.

## Street design

This exercise divides the selected shopping route’s straightened sunny stretch into four equal bays. Mark a concern, then choose a tree (10 points), canopy (15), bench (8) or extra stop (20). Select Move and tap two bays to swap their facilities. Notes stay at the original locations. Points are an illustrative budget. The current design is held in memory until exit. Notes are included in the downloaded report and are not sent to a public authority.

- Morning measures the distance from the start to the first boarding point. The baseline stop is at the far end. One extra stop can be placed at a bay midpoint. This comparison excludes service frequency, route feasibility and effects on other stops.
- Afternoon counts up to four shaded metres per tree and one bay per canopy. Divide the remaining exposed distance by 0.90, 0.75 or 0.60 m/s for the child, older adult and wheelchair user. The intervals are disjoint. Rendered light and shadow are illustrative.
- Evening measures the longest gap between rest opportunities, including the endpoints. Benches are at bay midpoints.
- Assumed initial clear widths are 2.7 m in A/C and 2.0 m in B/D. Trees, canopies, benches and stops use 0.55, 0.20, 0.75 and 1.05 m respectively. Counts below 1.00, 1.15 or 1.50 m are scenario indicators for the three profiles, not surveyed dimensions or compliance criteria.

Replay compares progress through each trip, not real-time speed. Download a local HTML report or, in browsers supporting WebCodecs, an 18-second split-screen MP4 or WebM. Run `.venv/bin/python tools/test_design.py` with `MOVIE=1` to exercise both exports.

## District planning

Choose Jamsil, Shinjuku, Midtown or Marina Bay. Select a mapped walking segment, then place, move or remove facilities. The 80-point allowance and minimum 4 m spacing are exercise rules. A tree costs 10, canopy 15, bench 8 and stop 20. The separate four-bay street exercise does not share edits.

The map measures sampled path length inside 150 m of the selection or across the district. Samples are at most 4 m long. Baselines use modeled building shadows at 14:00 and mapped benches and bus stops. The tree and canopy assume 4 m and 8 m shade radii. Bench and stop proximity use 50 m and 150 m. Each service counts each midpoint once, regardless of overlaps. A road crossing, wall, missing map feature or inaccessible entrance can change actual access. No routing, ridership or installation approval is inferred. Street view illustrates a straightened 36 m section and includes planned sites within 3 m of its axis.

Votes stay in memory until exit. Save each ballot as JSON before starting another one. Files include a random ballot ID, district, issues and path locations. Share only with intended participants. Imports skip repeated IDs and foreign districts. IDs do not authenticate people. Matching issues within 50 m of a representative mark count once per ballot. Scores multiply supporting ballots by additional path metres per point for a canopy, bench or stop. Review feasibility separately. Save the HTML report before exiting. The optional 18-second silent export repeats the camera path with district totals and requires browser WebCodecs support.

## Scenario tours

Choose a district, then a mode and one of the four cards. Card previews use paired renders of the sample Jamsil street. On desktop, hover or focus to preview changes when motion is enabled. The tour uses the selected district. Explore the map, visit a representative street, apply a change and compare results. Jump to any step or pause playback to test a different condition. Next opens the following topic in the same district.

The film button at the end exports two matched nine-second street passes with the current scenario and modeled outcome. Video encoding requires WebCodecs. File sharing appears on browsers supporting native video sharing. Otherwise save the video locally. The scenes illustrate assumptions, not observations or operational safety guidance.
