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
