# Camera coverage and moving objects

For a web build, run `node tools/build.mjs --web-hq --camera-engine=../aetherion-edge-vision` from Open City. Serve `output/V161-HQ/web` over HTTP, including the generated `assets/sight-*.json` files. Only the selected recorded region is fetched at startup. Opening a comparison panel loads its own data. The paired offline build embeds the same records.

## Find a scene

In the paired build, **Scenes** groups recordings and measured tracks, virtual camera placements, and related studies. On wide screens the list opens beside the map. Use **Scenes** to hide it or to open it on a smaller screen. **Compare views** opens the corresponding Edge Vision view at the current time when available. **Exit study** returns to the building tools.

## Use one observation twice

A video marker and a moving object in the street scene share one timeline. In the paired build, choose the MUTC bus stop, Songdo, Chicago, Shibuya or Frick in the camera study. A comes from a recorded or reconstructed viewpoint. B is a second view. At MUTC it starts at a recorded street or platform position. The other studies use a virtual B. Pan or zoom B, switch from A to A+B and inspect the change in the visible sample count. Select a video mark or a point on the Frick graph to update the model. Use Follow to keep an object in view and All to return to the study area.

**In view** filters the 3D tracks to the sight lines of active cameras. It counts each track once, including any visible simulated paths. The number is distinct from the share of ground samples in view. Follow and aim are unavailable while the selected track is unobserved in this mode. The filter, clock and selected track are retained when comparing the same observation in the paired viewer.

| Study | Evidence | Limits |
| --- | --- | --- |
| MUTC bus stop · `#lab/7/0/depot/sight` | One UAV and two fixed cameras, 14 s of aligned video and a section of the published 3D survey | Staged scene. The shelter and trees are approximate. Moving a camera changes the model only. |
| Songdo · `#lab/7/12/songdo/sight` | An aerial recording in Incheon, 4,623 vehicle positions and two short pedestrian annotations | R01, the ground camera and tree heights are simulated. The person beyond the tree has a separate ID. |
| Chicago · `#lab/7/12/chicago/sight` | A moving drone view, image marks for four cars, a recovered camera path and elevated road segments | At 9.009 s the selected vehicle has no observation. At 10.81 s the mark with a question mark is a candidate. No identity has been established through the gap. |
| Shibuya · `#lab/7/12/shibuya/sight` | Street recording and ground-plane estimates for a bus and short pedestrian tracks | Track count is not headcount. R01 is a simulated robot. |
| Frick · `#lab/7/12/frick/sight` | Fifteen drone-derived vehicle trajectories over 20 s, with a speed curve computed from positions | The accompanying views are rendered. There is no source movie in this scene. |
| Seoul, Tokyo, New York, Singapore · `sel`, `tyo`, `nyc`, `sin` | A 210 m study area from each city model | Routes, flight and PTZ rigs are examples. These are distinct from the five observation-based studies. |

In the paired Shibuya replay, choose **Compare crowd poses** to inspect the current pedestrian in the same frame. If a vehicle is selected, this opens P01 at 0.7 s. Try the three-person budget, then move the analysis window. The companion viewer loads precomputed body fits when the source supports them. The box count includes position-only observations. Return to the crossing, then to Open City, to carry back the chosen time and track.

The A and A+B percentages are line-of-sight counts over the same eligible grid samples at the current instant, usually 1.05 m above the ground or deck. B's gain is a difference in percentage points. A blocked sample and one outside both lenses can have different remedies. In the paired viewer the period map distinguishes persistent blind spots from temporary ones.

**Auto pan B** adds a simulated 45°/s drive with a 300 ms delay. It uses only clear geometric cues and holds its aim when the target is missing or uncertain. To compare other rates or delays, open the paired viewer and return to the city with the chosen settings.

At MUTC, switch from the bus to the passenger at 9.9 s. The shelter hides the person's torso in both the drone and street views. Change to the platform to see the third recording and compare the modeled visibility of the same passenger. The linked viewer retains the position and camera. It also shows why using file start times alone gives inconsistent bus locations.

Open `?drift=stop#lab/7/12/songdo/sight` for the drone registration comparison. Pick a stopped vehicle in the original image, follow C22 by colour, or choose a repeated road stripe to inspect a false match. The camera fit uses 32 reference patches and leaves 24 other patches and 28 vehicles out of the fit. Projection onto the first frame's road plane measures relative motion only. Return to 3D to inspect the published path at that instant. This comparison shares the Songdo recording and attribution.

In Songdo select **R01** to inspect the sidewalk at 5.7 s. Keep A alone, then add B to look under the tree. Enlarge the video to see the original sidewalk strip. The robot is visible only in the model. Select bus B46 to go back to the wide view. Use the comparison link to inspect the same instant in both feeds and view the three speed histories.

The Chicago link to image tracking opens a separate browser computation. Four initial positions and road assignments at 4.004 s seed the tracker. The image experiment stops on appearance loss. Returning to the city shows the reviewed reference at the selected time, including any tentative label.

## From city cameras to indoor visibility

Select **Tallinn · 4 floors** under **Scenes → Related studies** or open `OpenCity.html?lang=en&building=4#lab/7/12/sel/sight`. The study uses the building's own local coordinates. It does not place the building on a different city's map. Compare an exploded view with the elevations recorded in the IFC, then zoom into a corridor. The wall cutaway is for inspection. Visibility uses the full model.

On level 3, at 11.2 s, toggle Before and After. The proposed change to camera B adds four seconds of visibility for pedestrian P02 over the clip, while the corridor loses 144 visible samples at that instant. The first percentage covers positions on the four routes, the second covers positions on the floor. Both are simulations. **Open this camera view** carries the floor, playhead, subject and camera angles into Edge Vision.

## Vehicle perspective

Select **Germany · Around the car** in the paired study, or open `OpenCity.html?lang=en&drive=cycle#lab/7/12/sel/sight`. This is a separate German street capture. Closing the study returns to the same city camera without assigning the German recording to the host map.

The 8.5-second recording has eight calibrated cameras and two roof LiDARs. The source contains 3D labels at 2 Hz. The street supports orbit, vehicle-camera alignment, a wipe to the original pixels and a depth cross-section at 1.1 m. **AI check** compares two full-frame detectors, a crop predicted from earlier reference positions and four overlapping crops per view. The number of sample matches can differ from both optical coverage and agreement with a measured surface. This is offline research playback.

Add `&ride=1&skin=color` before the hash to follow the car from above. The view is virtual. Switch from the recorded scene to plain models at the same time, look behind the car, or use the position inset to select a different object. Horizontal speed is derived from the recorded poses. The surface key distinguishes projected colour, additional multi-view support and intensity-only LiDAR coverage.

For the position replay, use `&tracking=camera` or `&tracking=fusion`. The comparison counts repeated observations within 20 m over 18 common sample times. Estimated positions use camera calibration, poses and saved detections, optionally supplemented with surface returns. Published labels and assisted crops are excluded from this estimate. Class-compatible pairs within 1.5 m number 142 of 221 with images and 155 of 221 with LiDAR added. Unmatched estimates number 70 and 32. This small replay does not measure on-road safety or live inference speed.

Open `OpenCity.html?lang=en&drive=cycle&art=garden&before=stars&tick=10#lab/7/12/sel/sight` for the illustrated comparison. The car, riders and road share one camera pass. Pause the timeline and use **Orbit** to inspect depth. A drag or zoom stops the automatic orbit. For a fixed viewpoint, use `&art=cel&artEye=rear&tick=22` with the vehicle recording. Compare the recording with either its illustrated colours or a rendered 3D model. Camera calibration and the exposure time determine both halves. The illustrations and geometry remain subject to the recording licence.

## Warehouse visibility

In the paired build choose **Warehouse · Indoor drone** from the area list. The link `?lang=en&warehouse=flight#lab/7/12/sel/sight` opens a measured flight. At 95 s, compare the photographs from C4 and C5 with reconstructed views. Each uses a separate shutter time. The camera on the flight path is a simulation. Model objects and reachability use local metre coordinates. Positions are left empty if none is within 17 ms of the estimated camera time.

## Drone with three sensors

In the paired build choose **Drone · Three lenses** from the area list. The parking study also opens with `?lang=en&lenses=edge#lab/7/12/sel/sight`. The parking layout uses local coordinates and stays separate from the current city. Switch the active camera to see its field projected into the reference image. Only sensor frame numbers are shared. The 3D site is schematic. The counts compare annotations across lenses, not independent detection results.

## Delivery robot in Tallinn

In the paired build choose **Tallinn · Delivery robot** or use `?lang=en#lab/7/0/tallinn/sight`. A is a cropped dashcam recording. B is a virtual PTZ camera. Select the pole or pedestrian chapter to compare the two interruptions. **Tracking · 25 fps** steps through the original frames. The main view uses 10 Hz. The ground comes from an independent 2022 laser survey. Vehicle, pedestrian and robot positions are estimates from images, not ground truth.

From **Tracking · 25 fps**, choose **Run tracker**. Three initial image regions identify a robot, walker and car. Playback processes the next frame locally without later reference coordinates. The original 25 Hz strip is cropped, redacted and resized. B is simulated with a 32° horizontal field of view, 0.2 s lag and 45°/s speed limit. When the image match is lost the 3D actor disappears. The last position is marked for up to one second. **Full scene** returns to the shared timeline at that time. This short causal experiment has a different set of gaps from the longer offline replay.

The packet field `imageEvidence` distinguishes a matched box, a reviewed edge during a robot tracking gap, and a trajectory-only estimate. The two recorded gaps span 21 frames, of which 19 have a blocked centre ray in the reconstruction. The 3D view does not measure safety.

## Moving camera above Dortmund

Choose **Drone & forklift** in the study area list. The paired build also accepts `?lang=en&plaza=lift&plazaAt=4.1#lab/7/12/sel/sight`. Select **Flight path** to see the moving camera. The same film crop and observations are used in the two viewers. A roof track stops at the palm. F02 starts from a separate seed. Select **Fixed object** to see the shift of a stationary bin in image and map coordinates. The LiDAR scan was acquired separately. The delivery robot and rotating camera B in this scene are virtual.

## Build

The ordinary `npm run build` works without a second repository. In the lab's comparison panel export a camera study area (`open-city.sight/1`). The field viewer can read the map and export a compatible `field-snapshot/1` comparison for the same origin. A snapshot is one time slice, without footage. The reader checks the extent, coordinates, camera settings, object fields and grid encoding. The original building heights are used for the calculation even in a cutaway view.

For an interactive local pair, install the Open City dependencies, use Python 3 and point the build to a local [Aetherion Edge Vision](https://github.com/aetherion-dt/aetherion-edge-vision) checkout containing `field-view/city-bridge.mjs`.

```sh
npm ci
node tools/build.mjs --camera-engine=../aetherion-edge-vision --camera-pair
```

Open `output/camera-study/OpenCity.html` directly. Keep `index.html` beside it. The two viewers exchange the study, time, target, number of cameras and B pan, tilt and zoom in local links. Changing the position or using a following lens in the field viewer makes its return link open the standard placement. The optional `visit.html` is the existing guest view. A plain `--camera-engine=PATH` without `--camera-pair` builds a single integrated city page in the usual location.

The analytic bridge in Edge Vision supplies both viewers. The paired build embeds local assets and licence texts. The public map and street data do not include a connection to a camera, a drone controller or a location service.

## Credits for adapted material

* Rupert Polley et al., FZI Forschungszentrum Informatik, [FZI-AURA](https://huggingface.co/datasets/fzi-forschungszentrum-informatik/FZI-AURA), 2026, preview 1.0.3, revision `38e02ec16377d520c0bfabc9411e8e5867f19b8e`. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Images, point samples, depth maps, reprojected surfaces, reduced tracks, derived observations and previews adapted from this recording carry the same licence. The independent application code has separate terms.

Shrutarv Awasthi, Lisa Thomaschewski, Olga Vogel, Sven Franke, Annette Kluge, Christopher Reining and A. Kirchheim, [Trustworthy Human UAV interaction in logistics (THUIL)](https://doi.org/10.5281/zenodo.14181589), 2024. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Trial MD21. Adaptations include sampled frames, crops, selective blurring, perspective fits, a reduced position log, visibility overlays and an illustrative room model.

Alexandros Vasileiadis, Antonis Savva and Christos Kyrkou, KIOS Research and Innovation Center of Excellence, [Multimodal Object Detection Dataset for Car and Person Detection – Part 2](https://doi.org/10.5281/zenodo.19110255), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Images from Waypoint 2 were selected and resized. Labels were normalized, cross-checked and associated. The maps, fields of view and local track numbers are derived visualizations.

* Sillerkiil (2022), [Delivery robot of Starship Technologies crossing the Suur-Ameerika street in Tallinn (Spring 2022)](https://commons.wikimedia.org/wiki/File:Delivery_robot_of_Starship_Technologies_crossing_the_Suur-Ameerika_street_in_Tallinn_(Spring_2022).webm), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The muted, locally blurred extracts, crops, film-derived overlays and preview adaptations retain CC BY-SA 4.0.
* Republic of Estonia Land and Spatial Development Board, [orthophotos 2022](https://geoportaal.maaruum.ee/eng/spatial-data/orthophotos/download-orthophotos-p662.html) and [elevation data 2022](https://geoportaal.maaruum.ee/eng/spatial-data/elevation-data/download-elevation-data-p664.html), under the [open data licence](https://geoportaal.maaruum.ee/opendata-licence). The historical image and the airborne laser survey are independent of the street video. The display uses cropped and resampled data, not an official product.

* Max Hermann, Dennis Böhmer, Stefan Hinz and Martin Weinmann (2026), [JB3D](https://doi.org/10.5281/zenodo.22787920), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). `Entrance_II` frames 1380–1800 were subsampled, cropped and compressed. Camera centres and scene points received the [published translation](https://github.com/JB3D-Dataset/Multi-View-Stereo/blob/main/Translation_correction/README.md). We sampled a separate entrance survey and derived a ground texture and tree envelopes.

* Angeliki Veliskaki, Stavros Koltsios, Georgios Giannopoulos, Panagiotis Klonis, Charalampos Bazakas, Georgia Papadopoulou, Helena Kuivjõgi, Karl-Villem Võsa, Andrea Ferrantelli, Jarek Kurnitski, Dimosthenis Ioannidis and Dimitrios Tzovaras, [SmartlivingEPC public building BIM model and measurements](https://doi.org/10.5281/zenodo.15782433), v1, 2025. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adapted IFC boundaries, room and door geometry, and storey elevations for the four-level indoor comparison.
* [MEVA](https://mevadata.org/) by Kitware, Inc. and the Intelligence Advanced Research Projects Activity (IARPA). [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [data licence](https://mevadata.org/resources/MEVA-data-license.txt) · [UAV guide](https://s3.amazonaws.com/mevadata-public-01/uav-drop-01/meva-uav-drop-01-readme.pdf) · [ground recordings](https://mevadata.org/resources/README-meva-kf1-data.html) · [KRTD camera models](https://gitlab.kitware.com/meva/meva-data-repo/-/tree/master/metadata/camera-models) · [coarse MUTC model](https://mevadata-public-01.s3.amazonaws.com/mutc-3d-model/mutc_coarse.ply). Kellie Corona, Katie Osterdahl, Roderic Collins and Anthony Hoogs, *MEVA: A Large-Scale Multiview, Multimodal Video Dataset for Activity Detection*, WACV 2021, pp. 1060–1068. Data collection supported by IARPA contract 2017-16110300001. Adaptations of the staged MUTC recording made on 7 March 2018 include 14 s video excerpts from UAV 1, G341 and G506, a second timing window on G341, muted audio, resizing, crops, selective blurring, overlays, derived tracks, simplified geometry and sampled 3D data.
* Robert Fonod, Haechan Cho, Hwasoo Yeo and Nikolas Geroliminis, [Songdo Traffic v3](https://doi.org/10.5281/zenodo.24528900), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 7 October 2022, junction B, PM5, Drone 1, hover 1. Adapted footage at stride three, muted with a sidewalk crop. Vehicle paths and speeds come from the published video analysis. The reference footprint, local coordinates, background motion, approximate geometry and two annotated walking fragments are aligned for comparison. The tree test is a simulation.
* Chicago video and imagery by Sea Cow, [Jane M. Byrne Interchange Traffic](https://commons.wikimedia.org/wiki/File:Jane_M._Byrne_Interchange_Traffic.webm). [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Muted and resized to 121 frames covering 5.005 to 17.017 s. Derived overlays, camera reconstruction and vehicle paths are estimates. The elevation model relies on the mapped layer order.
* Shibuya video and imagery by Basile Morin, [Shibuya Crossing](https://commons.wikimedia.org/wiki/File:Shibuya_Crossing,_Tokyo,_Japan_%28video%29.webm). [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Resized and muted. Short tracks are estimated from 1.4 to 6.1 s of the excerpt. Adapted imagery from either video retains the corresponding share-alike terms.
* Jasso Espadaler-Clapés, Robert Fonod, Emmanouil Barmpounakis and Nikolas Geroliminis, [Vehicle Trajectory Dataset from Drone-Collected Data at Three Swiss Roundabouts](https://zenodo.org/records/15077435). [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Frick F2, `D1_AM7_F2.csv`, 10:33:34 to 10:33:54. Transformed, smoothed and resampled at 10 Hz.
* Map data in `data/sight` © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), via [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). The local extracts contain simplified outlines, streets and modelled heights. The derived map databases retain ODbL 1.0.
* The optional camera module from Aetherion Edge Vision retains its Apache-2.0 terms. See the embedded notices and the module's `field-view/SOURCES.md` for additional data terms. [Open City notices](notices/README.md).
