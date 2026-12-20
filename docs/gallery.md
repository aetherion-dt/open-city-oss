# Open City · rendering and analysis gallery

[Back to Open City](../README.md) · [Sources and terms](notices/README.md)

## From street to skyline · V22

[Choose a district](https://city.atrn.ai/?lang=en#atlas) · [Fly around Marina Bay](https://city.atrn.ai/?lang=en#lab/7/12/sin/photo) · [Climb Nob Hill](https://city.atrn.ai/?lang=en#lab/7/22/sf/relief) · [Source and distribution notices](notices/README.md)

![Three matching views of Seoul, Singapore and San Francisco, V21 on the left and V22 on the right](images/districts-v22.jpg)

**V21 on the left, V22 on the right.** The views show Seoul near Namsan at 4 seconds, Marina Bay at 11.5 seconds and Nob Hill at 13 seconds. To reproduce the Seoul view, choose 37.5493° N, 126.9810° E, an 800 m square and terrain flight. Live map updates can change the result.

The renderer keeps distant neighbourhoods in view with up to 9,600 simplified buildings and an 8 m land-cover grid. Hipped roofs, upper-floor setbacks, materials, trees and reflected light are illustrative. The background is excluded from the analytical model. See [scene data](regions.md) for limitations.

*Maps © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL, via OpenFreeMap and © OpenMapTiles. Elevation courtesy of the U.S. Geological Survey via Mapzen. Marina Bay photo by [ToNameOrNotToName](https://commons.wikimedia.org/wiki/File:Marina-bay-sands-wikipedia.jpg), CC0.*

## Fly over Nob Hill · V21

[Fly over San Francisco](https://city.atrn.ai/?lang=en#lab/7/22/sf/relief) · [Explore the flat study model](https://city.atrn.ai/?lang=en#lab/7/22/sf) · [Choose a different district](https://city.atrn.ai/?lang=en#atlas)

![A flight up Nob Hill from morning light through dusk](images/nob-hill.jpg)

The 1.2 km square contains 2,639 mapped building shapes and about 89 m of relief in the smoothed elevation grid. The flight follows the slope of the streets while roofs stay level. Roof finishes, glazing, benches and markings are illustrative. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL, via OpenFreeMap and © OpenMapTiles. Elevation courtesy of the U.S. Geological Survey via [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/).

For a new area, leave **Fetch terrain for flights** checked to request nearby elevation tiles from AWS. Where supported, choose **Terrain flight** after generation. **Close** returns to the flat model used for analysis and photo matching. A flat scene remains usable if elevation is unavailable. [Coverage, exclusions and offline checks](regions.md#terrain-flights)

The Marina Bay camera now refines yaw, pitch and focal length after the initial match. Run `node tools/check_marina.mjs` with FFmpeg to reproduce the five-feature fit on the bundled photo. The RMS residual fell from 2.04 to 1.29 pixels at 480 px width. This measures the fit to those features. Absolute camera accuracy is unknown.

## Choose a viewpoint and save a flight · V20

[Compare skyline candidates](https://city.atrn.ai/?lang=en#lab/7/12/sin/skyline) · [Fly from the Singapore photo](https://city.atrn.ai/?lang=en#lab/7/12/sin/photo) · [Orbit Jamsil without a photo](https://city.atrn.ai/?lang=en#lab/7/12/sel/flight)

| Candidate review | Rendered flight |
| --- | --- |
| ![Photo edge and projected map skyline](images/skyline-candidates.jpg) | ![Marina Bay from daylight to night](images/photo-flight.jpg) |

*Photo by [ToNameOrNotToName](https://commons.wikimedia.org/wiki/File:Marina-bay-sands-wikipedia.jpg), CC0. Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.*

- **From a photo** · Select a district and open **Start from a photo**. When metadata and the dedicated Marina Bay detector cannot place a photo, the browser compares a clear daytime skyline with projected roofs. Check up to three candidates, adjust height and lens, or mark two roofs. Several places can give similar outlines. The match count describes image samples only.
- **From a map** · Select a building and choose **Fly & save**. The camera planner compares views of the building and adjusts its climb for surrounding geometry. This works in generated districts too.
- **Save** · Select **Save video → Render video → Download**. Each take runs for 18 seconds at 24 fps. Choose landscape or portrait, 720p or 1080p and optional synthesized music. The browser checks for MP4 or WebM support. Keep the tab open while it renders. The output includes visible photo pixels if a photo was used. Review the file before sharing.

See [registration, limitations and export](registration.md) for the camera model and browser requirements.

## Street and waterfront views · V19

[Tokyo in daylight](https://city.atrn.ai/?lang=en#lab/7/12/tyo/day/9/3) · [Marina Bay after dark](https://city.atrn.ai/?lang=en#lab/7/10/sin/night/23/6) · [Seoul at night](https://city.atrn.ai/?lang=en#lab/7/12/sel/night/22/3) · [New York at sunset](https://city.atrn.ai/?lang=en#lab/7/9/nyc/sunset/13/6) · [Dubai Fountain](https://city.atrn.ai/?lang=en#lab/7/508/dxb/night/22/7)

![Three matching cameras in Tokyo, Singapore and Seoul. V18 on the left and V19 on the right.](images/city-light.jpg)

The façade model uses building use and floor counts where available. Cars and their headlights follow sampled road centrelines. Water reflects the scene with ripples that vary with viewing distance. The comparisons use matched floors, directions and lighting. Traffic and waves vary between frames.

In **Views**, select **View from here** and then **Copy view link**. Links restore the preset building, floor, compass direction and lighting on the hosted site. They omit custom districts, photos and manual camera movements.

The materials, lane markings, crossings, traffic and lighting are illustrative. The floor study still uses the underlying map geometry. Use `npm test` to check geometry and `python tools/test_views.py` with the local studio running to check the five viewpoint links.

## Compare a proposed building from every floor

[Open the Jamsil study](https://city.atrn.ai/?lang=en#lab/18/12/sel). Drag the divider to reveal a hypothetical 100 m building from the same camera and time. Pick a floor in the chart or set minimum open view and direct sunlight to jump to the lowest matching floor. **Edit on map** opens the site editor. Adjust the footprint and return with **Compare floors**. This workflow also works in a district generated from the map.

![A 22nd-floor view and a comparison of all 37 floors in Jamsil](images/floor-study.jpg)

- **View** · A point 4 m beyond the façade samples 37 directions across a 90° horizontal arc. The range is 35% of the district width, capped at 250 m. At least 19 rays must stay within the area. Filters use the displayed percentage, rounded to the nearest integer.
- **Sun** · Each 15-minute interval is sampled at its midpoint on the selected local date. The time slider changes the preview. The report covers the full day. Export CSV for one row per floor or JSON for the time series, proposal and thresholds.
- **Limits** · The example adds a volume over three existing map shapes without demolition. It is a hypothetical obstruction. Unknown heights, incomplete coverage, overlapping geometry and the simplified façade position affect results. Weather, terrain, trees and background buildings are excluded from the calculation.

### Street-level detail

Tokyo at the ninth floor and Seoul at the 22nd, with the same camera and sunset in each pair. Left is V17 and right is V18. Recessed windows, rooftop equipment, canopy shadows and distant buildings are procedural.

![Tokyo and Seoul window views before and after the rendering update](images/streetscape.jpg)

## From a photograph to Marina Bay

[Play the 18-second Singapore flight](https://city.atrn.ai/?lang=en#lab/7/12/sin/photo) or choose **Cities → Photo → 3D flight** in the built page. Use **Compare** to slide between the original photograph and the model from the estimated camera. Drag the timeline to revisit the transition.

| Photograph and model | Flight over the bay |
| --- | --- |
| ![A split view of the Marina Bay Sands towers](images/marina-split.jpg) | ![Looking back toward the skyline](images/marina-flight.jpg) |

*Photograph by [ToNameOrNotToName](https://commons.wikimedia.org/wiki/File:Marina-bay-sands-wikipedia.jpg), [CC0](https://creativecommons.org/publicdomain/zero/1.0/), cropped and composited. Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), with [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/).*

For a personal JPEG, select a district, open **Views → Start from a photo**, and choose a file. The browser keeps the photo in memory. It can use three kinds of evidence.

- In the Singapore preset, a frontal daylight view of all three towers and the continuous roof can be fitted to the mapped western shore. The algorithm assumes a camera 4 m above model ground.
- In any district, a JPEG with GPS coordinates inside the selected square and a true-north image direction can seed a level camera 2 m above ground. Without a recorded 35 mm equivalent focal length, the default is 28 mm.
- When automatic matching fails, select two buildings as targets A and B before loading the photograph. Mark their roof centres in order, then specify camera height and equivalent focal length. Both roofs must be above the camera. A unique solution is required.

The camera fit is approximate. Map coverage, inferred heights, lens distortion and differences in construction can shift silhouettes. See [registration and rendering](registration.md) for assumptions, validation and offline video export.
