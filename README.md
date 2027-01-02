# Aetherion Open City

[Follow a delivery robot in Tallinn](https://city.atrn.ai/?lang=en#lab/7/0/tallinn/sight) · [Compare cameras at a bus stop](https://city.atrn.ai/?lang=en#lab/7/0/depot/sight) · [Inspect an aerial track in Songdo](https://city.atrn.ai/?lang=en#lab/7/12/songdo/sight). Choose **Scenes** to switch locations or **Compare views** to inspect the same moment in Edge Vision. The [study notes](docs/camera-study.md) describe recorded and simulated tracks for each location.

[**Open the demo**](https://city.atrn.ai/?lang=en) · [한국어](README.ko.md) · [Visual guide](docs/gallery.md) · [Data sources](docs/notices/README.md) · [Contributing](CONTRIBUTING.md)

[**V161 · Full-resolution web and offline builds**](#web-hq)

Explore public services, compare shade proposals and fly from a photograph into a 3D neighborhood. Open City runs in a WebGL 2 browser. Six districts work offline. Every screen is in English, Korean and [Japanese](https://city.atrn.ai/?lang=ja).

[![Open City at sunset over Downtown Dubai](docs/images/open-city.jpg)](https://city.atrn.ai/?lang=en)

[**Start a guided walk ▶**](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/guide/heat/guided) · Choose a district and explore heat, flooding, bus access or event arrivals. **Step by step** waits for your input. **Auto play** runs for about 22 seconds and pauses at the results. **Place things yourself** on the first screen leads to the policy studio. [Tour controls and export](docs/cinema.md#scenario-tours)

[**Design a district ▶**](https://city.atrn.ai/?lang=en#lab/7/12/nyc/cinema/studio/guide/district) · Tap a white line on the map, choose **Tree** and press **Place the tree here**. Add a bench on another path to see newly served stretches in gold. Look at the spot in **Street view**, or open **Collect opinions** to import local ballot files and choose the next site. [Model assumptions](docs/cinema.md#district-planning)

![Selecting a walking path in Midtown](docs/images/district.jpg)

[**Design a street ▶**](https://city.atrn.ai/?lang=en#lab/7/12/nyc/cinema/studio/guide/build) · Mark an issue with **Note**, choose a facility and tap A–D on the street. Select **Walk the day** to compare the walk to a stop, time in direct sun and distances between places to rest. **All residents** flags narrower passages for each of them. [Budget and model assumptions](docs/cinema.md#street-design)

![Placing shade on a sample Midtown walking segment](docs/images/street-plan.jpg)

[**Follow a resident ▶**](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/guide/day) · Pick a resident and change the morning bus, the afternoon shopping walk and the evening festival. Each scene plays once and waits. Select a time, then switch between **Before** and **After** to compare the same instant. [Itinerary and assumptions](docs/cinema.md#resident-day)

![An afternoon walk to the shops](docs/images/resident-day.jpg)

**Festival mission** — [Jamsil](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/guide/mission) · [Shinjuku](https://city.atrn.ai/?lang=en#lab/7/12/tyo/cinema/studio/guide/mission) · [Midtown](https://city.atrn.ai/?lang=en#lab/7/12/nyc/cinema/studio/guide/mission) · [Marina Bay](https://city.atrn.ai/?lang=en#lab/7/12/sin/cinema/studio/guide/mission)

Choose **Add a canopy** and **Arrive over 60 min** to meet both goals. Toggle **Before** and **My plan** to compare the same view. Open **See the crossing** to watch vehicles and pedestrians take turns. Each district has illustrative architecture and shop signs. [Map inputs and assumptions](docs/cinema.md#festival-mission)

[![Festival mission on an illustrative Shinjuku street at night](docs/images/mission.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/tyo/cinema/studio/guide/mission)

[**Shade walk ▶**](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/guide) · Follow a commute in Jamsil. Switch between **Before** and **After** to see how much time in direct sun changes along the same walk. Finish by comparing district proposals within a budget. [Street illustration and assumptions](docs/cinema.md#city-walk)

![An illustrative street section from a resident’s viewpoint](docs/images/city-walk.jpg)

| District guides | Try a change |
| --- | --- |
| [Heat](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/guide/heat) | Vary the canopy radius and locate newly shaded paths. |
| [Flood](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/guide/flood) | Choose rainfall and compare the depth gauge and paths after adding a tank. |
| [Bus routes](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/guide/bus) | Swap stop patterns and compare access gained and lost. |
| [Crowds](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/guide/crowd) | Spread 3,000 arrivals over time and inspect the busiest segment. |

[![Illustrative street before staggered arrivals](docs/images/arrival.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/guide/crowd)

Street scenes are illustrative. [Model and limitations](docs/cinema.md#district-guides)

| Try it | What to look for |
| --- | --- |
| [Downtown Dubai](https://city.atrn.ai/?lang=en#dubai) | Drag the photo comparison across the fountain rings. |
| [Marina Bay](https://city.atrn.ai/?lang=en#lab/7/12/sin/photo) | Follow the waterfront into 3D. Save a landscape or portrait flight in a browser with WebCodecs. |
| [Nob Hill](https://city.atrn.ai/?lang=en#lab/7/22/sf/relief) | Fly over a terrain mesh in San Francisco. |
| [Jamsil](https://city.atrn.ai/?lang=en#lab/18/12/sel) | Move the divider to inspect a proposed building from a window in Seoul. |
| [Choose another area](https://city.atrn.ai/?lang=en#atlas) | Build a district from a map or import an OSM extract. |

![Singapore photograph, transition to 3D, San Francisco, Seoul and the return to Marina Bay](docs/images/showcase.jpg)

*Frames from the 20-second film. Singapore photo by [ToNameOrNotToName](https://commons.wikimedia.org/wiki/File:Marina-bay-sands-wikipedia.jpg), CC0, cropped and composited. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. OpenFreeMap · © OpenMapTiles · [Terrain credits](docs/regions.md#terrain-flights).*

[Compare policies in Seoul](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio) · **Equity** shows where paths lack nearby services. **Rank** weighs shade and flood reduction against a shared point budget. Save editable plans under **Files** or download a two-plan consultation with **Poll ↓**. [Methods and limits](docs/cinema.md#district-review)

Choose a district on the home screen to see bus stops near both shops and public amenities. In Policy studio, open **District**, **Replay** a plan or import local poll results under **Feedback**. [Coverage and data sources](docs/cinema.md#district-links-and-replay)

[City day](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio) · Choose **City day** to follow bus corridors and compare residential access, midday shopping and event flows. [Model limits](docs/cinema.md#city-day)

[Compare path coverage before and after moving a bus stop in Midtown. Mint adds coverage and red shows losses.](https://city.atrn.ai/?lang=en#lab/7/12/nyc/cinema/studio/move) · [Model](docs/cinema.md#map-edits)

[![Compare path coverage before and after moving a bus stop in Midtown. Mint adds coverage and red shows losses.](docs/images/stop-comparison.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/nyc/cinema/studio/move)

[**Combine policies in Jamsil**](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/mix) · Place several facilities and explore gold paths to see which gains overlap. Compare district spending and coverage, then record a short film. [Model](docs/cinema.md#combined-policies)

[![Combine policies in Jamsil](docs/images/portfolio.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/mix)

[**Compare policy recommendations**](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/mix/compare) · Set a point budget, explore overlapping service and weather gaps, and compare efficiency, equity and safety plans. Gold paths improve under both plans. Choose one to edit or record a briefing. [Model](docs/cinema.md#comparing-recommendations)

[![Compare policy recommendations](docs/images/alternatives.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio/mix/compare)

## Which part of a street can a camera miss?

Use the [camera study](docs/camera-study.md) to compare a moving drone with a rotating camera. Select a vehicle in a Chicago recording, inspect the interval beneath a ramp and test a new viewing angle. The paired build also includes Songdo drone footage paired with 54 vehicle tracks, Shibuya footage, measured vehicle paths in Frick and four city layouts for simulated placements. The standard build can export a map and inspect an imported coverage snapshot.

At the **MUTC bus stop**, follow a bus from the drone and switch to a camera under the shelter. The paired build aligns [three recordings and a 3D survey](docs/camera-study.md#credits-for-adapted-material) at the same stop.

At **Tallinn · 4 floors**, compare simulated visibility on four levels of a real [TalTech building](docs/camera-study.md#from-city-cameras-to-indoor-visibility). The paired study opens the same instant and camera orientation in the corridor view.

## Kitakyushu · following pedestrians and campus energy in 3D

At Kokura Station, look west and east at the same survey point at 09:00 and 17:00. At Hibikino, select a campus building and compare its cooling load at 14:00 on two summer days.

| [Kokura · pedestrian flow](https://labs.atrn.ai/demo/city/kitakyushu/?lang=en&area=center&place=6&date=2025-11-04&hour=9) | [Hibikino · thermal load](https://labs.atrn.ai/demo/city/kitakyushu/?lang=en&area=campus&place=1&date=2018-07-18&hour=14) |
| --- | --- |
| [![Kokura · pedestrian flow](experiments/kitakyushu/center-en.jpg)](https://labs.atrn.ai/demo/city/kitakyushu/?lang=en&area=center&place=6&date=2025-11-04&hour=9) | [![Hibikino · thermal load](experiments/kitakyushu/campus-en.jpg)](https://labs.atrn.ai/demo/city/kitakyushu/?lang=en&area=campus&place=1&date=2018-07-18&hour=14) |

The 2025 pedestrian counts and 2018 thermal loads are separate records. The PLATEAU map uses approximate site matches. A missing observation stays blank. [Data, sources and offline build](experiments/kitakyushu/README.md) · [日本語](https://labs.atrn.ai/demo/city/kitakyushu/?lang=ja)

## Compare effects across priority cells

Open the standalone build at `index.html?lang=en#lab/7/12/sel/citizen/manage`. Select an option and expand **Compare effects across priority cells**. Each cell receives its own simulated placement. The reduction in overlapping risk length divided by total sampled path length gives the change in percentage points. The range uses unrounded reductions from eligible cells only. Negative values indicate worsening. Select a row to inspect it on the map. Results describe modeled paths, not measured population outcomes.

Run `python tools/test_cell_spread.py` after building with Playwright Chromium installed.

## [District operations and inspections](https://city.atrn.ai/?role=desk&scale=100)

Search for `C-48-L200` to move from the district overview to an individual asset. The operating state is synthetic and independent of the city backdrop.

This interactive example uses simulated operations. It sends no commands to building equipment. · 단지 운영과 현장 점검

[![District operations and inspections](docs/campus.jpg)](https://city.atrn.ai/?role=desk&scale=100)

## Compare alternatives in a cell · V161

Select a ranked cell under Overview and choose one facility. Switch between **Before** and **After** to inspect the bold path overlay. A white dot marks the proposed facility. **Reset** clears the preview and restores the map view. Changing cells clears the trial. Each alternative uses the original inputs and ranking independently.

- The stop and canopy use the affected sample covering the longest target length within 150 m and 6 m respectively. A single stop can cover an entire 50 m cell by construction. Service frequency, crossings and physical feasibility are outside the model.
- A 500 m³ tank is added to the eligible terrain cell with the longest affected path length. The same rainfall simulation is rerun. Compare peak modeled depth on the selected walking samples separately from length at or above threshold.
- Totals cover the selected cell only. Missing data, no matching paths and no eligible installation are distinct outcomes. This is a scenario comparison, unsuitable for safety decisions.

Run `.venv/bin/python tools/test_cell_trial.py` against the local studio to check three alternatives in each of the top three cells across four districts.

## Screening map tour · V160

Choose **Overview → Path screening → Tour** to visit up to three ranked cells. The yellow marker shows the destination. The evidence panel follows the selected cell and lists path lengths for each condition. **Reduce motion** follows your device preference and can be toggled in the panel to jump between cells without animation.

Press **Stop** or Escape to hold the view. Manual map controls and switching away from the page also stop the tour. **Return** restores the original center, zoom and selected evidence. Restarting begins at the first ranked cell. This plan view illustrates modeled scenarios. No field measurements are implied.

With the local studio running, use `.venv/bin/python tools/test_screening.py` to check mobile movement, evidence, stopping and restoration in all four districts.

## Walking path screening · V159

Open Overview and select a ranked cell to zoom in. Method and inputs lists local date and time, rainfall and intervention counts. The tests cover transit beyond 150 m straight-line, sun exposure outside building and trial canopy shade, and modeled peak depth at or above threshold. These compare separate scenarios on the same path samples. They do not predict simultaneous events, personal risk or evacuation safety.

Exclude 50 m cells with under 20 m of paths or a sample within 150 m of the map edge. Round each sample length to millimetres. Rank by length meeting at least two conditions, then length meeting any condition, then ascending cell ID. Each sample counts once per aggregate. Missing indicators display a dash.

Open `?lang=en#lab/7/12/sel/citizen` locally. At 14:00 local time on 2026-07-15 with 60 mm/h for two hours, a 10 cm threshold and no interventions, Jamsil cell #192 ranks first with 187.0 m of overlap. Run `npm test` and, with the studio running, `.venv/bin/python tools/test_diagnosis.py` to check repeated results across four districts.

## [Policy studio](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio) · V89–93

Spend the same trial budget on canopies or a mix of trees and rain storage. Drag markers to test a different layout, compare access and export a proposal. [Methods and controls](docs/cinema.md)

[![Policy studio](docs/images/policy-studio.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/studio)

## Policy experiments in miniature · V84–88

[Plant trees](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/trees) · [Canopies](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/shade) · [Storage](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/flood) · [Event closure](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/event)

Tap a ring to inspect a site. Compare both scenarios at the same time, then change the number of facilities. [Assumptions and controls](docs/cinema.md)

| Plant trees | Storage |
| --- | --- |
| [![Plant trees](docs/images/policy-trees.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/trees) | [![Storage](docs/images/policy-water.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/flood) |

## One district, three perspectives · V79–83

[Scale model](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/model) · [Architectural wash](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/street/wash) · [Night walk](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/street/night)

[![One district, three perspectives](docs/images/city-styles.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/model)

Orbit a miniature district, step into a watercolor street or follow the lights after dark. Use Copy link to revisit your camera position. [Controls and lighting](docs/cinema.md)

## Street scenes · V74–78

Explore five blocks in each of four districts. Toggle Print style without moving the camera. Traffic and pedestrians are illustrative. [How it works](docs/cinema.md)

| [Natural](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/street) | [Print](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/print) |
| --- | --- |
| [![Natural](docs/images/street-natural.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/street) | [![Print](docs/images/street-print.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/print) |

## 3D civic simulations · V69–73

Follow transit corridors and 5, 10 and 15 minute walks. Compare an event closure, canopy placement or rainwater storage from the same camera. The dots represent simulated movement. [Controls and assumptions](docs/cinema.md)

[![Jamsil · 3D](docs/images/civic-flight.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/sky)

[![Jamsil · 3D civic simulations](docs/images/civic-motion.jpg)](https://city.atrn.ai/?lang=en#lab/7/12/sel/cinema/event)

## Explore a neighborhood

[Discover places](https://city.atrn.ai/?lang=en#lab/7/12/sel/local), [inspect transit](https://city.atrn.ai/?lang=en#lab/7/12/sel/local/transit), [compare walking times](https://city.atrn.ai/?lang=en#lab/7/12/sel/local/walk) or [test an event closure](https://city.atrn.ai/?lang=en#lab/7/12/sel/local/events). Select a trial meeting point, check which facilities are within walking distance and test how concentrating arrivals changes pedestrian flow. Four sample districts use bundled OSM snapshots and example event schedules. [Data, assumptions and limitations](docs/neighborhood.md)

![Transit routes and potential transfers](docs/images/neighborhood-routes.jpg)

## Start with a district

Choose Jamsil, Shinjuku, Midtown or Marina Bay on the landing page. The background previews the Dubai flight. Select a perspective to open your district map.

| Perspective | Review | Try next |
| --- | --- | --- |
| [Citizen](https://city.atrn.ai/?lang=en#lab/7/12/sel/citizen) | Paths beyond 150 m from mapped transit points | Inspect gaps and compare amenities |
| [Planning](https://city.atrn.ai/?lang=en#lab/7/12/sel/planner) | Paths exposed to direct sun at the selected time | Add a canopy and compare walks |
| [Emergency](https://city.atrn.ai/?lang=en#lab/7/12/sel/response) | Paths meeting a simulated flood threshold | Inspect detours and test drainage |

<img src="docs/images/district-mobile.jpg" alt="District overview with transit access on a mobile screen" width="290">

Each indicator uses the same total sampled path length. They overlap. The highlighted quadrant has the greatest affected length. Return to **Overview** to inspect trial measures within a district. Policy trials placed on the map stay in the address after a reload. Changing districts resets the trial. The dashboard covers the four sample areas only. Run `python tools/test_brief.py` with the local studio running for browser checks.

## When did nearby gauges differ most?

[Singapore rainfall replay](experiments/rain/README.md) follows 91 gauges on 10 December 2026. Choose two stations and jump to their widest cumulative gap on the timeline. The map and both curves move together. Kranji Reservoir led Kranji Road by 26.0 mm at 14:15 Singapore time. Switch to the five-minute map to replay local increases and decreases and compare both gauges at each step.

<img src="docs/images/rain-pulse.png" width="1100" alt="Kranji Reservoir and Kranji Road at the same five-minute rainfall interval">

## Which paths could flood?

[Try a rain scenario in Jamsil](https://city.atrn.ai/?lang=en#lab/7/12/sel/flood). Change rainfall, inspect a detour to a trial assembly point and compare the effects of pumps and storage. Four districts include terrain and walking networks. This simplified experiment excludes actual sewer networks and verified shelters. Do not use it for flood forecasting or evacuation. [Methods and limitations](docs/flood.md)

![Simulated rainfall and walking access in Jamsil](docs/images/flood-access.jpg)

## Compare walks in the sun

[Pick two points in Jamsil](https://city.atrn.ai/?lang=en#lab/7/12/sel/heat) to compare walking distance and direct sunlight. Try adding a canopy under **Policy**, then return to **Shade route** under **Heat**.

![Two walking routes near Lotte World Tower](docs/images/heat-walk.jpg)

Four sample districts include daily sunlight, satellite surface temperature and vegetation. Optional forecasts send the district center and IP to MET Norway. Cooling coverage uses one reference building each in Seoul and Tokyo. Opening and access are unverified. [Methods and limitations](docs/heat.md)

## Plan shade and access

[Explore Jamsil](https://city.atrn.ai/?lang=en#lab/7/12/sel/civic) or [add a trial cooling center](https://city.atrn.ai/?lang=en#lab/7/12/sel/policy). Compare before and after, then print a PDF or export grid data. Four offline districts include 534 facility records. Results measure sampled path length. Weather and event settings are hypothetical. [Methods and limits](docs/civic.md)

![Jamsil shade and cooling center proposal](docs/images/civic-plan.jpg)

## How would a new building change the view?

1. [Try Jamsil in Seoul](https://city.atrn.ai/?lang=en#lab/18/12/sel). Drag the divider, change floors and adjust the proposed height.
2. Compare horizontal openness and direct sunlight. Open the report to print or save a PDF. The proposal is hypothetical. Results are illustrative estimates.
3. [Choose a district](https://city.atrn.ai/?lang=en#atlas), generate the scene and use **Compare views · Save PDF** to try your own area.

![Before and after a hypothetical development in Seoul](docs/images/jamsil-en.jpg)

[Save a Seoul flight](https://city.atrn.ai/?lang=en#lab/7/0/sel/flight) · [Extract a Dubai wall](https://city.atrn.ai/?lang=en#views) · [CityJSON sample and supported geometry](docs/building-models.md)

## Dubai from the hotel window

[Open Dubai](https://city.atrn.ai/?lang=en#dubai) to compare the photograph with the model. The flight descends toward the lake and climbs past the Burj Khalifa. Projecting balconies and canopies on selected buildings, reflections, moving foliage, vehicles and pedestrians are illustrative. Walkers follow estimated road edges even where sidewalks are unmapped.

![Six frames from the Dubai flight](docs/images/dubai-flight.jpg)

*Photo © [7777777kz](https://commons.wikimedia.org/wiki/File:Dubai,_view_from_The_Hotel_Address_-_panoramio_-_7777777kz_(1).jpg), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), cropped and projected. Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.*

## Compare city skylines across photographs

[Try Marina Bay](https://city.atrn.ai/?lang=en#lab/7/12/sin/views) or open 2–4 overlapping daytime JPEGs in a regional scene. Inspect projected walls, compare roof outlines and download the evidence as JSON. Regional processing stays in your browser. Height trials are temporary. See the [sample results and limitations](docs/benchmark.md).

![Marina Bay with two projected photographs](docs/images/marina-views.jpg)

## Project two photographs onto the city

[Open the Dubai pair](https://city.atrn.ai/?lang=en#views). Select **Source colors** to see which photograph supplies each wall. Choose A or B to switch cameras, play the move between them or lower the wall projection slider to compare with the original model.

[![Dubai façades colored by source photograph](docs/images/multiview.jpg)](https://city.atrn.ai/?lang=en#views)

*Dubai [A](https://commons.wikimedia.org/wiki/File:Dubai,_view_from_The_Hotel_Address_-_panoramio_-_7777777kz.jpg) + [B](https://commons.wikimedia.org/wiki/File:Dubai,_view_from_The_Hotel_Address_-_panoramio_-_7777777kz_%281%29.jpg) © 7777777kz, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), resized and projected. Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.*

The [local studio](#local-studio) accepts two to four overlapping views within the Dubai reference area. The hosted example uses two public photos from the same hotel. One is also a calibration reference. The median two-way error of 1.59 px across 1,322 matches describes agreement in this scene. Different construction dates and imperfect map geometry can produce visible artifacts. [How the checks and wall selection work](docs/multiview.md).

## Refine a camera and check the result

[Open the Dubai comparison](https://city.atrn.ai/?lang=en#alignment). Switch between **Before** and **After** on the same photo, move the 3D slider, then select **Fly refined view**. The local studio adjusts position, orientation, field of view and one radial lens coefficient. The demo includes the result for a public photograph.

[![Before and after camera calibration with the map mesh over the hotel photograph](docs/images/alignment-refined.jpg)](https://city.atrn.ai/?lang=en#alignment)

*Photo © [7777777kz](https://commons.wikimedia.org/wiki/File:Dubai,_view_from_The_Hotel_Address_-_panoramio_-_7777777kz_%281%29.jpg), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), resized and composited. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.*

On the same 251 reserved matches, median error fell from **3.97 to 2.01 px**. The number within 5 px rose from 201 to 227. Large mismatches remain, with raw RMSE of 121.77 px. Only nine of the 16 reserved cells contain observations. These checks guide acceptance on one image. They cannot establish real-world location accuracy.

Select a point or switch to grid medians to see where a fit breaks down. **Manual** lets you mark the same corner on both views. The JSON export includes the before and after summaries for automatic checks. [Compare the Singapore skyline](https://city.atrn.ai/?lang=en#lab/7/12/sin/verify) · [Acceptance criteria and limitations](docs/alignment.md).

## Find a building and compare floors

1. [Find a building](https://city.atrn.ai/?lang=en#places) by name, mapped address, feature ID or latitude and longitude. Try `262 5th Avenue`, `Jamsil Lotte Castle Gold` or `37.51437, 127.10061`. This local index covers the six districts and the current custom area. Street addresses are incomplete. Place labels on vector maps show nearby building centers with a distance.
2. Choose **Views**, set a floor, compass direction and lighting, then open **Saved views** to name and save the window view. Saving from **Floors** also preserves the proposal, date, time and filters. Saved custom views include a copy of the map in the browser's IndexedDB. Photos and IFC files are excluded. Clearing site data removes saved views.
3. [Open the Jamsil example](https://city.atrn.ai/?lang=en#lab/18/12/sel), adjust the proposed height, then choose **View & sunlight report · PDF**. Use **Print / Save PDF** and select PDF as the destination. The A4 summary compares two renders from one camera. The following pages list every floor, retaining the same thresholds as the CSV.

| Local search | Before and after |
| --- | --- |
| [![Search mapped addresses in New York](docs/images/find-nyc.jpg)](https://city.atrn.ai/?lang=en#places) | [![Jamsil view and sunlight analysis](docs/images/study-en.jpg)](https://city.atrn.ai/?lang=en#lab/18/12/sel) |

On December 21, 2026 in the example model, the 22nd-floor southeast view loses 19 percentage points of horizontal openness and 30 minutes of direct sunlight. The 100 m proposal overlaps three existing shapes, all retained. These results describe the simulated scenario. [Methods and coverage](docs/regions.md#search-and-saved-areas)

<a id="web-hq"></a>

## Full-resolution loading in V161

[Explore Seoul](https://city.atrn.ai/?lang=en#lab/7/12/sel/citizen) without downloading the Dubai ground texture. [Start the Dubai flight](https://city.atrn.ai/?lang=en#dubai) to load the source photograph immediately. On the home screen, the photo downloads when you start the tour or open a comparison. The first photo action can take a moment. If the transfer fails, select **Retry**.

The web build moves five large JPEGs into content-hashed files. All 16 JPEGs match the offline build byte for byte. No resizing or recompression is involved.

| Hosted home page | Before | V161 web build |
| --- | ---: | ---: |
| Initial transfer | 9.83 MB | 6.12 MB |
| Desktop, 1440 × 900 | 1.08 s | 0.63 s |
| Mobile emulation, 390 × 844 | 1.08 s | 0.65 s |

Times are medians of five cold visits per configuration in Chrome on the same Mac mini, measured from navigation to the second animation frame after `city:ready`. Mobile used touch emulation. Network and device speed affect these results.

From the repository root with Node.js 22+ and Python 3, build both versions, check the images and serve the web directory locally.

```sh
npm ci
npm run build
npm run build -- --web-hq
node tools/check_web_hq.mjs
python3 -m http.server 8347 --bind 127.0.0.1 --directory output/V161-HQ/web
```

Open [the local demo](http://127.0.0.1:8347/). Deploy the entire web directory, keeping `assets/` beside `index.html`. For offline use, open the self-contained `index.html` in the repository root.

The MIT license covers original code. See the [data and image terms](docs/notices/README.md) for other materials.

## Run locally

Use Node.js 22 or later. No API key is required.

```sh
npm ci
npm run build
npm test
```

Open the generated `index.html`. Choose English, Korean or Japanese at the top of the screen. The building studies and the photo flight keep the current viewpoint and playback position when the language changes. Hosted links can specify `?lang=en`, `?lang=ko` or `?lang=ja` before the scene fragment.

## Build a district

Select **Build from map**, pan or enter coordinates, then choose 400, 800 or 1,200 metres and **Build a 3D city**. Check the UTC offset near time zone boundaries. The browser fetches the study area first and waits up to two more seconds for optional skyline tiles. Sparse, missing or unavailable map data can prevent generation. The latest unsaved custom area stays in the current browser tab.

| Select a district | Inspect a floor |
| --- | --- |
| ![Map selection](docs/images/map-picker.jpg) | ![View from The Address](docs/images/city-lab.jpg) |

The map uses OpenStreetMap images, [OpenFreeMap](https://openfreemap.org/) vector tiles and optional Mapzen terrain tiles. If vector data fails, the selected bounds go to Overpass. Local OSM XML import also works offline. See [coverage, limits and data preparation](docs/regions.md).

## What the model can tell you

A photograph supplies a starting view. Buildings come from map geometry, with estimated heights where necessary. Façades, lights, traffic and distant buildings are illustrative. See [photo alignment](docs/registration.md) for camera assumptions and rejection cases.

In **City lab**, select a building, floor and direction. Compare visibility, direct sunlight and the effect of a proposed building. Export an analysis as JSON or a floor profile as CSV. Analysis uses a flat datum and simplified obstructions. Terrain applies to flights only. The IFC example depicts a fictional research lab. Cooling demand uses synthetic inputs. Treat the results as exploratory simulations.

## Local studio

For the Dubai feature matcher and IFC conversion, build the page first and run the loopback service with Python 3.12.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python tools/studio.py
```

Open [the studio](http://127.0.0.1:8358/) and select **Open photo** to try the hotel example. Photo and IFC files are processed locally. Use trusted inputs. For static hosting, serve only the generated HTML and keep the Python process on loopback. To request exclusion from search results, build with `npm run build -- --noindex`. This does not restrict access to the page.

## Reproduce the film

After building, install the Python requirements above, Playwright with Chromium, and FFmpeg. The capture scripts use Chromium with Metal on macOS. Run these commands from the repository root.

```sh
.venv/bin/python -m pip install playwright
.venv/bin/python -m playwright install chromium
mkdir -p .cache
.venv/bin/python tools/score.py
.venv/bin/python tools/showcase.py wide
.venv/bin/python tools/showcase.py tall
```

The two files in `output/` contain 480 frames at 24 fps and an original synthesized score. To regenerate the three home thumbnails, run `tools/posters.py` with the same Python environment and rebuild.

For the Dubai hotel flight, run these commands after synthesizing the score. Landscape uses a second hotel photograph and portrait uses the default plate. The calibrated renderer stops if the candidate fails validation.

```sh
.venv/bin/python tools/reel.py wide calibrated
.venv/bin/python tools/master.py wide calibrated
.venv/bin/python tools/reel.py tall
.venv/bin/python tools/master.py tall
```

The results are `output/Dubai-V43-calibrated-wide.mp4` and `output/Dubai-V43-tall.mp4`.

## License

The original project code is covered by the [MIT License](LICENSE). The OSM-derived databases are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Photos, terrain, fonts and third-party packages retain their own terms. See [source, attribution and redistribution notices](docs/notices/README.md).
