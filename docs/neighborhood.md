# Neighborhood explorer

[Seoul](https://city.atrn.ai/?lang=en#lab/7/12/sel/local) · [Tokyo](https://city.atrn.ai/?lang=en#lab/7/12/tyo/local) · [New York](https://city.atrn.ai/?lang=en#lab/7/12/nyc/local) · [Singapore](https://city.atrn.ai/?lang=en#lab/7/12/sin/local)

**Places** shows named features in a small OpenStreetMap extract. Select a point in the list or tap the map to change origin A. Places represented by polygons use average vertex coordinates. For each sample event the app chooses a nearby outdoor path node as a trial meeting point. The point has no verified entrance status. No marketplace features were found inside the four study boundaries. A link to the [Songpa market directory](https://www.songpa.go.kr/www/detailInfo.do?key=4990&resrceCd=TR0179-1002539&sc1=TR0179) covers a nearby example outside the Jamsil grid.

**Transit** groups available OSM route relations by mode and reference across directions. Lines that cross the district can have no mapped stops inside it. Selecting a transfer highlights two lines whose local stop members are within 150 m of each other. Distances are straight-line estimates, including platform locations. Check local operators for current service, direction, entrances, accessible transfers and schedules.

![Sample transfer candidate in Jamsil](images/neighborhood-routes.jpg)

**Walk** starts from the nearest outdoor graph node. The time budget covers both straight connectors and shortest path distance at the selected constant speed. Origins more than 120 m and destinations more than 60 m from a node are excluded. Barriers on connectors, indoor circulation, gradients and crossings are unverified. Path coverage ends at the map boundary. Counts include mapped facilities, stops and entrances. They can include multiple records for one venue.

<img src="images/neighborhood-walk.jpg" alt="Mobile walking catchment" width="290">

**Events** includes factual examples from the [Songpa festival program](https://www.songpa.go.kr/culture/detailInfo.do?key=3800&resrceCd=CT0155-1000031&sc1=CT0155), [Tokyo Night & Light](https://tokyoprojectionmappingproject.jp/), [Empire State Building Run-Up](https://www.esbnyc.com/node/2626) and [Spectra](https://www.marinabaysands.com/content/dam/singapore/marinabaysands/master/main/home/company-information/media-centre/factsheets/spectra-light-and-water-show.pdf). Seoul and New York are past events. Tokyo and Singapore use examples of recurring shows. Dates and times in the controls are hypothetical local inputs. The New York trial time of 18:00 is an assumption. Verify schedules with organizers.

Save up to twelve trial slots in the open district. Overlap compares local arrival windows only. Selecting a slot recalls its settings. JSON export includes the agenda in Events mode. Reloading or changing districts discards the agenda.

**Closure experiment** distributes the trial attendees evenly across distinct reachable path nodes near transport stops and entrances. The peak is the largest modeled average people per minute on one link over the arrival window, rounded up. A closure removes that link in both directions and redistributes all attendees across remaining access nodes. A dash indicates no modeled link flow. Nearby medical and toilet counts are map records with unknown opening hours and capacity. No pedestrian counts, platform schedules, street widths or emergency instructions are supplied. This model cannot determine a safe crowd size or an evacuation route.

## Rebuild and test

Run `python tools/neighborhood.py` with the same local XML extracts as `tools/civic_data.py`. Rebuilding uses the four existing district files and no external API. Run `npm test` and, with the local studio running, `python tools/test_local.py`. Data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).
