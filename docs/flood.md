# Rainfall and walking access

[Seoul](https://city.atrn.ai/?lang=en#lab/7/12/sel/flood) · [Tokyo](https://city.atrn.ai/?lang=en#lab/7/12/tyo/flood) · [New York](https://city.atrn.ai/?lang=en#lab/7/12/nyc/flood) · [Singapore](https://city.atrn.ai/?lang=en#lab/7/12/sin/flood)

**Exploratory simulation only.** Do not use this model to predict flooding, plan evacuation or size drainage works. No water levels or routes have been validated against observed events.

1. **Relief** shows height relative to the lowest land cell. Tap to inspect a cell. [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) are smoothed and resampled at approximately 32 m intervals. Surface artifacts from buildings can dominate subtle gradients. OpenStreetMap water polygons mask cell centers.
2. **Rain** applies a constant rate for one to three hours. A fixed 80% of rainfall enters the grid as runoff. Each minute the model subtracts trial pumping and storage, then transfers water simultaneously to the four neighbors. Each downhill transfer is 20% of the smaller of available depth and positive surface head difference, multiplied by cell area. Outside edges and mapped water act as free outlets. Peak depth is the maximum after each step. This simplified redistribution omits actual sewers, tides, river flooding, upstream inflows, infiltration changes, structures and underground passages.
3. **Access** compares a shortest path with a route excluding nodes and path segments that meet the selected peak-depth threshold. These depths may occur at different times. The threshold is a scenario parameter with no safety interpretation. The trial assembly point B is a graph node, with no verified shelter status or capacity. Select A or B and tap near a path to move it. The example favors visible detours. Lost access counts nodes originally reachable from B that become unreachable, without estimating population. The mapped network is incomplete. Affected length counts individual path samples, so one wet sample can exclude a longer routing segment.

![Trial drainage and storage](images/flood-proposal.jpg)

4. **Measures** supports up to eight cells. P removes up to 300 m³/h and S retains up to 500 m³ per event. Suggestions rank unused cells by affected path length without evaluating construction feasibility. Compare the before and after maps under identical rainfall. The proposal persists across steps until undone or the district reloads. JSON coordinates are metres east and south of the district center.

Run `node tools/drainage.mjs` with FFmpeg and network access to refresh the bundled grids. See [terrain attribution](regions.md). Run `npm test` to verify water balance, capacity limits, water masks and routing. With the studio running, `python tools/test_flood.py` exercises the browser controls and exports.
