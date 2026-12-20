# Urban heat and walk comparisons

[Seoul](https://city.atrn.ai/?lang=en#lab/7/12/sel/heat) · [Tokyo](https://city.atrn.ai/?lang=en#lab/7/12/tyo/heat) · [New York](https://city.atrn.ai/?lang=en#lab/7/12/nyc/heat) · [Singapore](https://city.atrn.ai/?lang=en#lab/7/12/sin/heat)

Select A and B near mapped path nodes, or use the example. The example searches a subset of starting points for an illustrative reduction. It does not measure typical savings. Change the local date or hour to compare the same endpoints. Add canopies in Policy lab and reopen Shade route to compare with the baseline. Export JSON to retain the calculation in heatStudy.

- A path is sampled at intervals up to 4 m. Routing uses complete segments with shared OpenStreetMap nodes. The shortest path minimizes distance. Shade priority minimizes distance plus three times sunlit distance. Distances are rounded independently for display. The network is partial and may include stairs or inaccessible passages. This is a planning exercise, unsuitable for navigation.
- Daily exposure sums half-hour samples of clear-sky direct sun at 1.5 m, weighted by path length. Trial canopies block sun within 6 m all day. Estimated building heights, missing trees and simplified geometry affect results.
- Cooling gaps highlight paths with at least six hours of sun outside a 150 m radius of a reference building or trial center. The thresholds are exploratory. Seoul uses Songpa district office under the [2025 district office plan](https://news.seoul.go.kr/safe/archives/516679). Tokyo uses the [Shinjuku listing](https://www.city.shinjuku.lg.jp/kankyo/cooling.shelter_35to5.html) for the metropolitan government building. Each uses a single building center. Hours, vertical access, capacity, population and actual operation are unknown. Other districts remain unrated.
- Optional [MET Norway](https://api.met.no/) model forecasts provide hourly air temperature and precipitation for the next hour. Requests share the district center and IP with the provider. Selecting a forecast changes solar time only. The simulation excludes clouds. Forecasts older than 12 hours are rejected.

![Jamsil historical land surface temperature](images/heat-lst.jpg)

Each bundled district has one historical USGS Landsat Collection 2 scene. Surface temperature and NDVI use a 30 m sampling grid. Thermal detail is coarser than the grid. Color limits for temperature are local to each scene. Compare values within the same scene. NDVI is a vegetation index. Individual tree dots depend on OSM coverage.

Run `python tools/thermal.py` with rasterio and requests to resample public imagery via Planetary Computer. Scene selection depends on current catalog results. The script masks QA_PIXEL bits 0–5, converts surface temperature to Celsius and computes NDVI from scaled red and near-infrared reflectance. The bundled data records scene IDs and UTC timestamps. Run `npm test` and, with the studio running, `python tools/test_heat.py` for graph, data, forecast and browser checks.
