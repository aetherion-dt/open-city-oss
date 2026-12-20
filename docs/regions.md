# Scene data

All coordinates are WGS84. Distances in the model are metres. East is +X, south is +Z and elevation is +Y. The origin and civil time zone for each preset are stored alongside the scene. The New York offset varies with the selected date. Map selection estimates the time zone from the centre with tz-lookup. Manual overrides and XML offsets stay fixed.

| District | Source bounds in west, south, east, north order | File | Shapes |
| --- | --- | --- | ---: |
| Downtown Dubai | 55.261, 25.185, 55.287, 25.209 | map.json | 2,000 |
| Jamsil | 127.097, 37.509, 127.108, 37.517 | sel.json | 99 |
| Midtown | -73.991, 40.744, -73.980, 40.753 | nyc.json | 1,404 |
| Shinjuku | 139.686, 35.685, 139.697, 35.694 | tyo.json | 1,094 |
| Marina Bay | 103.853, 1.278, 103.863, 1.288 | sin.json | 174 |
| Nob Hill | -122.41982, 37.78741, -122.40618, 37.79819 | sf.json | 2,639 |

The bundled files are sufficient to reproduce the screenshots' geometry. To refresh Jamsil, Midtown, Shinjuku or Marina Bay, put its OSM XML extract under `.cache/` using the file stem above and the extension `.osm`. Use an extract provider appropriate for your traffic. Singapore also requires the complete [Marina Reservoir relation](https://www.openstreetmap.org/relation/9542146) in `.cache/marina.osm`. With the Python environment active, run `python tools/regions.py sel` for Seoul or substitute another stem. Run `npm run build` afterwards. For Dubai, see the [separate preparation pipeline](../README.ko.md#다시-빌드하기).

## Terrain flights

San Francisco uses the live vector tile importer and a bundled elevation grid. Regenerate it with `node tools/hill.mjs` (network and FFmpeg required) followed by `npm run build`. Map updates can change feature numbers. The stored scene works offline. With the studio running, `python tools/test_terrain.py` checks mobile return to the flat model. Add `--online` for a fresh Nob Hill selection.

[Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) supply Terrarium RGB elevation. United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. See the [source credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The bundled snapshot uses NED topobathy. The optional map request sends only zoom 13 tile indices to AWS. It skips local XML, photographs and preset playback. Unsupported or missing source metadata, unavailable tiles and a 7.5 second timeout preserve the flat scene.

The grid uses a 3 by 3 median and a weighted smoothing pass. It covers 2,048 m in 32 m steps and stores decimetres above a local minimum. Source resolution varies. Buildings sit at the interpolated centre height, with a skirt downhill. Outside the grid the terrain tapers to the base plane. The flight uses relative scene heights. Terrain is disabled above 60° absolute latitude, outside 6–360 m of sampled relief, or for a water polygon larger than 3,000 m² in the imported map including its surroundings. Small pools are omitted in terrain mode. Bridges, ground floors, cliffs and tree cover may be inaccurate. Use the flat model for the existing analytical comparisons.

## Live tile pipeline

The browser reads the current TileJSON at `https://tiles.openfreemap.org/planet` and loads zoom 14 tiles with a concurrency limit of three. It tries a 4.1 km context window and reduces the extent to 3.6, 3.0 or 2.25 km to keep the context within nine tiles. Required tiles for the central area take priority. Data at the edges is simplified. The selectable buildings are filtered by the centroid of the outer ring. Building parts can overlap and interior courtyards are omitted. A scene ID identifies a rendered footprint within this session only. Render heights may be inferred by the provider.

`src/tiles.js` decodes Mapbox Vector Tiles, groups outer rings, clips roads and water, rejoins edge fragments and projects shapes into the scene. The background uses oriented boxes with procedural upper floors. Three prominent outlines in each 112 m cell get priority, followed by nearby and large shapes, up to 9,600 total. A 512 by 512 raster records roofs, woodland, grass, streets, bridges and water at 8 m spacing. Each sample denotes a class. Blending and vegetation use that class for illustration. The renderer fades out the perimeter where the available map ends. Background massing, foliage and its visual shadows are excluded from the numerical visibility and solar calculations.

For low rectangular buildings the renderer sometimes places a hip roof within the original footprint and height. A four-sided slope or upper setback is a visual estimate. Floor analysis uses the original extrusions. The Dubai scene retains its own background.

`node tools/backdrop.mjs` refreshes four backgrounds in `data/backdrop.json` and the embedded background in `data/sf.json` using the same source. This step and `python tools/test_online.py` are optional live network operations. The latter requires the local studio and the browser test dependencies. Use `npm test` to exercise fallback and cancellation without a network.

Vector tiles © [OpenMapTiles](https://openmaptiles.org/) via [OpenFreeMap](https://openfreemap.org/), data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

## What the model retains

- The browser imports small OSM XML files with bounds or a user-selected 400, 800 or 1,200 metre square from the tile service. If the tile service is unavailable, Overpass is the secondary source. It reads ways for building outlines, building parts, roads, parks and water. It skips incomplete and oversized features. The selected square filters building centroids. Some roads and shorelines extend beyond it.
- For XML and Overpass scenes, height comes from a metric or feet value, a level count multiplied by 3.4 metres, or a coarse estimate by footprint and use. The data keeps the source category. An outline and its parts can be counted separately. The preset converter handles selected building and water relations, including Seokchon Lake. Live imports omit relations.
- Limits include 3,200 building shapes, 120,000 geometry points and 1,000 vertices per way. Complex areas may need a smaller selection. A custom scene needs at least two buildings. Nearby parts of a landmark may be treated as one target for visibility.
- Time zone, map coverage, building heights and sampling affect visibility and solar estimates. The model does not resolve interior walls, actual room layouts or terrain elevation.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Derived databases are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Observe the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) and request only the data needed for an interactive view.

## Search and saved areas

The browser searches names, alternative spellings, mapped addresses and feature IDs without transmitting the query. The index in `data/places.json` joins OSM ways to the corresponding building shapes, with 747 street or place entries across Dubai, Seoul, Singapore and New York. Multiple parts can share an address. To regenerate the lookup from the matching extracts, place `sel.osm`, `nyc.osm`, `sin.osm`, `tyo.osm` and `center.osm.gz` in `.cache/` and run `python3 tools/places.py`. This derived data is © OpenStreetMap contributors, under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

Imported XML and fallback Overpass data use tags when present. Newly generated vector areas retain up to 2,600 labels. Nearby labels are matched to building centers within 100 m. These associations do not establish occupancy or street addresses. Coordinates use the scene's local projection. The results list displays up to 50 entries.

Saved views are local to the browser origin and profile. Each saved custom view includes its map snapshot, which consumes browser storage. Only save maps you are comfortable retaining on that device. Remove individual entries from Saved views. Printed reports include the location, selected floor and scenario.

The report uses the same floor profile as the CSV. Openness is the share of unobstructed horizontal rays within a 90° field. At least 19 of 37 rays must stay within the analysis area. Direct sun is sampled on the exterior at 15-minute intervals. A dash marks an unavailable value. The rendering includes illustrative scenery outside the measurement area.
