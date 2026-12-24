# Civic Lab

[Explore Jamsil](https://city.atrn.ai/?lang=en#lab/7/12/sel/civic) or [try a policy](https://city.atrn.ai/?lang=en#lab/7/12/sel/policy). Select another district in the header. Use the 2D view to inspect places, zoom and position a proposal. Use 3D to see the sun direction and surrounding buildings. The numbered markers are schematic. In the policy view the placed sites, date and hour stay in the address after a reload. Switching districts starts a fresh session. Save JSON before leaving.

## Data

The [bundled layer](../data/civic.json) is derived from OpenStreetMap, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. The extracts were archived on 18 December 2026. This date describes the local snapshot. Individual features can be older. Opening times, facility capacity and current conditions are unknown.

| Area | Facility records | Outdoor segments |
| --- | ---: | ---: |
| Seoul · Jamsil | 87 | 436 |
| Tokyo · Shinjuku | 170 | 1,691 |
| New York · Midtown | 202 | 1,304 |
| Singapore · Marina Bay | 75 | 828 |

Point records and approximate centers of mapped ways may describe different parts of the same facility. Transit includes bus stops and subway entrances. Amenities include benches, toilets, drinking water, shelters and bike rental. Other categories cover parks and recreation, health, education and commerce. Display filters do not change the analysis. A missing record does not establish a missing service.

## Method

1. Split eligible footways, paths, pedestrian streets and steps into equal segments of at most four metres. Exclude explicitly private, indoor, covered, elevated or underground segments and omit midpoints inside modeled buildings at 1.5 m. Weight each midpoint by segment length.
2. Cast a ray toward the modeled sun at each midpoint using local time. Only mapped building geometry contributes to the baseline. Unmapped structures, trees, height errors and terrain can change results. Nighttime solar exposure is unavailable. Weather and outdoor event settings are illustrative scenarios. Rain uses an assumed canopy footprint and retains clear-sky geometry. No live data, heat stress, flooding or visitor counts are modeled.
3. Group results into 50 m cells. Cells with no sampled paths are blank. Colored cells indicate less than 40%, 40–70% or more than 70% covered length. Edge dots flag samples within 150 m of the map limit. The focus cell maximizes uncovered length among interior cells with at least 20 m of samples. This screens for service gaps without estimating demographic vulnerability.
4. Compare baseline and proposal. A canopy covers a six-metre radius and a trial cooling center covers a 150 m radius. The latter reports total trial reach. Existing cooling centers are unknown. Straight-line reach ignores crossings, barriers, opening hours and capacity. Overlaps count once per metric. Suggestion searches a deterministic subset of uncovered path samples for the largest marginal length. Nearby paths, including parallel paths, may contribute. Check land use, physical access and engineering feasibility separately.
5. In the Jamsil example on 2026-07-15 at 14:00 local time, one suggested canopy raises covered length from 655.44 to 683.88 m out of 8,018.88 m. One suggested cooling center reaches 1,802.97 m. Rounding occurs after aggregation.

## Reproduce

The shipped snapshot works offline. For a refresh, obtain the four matching [OSM XML extracts](regions.md) in the project cache and run `python tools/civic_data.py`. Update the snapshot date and examples when upstream data changes. Run `npm test`, build and start the local studio, then run `python tools/test_civic.py` with Playwright, Pillow and Chromium available. The PDF uses the browser print dialog.
