# OK Fishing Spots: plan and Step 1

Researched 11 Dec 2026. Links were checked that day; re-check anything marked "unconfirmed".

## 1. Feasibility in one paragraph
A phone-friendly site organized by body of water is very doable for free. Live **river flows and many lake levels** can be automated (USGS API, USACE Tulsa District pages). **Weather** can be automated (National Weather Service API). **Stocking** is available, but only as yearly PDF summaries (one row per water and species per year, no dates), so it has to be typed in or copied once a year. **Species lists, lure patterns and private ponds** have no official structured feed. Those come from you, from ODWC fishing reports (read by a person, not scraped), and later from user submissions.

## 2. Data sources

| Source | What it gives | Format | Terms / limits |
|---|---|---|---|
| [ODWC annual stocking report 2025](https://wildlifedepartment.com/sites/default/files/2026-02/2025%20Annual%20Stocking%20Report.pdf) ([2024](https://wildlifedepartment.com/sites/default/files/2025-03/2024%20annual%20stocking%20report.pdf.pdf)) | Water, species, number, size, county, by region and by species | PDF only, yearly totals, no event dates | Public document. No API. |
| [ODWC Where to Fish](https://wildlifedepartment.com/fishing/wheretofish) | Directory of waters, [Close to Home](https://wildlifedepartment.com/fishing/wheretofish/cth), [ODWC lakes](https://wildlifedepartment.com/fishing/wheretofish/odwc-lakes), [urban trout](https://wildlifedepartment.com/fishing/regs/urban-trout-fishing-locations), [disability access](https://wildlifedepartment.com/fishing/wheretofish/access) | Web pages | No API. I could not find a terms-of-use page for ODWC; robots.txt only blocks admin/search/login areas. Treat as read-and-cite, not bulk scrape. |
| [ODWC fish attractor list](https://wildlifedepartment.com/fishing/wheretofish) | Brush piles and structure with GPS | **CSV / Excel / GPX downloads** + ArcGIS map | Downloadable, easiest ODWC data to import. |
| [ODWC fishing reports](https://wildlifedepartment.com/fishing/fishingreport) | Per-lake date, level, temp, clarity, species rating, baits | Web page, mostly March to June | No RSS found. Read and summarize by hand, with a link. |
| [ODWC regulations](https://wildlifedepartment.com/fishing/regs) / [2026-27 regs PDF](https://wildlifedepartment.com/Magazine/2026/2026-27%20Oklahoma%20Fishing%20and%20Hunting%20Regulations.pdf) | Official rules and limits | Web + PDF | The site **links** here; it never restates limits. |
| [USGS Water Data API](https://api.waterdata.usgs.gov) | Live gage height (00065), discharge (00060), some reservoir data | JSON API (`/ogcapi/v1/collections/latest-continuous`) | Free. A few requests per hour work without a key; get a [free key](https://api.waterdata.usgs.gov/signup) for more. Exact quota not published. **The old waterservices.usgs.gov shuts down 22 Feb 2027**, so build on the new API only. |
| [USACE Tulsa District water control](https://www.swt-wc.usace.army.mil/) | Lake status map, [daily reservoir report PDF](https://www.swt-wc.usace.army.mil/Daily_Morning_Reservoir_Report.pdf), realtime gages, hydropower release pages | Web pages + PDF | No public JSON confirmed. Site says data is provisional, not quality controlled. Link to it; use a USGS gage on the same lake where one exists. |
| [Bureau of Reclamation OK lakes](https://www.usbr.gov/gp/lakes_reservoirs/oklahoma_lakes.html) | Levels for Reclamation lakes | Web pages | Linked from ODWC. Not checked in depth. |
| [NWS API](https://www.weather.gov/documentation/services-web-API) | Forecast by lat/long (`/points/{lat},{lon}`) | JSON API | Free, open data, no key today (one may be required later). Needs a User-Agent; unpublished rate limits. |
| [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) + Leaflet | Base map | Map tiles | Free for light use with visible attribution; no bulk/offline downloading. Switch to a paid/other provider if traffic grows. |

## 3. Honest limits
- **Private waters:** no public dataset exists, and it shouldn't be guessed. Legal options: your own entries for ponds you have permission to fish, landowner-approved listings (with an "access: permission required" flag), and public programs like Close to Home. The site never shows private pond locations publicly without the owner's OK.
- **Species present:** stocking records prove a stocking, not what's biting. ODWC lake survey reports exist as PDFs for some lakes; those are cited case by case.
- **Lures and techniques:** always labeled "Guide note". Not an official record.
- **Regulations:** linked, never copied. Check them and your license before every trip.

## 4. Version 1 scope
1. List of waters with search, works on a phone.
2. Each water: type, county, access type, stocking records (cited), guide notes (labeled).
3. Live water level from USGS where a gage exists; link to USACE page for Corps lakes.
4. Map of waters (Leaflet + OpenStreetMap).
5. Weather for each water (NWS).
6. Free hosting on GitHub Pages.

**Later roadmap:** add your own catch log; import fish attractor CSV; database (Supabase free tier) + login so others can submit spots and notes; moderation and landowner-permission workflow; trend charts for levels.

## 5. Tech stack

| Piece | Choice | Why |
|---|---|---|
| Page | Plain HTML, CSS, JavaScript | No installs or build tools. Open the file and it runs. |
| Data (v1) | `data.js` file | Easy to edit by hand; move to a database only when you go public. |
| Editor | VS Code (free) | Good beginner editor. |
| Hosting | GitHub Pages (free) | Free HTTPS link you can open on your phone. |
| Map | Leaflet + OpenStreetMap | Free, no API key. |
| Later database | Supabase free tier | Postgres + logins when others contribute. |

## 6. Data model
- **Water body:** id, name, type (lake/river/creek/pond/tailwater), county, lat/long, access type, USGS site id, USACE page link
- **Species:** name (linked to waters through stocking and survey records)
- **Stocking event:** water, year (or date), species, number, size, source
- **Water level reading:** water, time, value, unit, parameter, source (fetched live, not stored in v1)
- **Guide note:** water, species (optional), season, lure/technique, text, author, always labeled general guidance
- **Source:** name, url, date checked

## 7. Step 1: the first page

Files: `index.html`, `styles.css`, `data.js`, `app.js`.

**Run it**
1. Make a folder called `ok-fishing` on your computer and put the four files in it.
2. Double-click `index.html`. It opens in your browser.

**Check it works**
- You see four cards: Holdenville City Lake, Konawa Lake, Illinois River, Grand Lake.
- Type `bass` in the search box. Only the two lakes with bass stockings stay.
- Type `Hughes`. Only Holdenville stays.
- Narrow the browser window (or press F12 and pick a phone size). The cards stay readable.
- Green "Verified" blocks have a source link. Orange "Guide note" blocks do not pretend to be official.

**Try one edit:** open `data.js`, copy the Konawa block, and add a lake you fish, using a row from the stocking PDF. Save and refresh.

## Code layout (December 2026 upgrade)

No build step and no frameworks: plain HTML, CSS and native JavaScript modules. GitHub Pages serves the files as they are.

```text
index.html          the page (all tabs live here)
styles.css          one stylesheet, in sections: tokens, shell, Today, map, lake card, species, trip
data.js             hand-edited data: waters, ODWC reports, sources, guides, rentals (classic script)
sw.js               offline cache; list every new js/ file in SHELL and bump CACHE when you add one
js/main.js          starts the app: router, theme menu, About & sources, install prompt, offline banner
js/icons.js         every icon and the species fish drawings
js/state.js         shared state + everything saved on the phone (saved lakes, catch log, trip plan, theme)
js/data-utils.js    helpers that read data.js (dates, Biting now, source links, species)
js/weather.js       lake card Conditions: live NWS weather (wind compass, hourly) + dated ODWC water tiles
js/map.js           statewide map, pins, filters, list
js/radar.js         map styles + NWS radar and alerts
js/community.js     optional community features (off until js/config.js is filled in)
js/ui/today.js      Today tab
js/ui/sheet.js      lake card, with peek / half / full drag heights on phones
js/ui/species.js    species field guide
js/ui/trip.js       Trip tab
js/ui/blocks.js     cited blocks shared by several screens
js/ui/toast.js      small "Saved · Undo" messages at the bottom of the screen
```

**Previewing on your computer:** browsers won't load JavaScript modules from a double-clicked file. In the `ok-fishing` folder, run `python3 -m http.server 8000`, then open http://localhost:8000.

## Next steps
- Step 2: put it on GitHub Pages so it opens on your phone.
- Step 3: live USGS water level on each card.
- Step 4: map. Step 5: weather.
