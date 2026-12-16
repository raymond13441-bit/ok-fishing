# Redesign: "The Oklahoma angler's daily pocket guide"

Built 2026-12-16 from Ray's design concept. The site now opens on **"Where should I fish today, and how?"** instead of on the map.

## What changed (built and live)

| Concept item | What you'll see | Notes |
|---|---|---|
| 5 bottom tabs | **Today · Map · Species · Trip · Community**. Each tab button is at least 48 px tall for thumbs. | Old links like `#kaw-lake` still work and open that lake's card. |
| Today: best bet | A big card showing the water, species, a Biting now badge, the top bait (copied word for word from ODWC), the ODWC report date and source, plus Directions and Lake card buttons. | "Best bets near me" uses your phone's location. **The location stays on the phone and is never sent anywhere.** |
| Today: species rail | Cards you swipe sideways for trout, paddlefish, crappie, catfish, white bass, stripers, largemouth and sunfish. Each shows its top 3 waters. | Ranked by ODWC reports first. When a species has no report yet, waters named in an ODWC angler guide are shown, marked "Researched". |
| Report freshness | "Newest ODWC report in this guide: Dec 14 (2 days ago)." The dot turns gold after 7 days. | This shows the age of the **reports we've entered**. It doesn't fetch ODWC on its own (see the backlog). |
| Saved lakes | Tap ☆ Save on any lake card. Saved lakes show on the Today tab. | Saved on the phone only, with no account needed. |
| Map: heat pins | Pin colors: **gold** = Biting now, **teal** = ODWC report in the last 60 days, **red-dirt** = sourced (researched or ODWC-listed) but no report, **gray** = mapped only. A cluster turns gold when it holds a Biting now water. | Legend under the filters. |
| Map: filter chips | Biting now · Near me (25 mi in a straight line, not drive time) · Has rentals · Has guide · ODWC-sourced, plus Species, Type and County dropdowns. The chips stack. | The species filter only finds waters that have sourced species info, and the page says so. |
| Bottom sheet | Tapping a pin or a list item opens the lake card over the map. Tap or swipe the handle to make it half or full height. You stay on the map. | On a wide screen it's a side panel. |
| Lake card | Header photo with credit, Biting now badge, a tappable "ODWC report, Dec 13 · 2 days ago" chip, then sections in this order: Fish it like this, Live weather and wind, Species and seasons, Guides, Rentals, Access, Stocking, all reports, Community. | **Fish it like this** is built only from the latest ODWC report: the species with its rating and the bait, word for word. I didn't add depth or structure advice because ODWC's reports don't give it. |
| Live weather and wind | Current temperature, sky and wind, plus the next 7 hours, from the **National Weather Service** API (free, open data). | I couldn't reach weather.gov from my test machine (network policy), so I **tested with a fake forecast**. Please open a lake card on your phone to confirm it loads. If it fails, the card links to the NWS forecast page instead. |
| Species pages | One page per species, plus gar. Each has: a **Regs at a glance** box that links to ODWC's limits, license, trout or paddlefish pages (it never copies the rules); best waters right now; ODWC Close to Home ponds (for catfish and sunfish); ODWC bait lists; and a beginner note for sunfish. | Largemouth, gar and trout bait guides aren't entered yet. The page says so. |
| Trip tab | **License first:** links to Go Outdoors Oklahoma and its apps, taken from ODWC's licensing page. **Share my trip:** opens a text message with where you are and when you'll be back. Then boat rentals and licensed guides. | The trip text never touches the site. It goes straight to your phone's messages app. |
| Community tab | ODWC best recent spots, then angler posts. Memes live in their own **"Off the Hook"** tab, so the catch feed stays useful. Certified anglers get a ✔ Certified badge; ODWC content gets the teal ODWC badge. | The angler ranking counts catch reports and posts from the last 14 days. There are no likes, which makes it harder to game. It turns on with Supabase. |
| Look | Red-dirt terracotta, lake teal and prairie gold, with high contrast. **Pre-dawn dark mode** (moon button) follows your phone's setting until you pick one. The map tiles go dark too. | Loading shimmer on the best bet card. |
| Offline | A service worker keeps the app, the data and the 3,900-water list on the phone. Saved lakes, tips and sources open with **no signal**. An offline banner shows. | Tested in airplane mode in the browser. Map tiles and weather still need signal, and OpenStreetMap's tile policy discourages bulk offline downloads, so there are no offline map packs. |
| Add to Home Screen | A web app manifest and icon, so it opens full screen like an app. | |

The monthly OpenStreetMap import, the ODWC source and date on every bait report, and all the "Verified", "ODWC" and "Guide note" labels are unchanged.

Database change: the `comments_public` and `media_public` views now include a `certified` true/false field, which drives the badge. Supabase isn't live yet, so there's nothing to migrate.

## Test checklist (done, phone size 390×844)
- [x] Today shows Keystone as the best bet (Biting now, Dec 13 report). "Near me", using a Tulsa location, says "18 mi".
- [x] The lake card opens. Fish it like this shows 3 steps. Weather renders from the fake NWS response. Save works and the lake appears under "Your saved lakes".
- [x] Map filters: Biting now = 2, Has rentals = 3, Trout = 4, Near me = 240 waters within 25 mi.
- [x] Searching "Meadowlake" opens the bottom sheet and the pin stays visible above it.
- [x] The paddlefish page shows the regs links and 2 researched waters. The old `#kaw-lake` link opens the Kaw card.
- [x] Dark mode switches and is remembered. No "source missing" anywhere and no page errors.
- [x] Offline: after one visit, the page, best bet, saved lake and map list load with the network off.
- [x] Community, using a fake Supabase client: the comment box shows in the lake sheet, memes appear only under Off the Hook, and the certified badge shows.
- [x] Database rules re-tested on local Postgres after the view change.
- [ ] **On your phone:** live weather loads on a lake card. Add to Home Screen works.

## Backlog from the concept, in suggested order

**Highest value**
1. **Keep reports fresh automatically.** Right now Biting now relies on ODWC reports entered by hand, so it goes stale unless someone updates it. Options: a weekly GitHub Action that reads the ODWC fishing report page (check ODWC's terms first, or ask ODWC for a feed), or a 5-minute weekly manual update.
2. **Live water levels.** Lake elevation from the Army Corps of Engineers (Tulsa District) and river flow from USGS (`api.waterdata.usgs.gov`). USGS is ready to wire up. USACE has no confirmed JSON feed yet.
3. **Go / Maybe / Stay home score.** I held this back on purpose. It needs thresholds (what wind speed is "stay home" on Eufaula?) that we'd be making up. It's better to agree on rules with you first and show the inputs next to the score.
4. **Oklahoma Mesonet weather.** It's trusted locally, but check its data-use terms before showing it on a public site. NWS is in use now because it's open data.
5. **Dam generation schedules** (Keystone, Tenkiller, Broken Bow, GRDA). Very useful for safety and for trout and stripers. Each operator publishes differently, so this needs research.
6. **Trout stocking and release alerts, and "Notify me when Grand goes Biting now".** These need push notifications and a backend job, which fits after Supabase is live.
7. **Missing species pages:** an ODWC largemouth guide, gar waters, and sunfish ponds in OKC and Tulsa (the Close to Home list).

**Convenience:** license-expiry reminder (needs an account), ramp, bank, dock and ADA details from ODWC or USACE, drive-time "within 30 min" (needs a routing service; the current version uses straight-line miles).

**Safety:** blue-green algae advisories (Oklahoma Department of Environmental Quality and lake operators publish these each summer; needs a source check), and a Clean, Drain, Dry reminder on zebra mussel lakes (needs ODWC's list of those lakes).

**Engagement:** private catch log (Supabase), badges, a link to ODWC's Angler Recognition Program (needs the URL verified), kids mode, free fishing days (dates must come from ODWC each year), and a tournament calendar.

**Monetization (later):** paid featured listings clearly labeled "Paid", guide booking, and pond rentals after legal review (see COMMUNITY-AND-PONDS-PLAN.md).

---

## Review fixes (Dec 16, from Ray's review)

**Bugs fixed**
1. **The map now opens on Oklahoma.** The view is set the first time the Map tab opens, after the map has a real size (zoom 6 on phones, the whole state on wide screens). Clusters are smaller at state zoom, and pins stop clustering at zoom 12.
2. **Report ages use calendar days** on the phone's own date, so "Dec 14" on Dec 16 now reads "2 days ago".
3. **No duplicate report on the lake card.** The latest ODWC report appears once, in "Fish it like this" (with its date and source). Only older reports are listed below it.
4. **Guide water lists are tidied** ("Keystone, Kaw, Grand, Fort Gibson, Skiatook, Eufaula"), and each lake we have a card for links to it. ODWC's original text is kept word for word in `data.js` (`watersGuided`) for the record. The display list is in `waters`.

**Design changes**
- **Today:** the top 5 bets are cards you swipe sideways. Each shows the rating, species and the conditions as numbers: water temperature, level with a ↑/↓/→ trend, clarity, and live wind. The numbers are parsed from ODWC's conditions text, and wind comes from the NWS. "Near me" sorts the bets by distance. The page says honestly how many lakes are reported ("4 lakes have ODWC reports in this guide, 2 biting now").
- **Fewer links and disclaimers:** species cards are now compact rows (lake name, rating chip, distance). Sources are a small grey ⓘ line. The regs banner, privacy note, badge legend and "not a guarantee / not an endorsement" wording now live once each in the **About & trust** sheet (ⓘ button in the top bar).
- **Pictures:**
  - Keystone Lake now has a photo: "Keystone Lake - panoramio.jpg" by console0, CC BY-SA 3.0, license checked with the Commons API.
  - A new GitHub Action (`fetch-photos.yml`) copies every Commons photo into `images/` at 480 and 1000 px. The site uses those copies first and falls back to Commons.
  - Lakes without a photo get an **outline of the lake drawn from OpenStreetMap** (`data/outlines.json`, made by the monthly import). If neither exists, a simple wave drawing replaces the old "Lake" box.
- **Species tab:** only species with sourced waters show, most waters first. Sunfish and gar are listed as "Coming later". The researched-spots list moved out of this tab.
- **Map:**
  - Search with two round buttons: **☰ list view** and **? legend**.
  - The count appears only while a filter is on.
  - **Unverified ponds are hidden by default** (430 of them). Tap "+ Unverified ponds" to show them.
  - The 920 KB waters file now loads only when the map opens, not on Today.
- **Wide screens:** a left sidebar replaces the tab bar, and the map tab shows the list and the map side by side.
- **Trip:** a lake picker at the top filters rentals and guides. Phone numbers are big call buttons, and marinas on our lakes have an "On map" button. Also new:
  - **Check-in reminder:** downloads a calendar alarm for your back-by time.
  - **Running late +30 min, +1 hour, and I'm back safe:** each opens a text with the new time.
  - **My catch log:** stored only on the phone, with CSV export.
- **Community tab** is hidden until Supabase is set up. "Off the Hook" stays built but hidden with it.
- **Install:** on Android, an "Install the app" card appears when the browser allows it. On iPhone, a one-time "Add to Home Screen" tip shows.

**Still to do (Ray's priority 4)**
- **Live levels:**
  - USGS river flow for the Illinois River gage is ready to wire up (the site ID is already in the data).
  - Army Corps lake elevations need a source with a stable link.
  - Mesonet needs a check of its terms of use first.
- **Dam generation schedules, trout stocking dates and alerts.** Alerts need push notifications and a server job, which come after Supabase.
- **Winter fallback for "Best now":** show "historically good in December" from ODWC angler-guide seasons when there are no fresh reports.
- **Access info (ramps, bank access) for the top 200 waters.**
- **Smaller map data:** split `waters.geojson` by area or simplify its fields. The lazy load is a first step.
