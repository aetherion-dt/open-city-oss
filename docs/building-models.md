# Local building models and photo cutouts

Open **Cities → Open local .osm or CityJSON**. Try the Seoul sample or choose a file and enter the local UTC offset. Results stay in the tab. Only use data you have permission to process.

## Geographic CityJSON subset

The [Jamsil sample](../data/jamsil.city.json) is derived from the bundled OpenStreetMap extract, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Run `node tools/seoul_model.mjs` to regenerate it. The 27 selected buildings have explicit height tags and a common base. Those tags are not independent survey observations.

- File limit 16 MB, extent up to 2.4 km. Use a geographic CRS84h reference, longitude and latitude in degrees and vertical coordinates in metres. Projected coordinates require conversion before import.
- The reader accepts the first supported Solid, MultiSurface or CompositeSurface per Building or BuildingPart. Supply a flat base, simple exterior rings, at least two usable buildings and a common vertical datum. Interior rings, terrain and detailed roof meshes are unsupported. Complexes with redundant parent and part geometry can overlap.
- Open City extrudes the lowest face to the maximum elevation relative to the dataset minimum. Sloping roofs, overhangs and basements may distort results. The floor view lists the height source. Floor counts can be estimates even with a known height. The analysis JSON retains the original object ID.
- Extra fins and crown bands on Lotte World Tower and Burj Khalifa follow mapped segments. They are illustrative and excluded from analysis.

## Extract visible walls

Open [Dubai](https://city.atrn.ai/?lang=en#views) or [Marina Bay](https://city.atrn.ai/?lang=en#lab/7/12/sin/views), select a building and choose **Extract wall**. Inspect the preview, switch parts in the selector and save the PNG and source JSON together. In Dubai the default is the mapped Burj Khalifa base.

The cutout uses camera projection, depth and wall orientation to mask pixels in the source image. The image keeps perspective. Missing buildings, occlusion by trees, camera errors and differences between map and photo dates can include unrelated pixels. Inspect every crop. Keep the [photo credits and licence](notices/README.md) with exported images and identify the crop and reprojection when sharing. A private photo may include identifiable people or locations.

Run `npm test` for format checks. With the studio running, `python tools/test_actions.py` exercises the tour exit, report, wall download, CityJSON import and mobile video controls.
