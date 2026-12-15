# Map and water data plan

Researched 15 Dec 2026. Every source has a link. Anything I couldn't confirm is marked **unconfirmed**.

## Your stack (filled in, since the prompt left it blank)

| Piece | What the site uses | Why |
|---|---|---|
| Front end | Plain HTML, CSS, JavaScript (`index.html`, `app.js`, `map.js`) | No build tools; you can edit and refresh. |
| Map | Leaflet 1.9.4 + Leaflet.markercluster 1.5.3, stored in `vendor/` | Free, no API key, mature on phones. |
| Base map | OpenStreetMap standard tiles | Free for light use with attribution ([tile policy](https://operations.osmfoundation.org/policies/tiles/)). Switch to a paid/self-hosted tile source if traffic grows. |
| Hand-entered data | `data.js` (`WATERS`, `SOURCES`, `SPECIES_BAIT`) | Cited stocking, reports, notes. |
| Imported data | `data/waters.geojson`, rebuilt monthly by a GitHub Action | Thousands of waters without hand typing. |
| Hosting | GitHub Pages (public repo, free) | |

## Competitor Feature Summary

Based on each app's App Store listing or help page (links below). "Not stated" means the listing didn't say, not that the feature is missing.

| Feature | Fishbrain | FishAngler | Fishidy | Navionics Boating |
|---|---|---|---|---|
| Map of waters / spots | Yes, catch map with filters | Yes, lakes, rivers, inshore, offshore | Yes, local spots and waterways | Yes, charts |
| Clustering / heat | Not stated | Not stated | Not stated | n/a |
| Filters | Target species, recent catches | Species/category, rating, size | Not stated | Overlays |
| Water body detail pages | "Detailed info on fishing waters" with catch reports and photos | Water pins with activity | Fishery details, shoreline, seasonal and stocking info | n/a |
| Access points | "Parks & Government Land" layer; boat ramps | Property lines, access points, ramps, piers | Marinas, ramps, access points | Points of interest via community edits |
| Species info | Fish ID (300+ species), top baits | Fish ID (866+), bait intelligence (VIP) | Baits working where and when | n/a |
| Offline | Not stated | Not stated | Offline maps (Premium) | Yes, offline charts |
| Depth maps | Garmin Navionics / C-Map (Pro) | 3D contours (VIP) | Depth contours (Premium) | SonarChart HD bathymetry |
| Price | Free + Pro | Free + VIP ($6.99/mo, $49.99/yr) | Free + Premium ($9.99/mo, $49.99/yr) | $49.99/yr (US & Canada) |

Sources: [Fishbrain App Store](https://apps.apple.com/us/app/477967747), [Fishbrain map help](https://fishbrain.helpshift.com/hc/en/3-fishbrain---social-fishing-forecast-app/faq/465-the-fishbrain-map---what-it-is-and-how-to-use-it-1706531639), [FishAngler App Store](https://apps.apple.com/us/app/id1073941118), [Fishidy App Store](https://apps.apple.com/us/app/-/id561498932), [Navionics App Store](https://apps.apple.com/app/id744920098).

**Copy now (v1):** statewide map with clustering; filters by name, type and county; tap a water to get a detail panel; clear access status; species and bait info per water (you already have cited ODWC data); links to directions.

**Defer:** catch logging and community reports (needs accounts and moderation), depth maps (licensed data, expensive), offline maps (OSM's tile policy forbids bulk downloading; would need your own tiles), AI fish ID, forecasts.

## Data Sources

| Source | What it gives | Access | License / terms | Limits |
|---|---|---|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/copyright) via [Geofabrik Oklahoma extract](https://download.geofabrik.de) | Named lakes, ponds, reservoirs, rivers, creeks, with outlines; county boundaries | Free download (.osm.pbf), processed with osmium | **ODbL 1.0**: show "© OpenStreetMap contributors", link the license, and share any redistributed derived database under ODbL | Volunteer data: names, completeness and access tags vary. Says where water is, **not** whether it's public. |
| [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) | Same OSM data by query | API | ODbL; main server "for use by the OSM community only", discourages app use | Not used; the monthly file download is the polite option. |
| [USGS NHD](https://www.usgs.gov/national-hydrography/national-hydrography-dataset) / [3DHP](https://www.usgs.gov/3d-hydrography-program/access-3dhp-data-products) | Authoritative federal lakes and streams | Download (geodatabase/shapefile), map services | US federal data; the pages I read **did not state a license**, so check the product metadata (federal works are usually public domain) | NHD retired 1 Oct 2023 (no longer maintained). 3DHP is the replacement. Big files; best as a later cross-check. |
| [National Inventory of Dams](https://catalog.data.gov/dataset/national-inventory-of-dams-nid) ([site](https://nid.sec.usace.army.mil)) | Dams with points, often reservoir names, owner type | Download from site | **CC0** (public domain) per data.gov | Includes many private farm-pond dams. Owner type helps, but it's not proof of public access. |
| [ODWC Where to Fish](https://wildlifedepartment.com/fishing/wheretofish), [Close to Home](https://wildlifedepartment.com/fishing/wheretofish/cth), [ODWC lakes](https://wildlifedepartment.com/fishing/wheretofish/odwc-lakes) | The state's own list of fishing waters by region | Web pages only | No terms page found; read and cite, don't bulk scrape | **Best evidence a water is public.** Matching is manual. |
| [USACE Tulsa District](https://www.swt-wc.usace.army.mil/) | Corps lakes and their status | Web pages, PDF | Federal; provisional data | No confirmed JSON feed. |
| [OWRB Lakes of Oklahoma](https://oklahoma.gov/owrb/data-and-maps/lakes-of-oklahoma.html), [OWRB open data](https://ok-owrb.hub.arcgis.com/) | Featured lakes table (.xlsx), GIS viewer | Download / ArcGIS hub | **Unconfirmed**: the hub didn't show terms to my reader | Worth a look for lake areas and official names. |
| [Oklahoma State Parks (data.gov)](https://catalog.data.gov/dataset/oklahoma-state-parks) | State park locations | Dataset | **Unconfirmed**, not checked in depth | Parks on lakes usually mean public shore access. |

## Data Schema

Your existing fields stay. New fields are optional, so old entries still work.

| Field | Type | Example | Notes |
|---|---|---|---|
| `id` | string | `konawa-lake` or `way-12345` | OSM ids look like `way-12345` / `relation-678` |
| `name` | string | Konawa Lake | |
| `type` | lake, reservoir, pond, river, creek, stream | reservoir | |
| `lat`, `lng` | number | 34.9597, -96.7073 | A point **inside** the water (not just the center of its outline) |
| `county` | string | Seminole | Lakes spanning counties list several |
| `access` | public-verified, permission-required, private, unknown / not verified | not verified | Only set `public-verified` with a source in `accessSource` |
| `accessSource` | source key | odwcCloseToHome | New |
| `accessPoints` | list of {name, kind: ramp/pier/shore, lat, lng, source} | | New, for later |
| `acres` / `miles` | number | 1350 | From OSM geometry |
| `operator` | string | US Army Corps of Engineers | From OSM if tagged |
| `species` | list of {name, source} | | Only from stocking or survey records |
| `stocking`, `reports`, `guideNotes` | (existing) | | Unchanged |
| `locationSource`, `osm` | source key / OSM ref | | Every pin has a source |

## Import Plan and Code

1. **Download** the Geofabrik Oklahoma extract (monthly). See `.github/workflows/import-waters.yml`.
2. **Filter** with osmium to water features (`natural=water`, `water=*`, `landuse=reservoir`, `waterway=river|stream`) plus county boundaries.
3. **Clean** (`scripts/build-waters.mjs`): keep named waters only; drop wastewater, pools, fountains, detention basins, canals, ditches; **drop anything tagged `access=private` or `access=no`**; keep only points inside an Oklahoma county.
4. **Deduplicate**: same name + same county + same kind → keep the biggest outline. River segments are merged by name + county. River "area" outlines are dropped when the river line exists. In the browser, OSM entries that match one of your hand-entered waters (same core name within 15 km) are hidden so you don't see doubles.
5. **Load**: the Action commits `data/waters.geojson` + `data/waters-meta.json` (counts, date, attribution); GitHub Pages serves them.
6. **Verify public access** (manual, can't be automated honestly): a water only becomes `public-verified` when you find it on an ODWC list, a Corps/state park page, or a city park page, and record that link. Everything else shows "Public access: not verified" in the panel. Never mark a water public because it appears on a map.

Run it yourself any time: repo → **Actions** → "Import Oklahoma waters from OpenStreetMap" → **Run workflow**.

## Map Implementation

Files: `index.html` (filters, map, panel), `map.js` (logic), `styles.css`.

- Opens fitted to Oklahoma; pan and pinch-zoom work as normal.
- **Clustering** (Leaflet.markercluster with `chunkedLoading`) groups dots when zoomed out.
- **Tap to select**: tapping a dot opens the detail panel (name, type, county, size, access status, directions, source; "See stocking, reports and notes" for your researched waters).
- **Search and filters**: name box with a tap-to-select results list, type (lakes, rivers/creeks, ponds, only my researched waters), county.
- Orange-ringed dots are your researched waters; colors show type.
- **Cost**: $0. No API keys. OpenStreetMap attribution is shown on the map.

## First import result (15 Dec 2026)

3,810 named waters: 1,656 reservoirs, 580 lakes, 300 ponds, 261 river sections, 961 creeks, 52 other streams (`data/waters-meta.json`). The site hides OSM copies of your 6 researched waters, so the map shows 3,808.

Known gaps: **Beaver County is missing** because its county outline isn't in the Geofabrik extract the way the others are, so waters there are dropped for now. Unnamed ponds (thousands, mostly private stock ponds) are left out on purpose. Some lakes have two OSM names (for example "Lake Eufaula" and "Eufaula Reservoir") and show twice.

## Performance and Maintenance

- Waters are stored as **points only** (no outlines) to keep the file small, and drawn on a canvas (`preferCanvas`) so thousands of dots stay smooth.
- Clustering means the phone draws a few dozen clusters, not thousands of dots, at state zoom.
- If the file passes ~5 MB, next steps in order: split by county and load on demand; then vector tiles (PMTiles, a single static file GitHub Pages can serve) to show real lake outlines.
- **Updates**: the Action runs the 1st of each month and only commits when data changed. Check `data/waters-meta.json` for counts and the run date. ODWC stocking and reports are still entered by hand.

## Next Steps

1. Mark public access from ODWC lists (start with Close to Home and ODWC lakes).
2. Add boat ramps and piers (OSM `leisure=slipway`, `leisure=fishing`) as access points.
3. Live USGS water levels on cards (Step 3).
4. Redesign with photos (in progress).
