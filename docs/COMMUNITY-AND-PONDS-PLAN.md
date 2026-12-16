# Guides, hotspots, community, pond rentals and town lakes: plan and build

Written 2026-12-16 for raymond13441-bit.github.io/ok-fishing.

How to read this:
- **Built and tested** means the code is in the repo and I ran the tests listed.
- **Not live yet** means it needs a step from you first.
- **Placeholder** means a slot that holds nothing until a real source fills it.

## Architecture summary

| Part | Where it lives | Cost |
|---|---|---|
| Map, spots, bait guide, ODWC reports, guides, report-based hotspots | Static files on GitHub Pages (same as today) | $0 |
| Monthly statewide water import | GitHub Action `import-waters.yml` (unchanged schedule) | $0 |
| Accounts, comments, catch reports, certified spot submissions, moderation | **Supabase** (Postgres + Auth), called from the browser | $0 on the free plan |
| Pond rental listings and inquiries | Same Supabase project, separate SQL file, **not enabled** | $0 |

**Why Supabase over Firebase.** Supabase is ordinary Postgres, so access rules live in the database as Row Level Security. That means a visitor can't get around them by editing the JavaScript. I could also test every rule here on a local Postgres. The free plan, checked on supabase.com/pricing on 2026-12-15, includes:
- 50,000 monthly users
- 500 MB database
- 1 GB file storage
- 5 GB egress
- 2 projects

It **pauses after 1 week of inactivity**, and Pro starts at $25/month.

**What stays static.** Everything that exists today stays static. Community features load only when `js/config.js` has a Supabase URL and key. With the file empty, which is how it ships, the site behaves exactly as before. I tested that.

### Questions for you
1. **Do you want community features turned on now?** If yes, create a free Supabase project and send me the **Project URL** and **anon public key**. Both are safe to publish. Never send the `service_role` key.
2. **How should people sign in?** Supabase's built-in email sender only delivers to members of your Supabase team, and only 2 emails an hour ([Supabase SMTP docs](https://supabase.com/docs/guides/auth/auth-smtp), [rate limits](https://supabase.com/docs/guides/auth/rate-limits)). Magic links therefore work for you while testing, but not for the public. My recommendation is **Sign in with Google**: it's free, needs a one-time Google Cloud setup, and is already wired in (`OAUTH_PROVIDERS: ["google"]`). The other route is a custom email (SMTP) provider, which needs your own domain.
3. **Which lakes matter most for guides and hotspots?** I'll research those first.
4. **Pond rentals: do you want them?** I recommend doing them only after talking to a lawyer and an insurance agent (see Phase 4).

---

## Phase 1: Recheck lakes in towns (Enid test). **Built, live**

**Goal:** fix waters that the map missed or duplicated.

**What was wrong and what changed:**

| Problem | Cause (checked in OSM data) | Fix |
|---|---|---|
| Government Springs (Enid) missing | Mapped in OSM as an unnamed pond inside the named park | The import now names an unnamed pond of 0.5 acres or more after the park it sits in. It shows as "Government Springs Park pond". 264 ponds statewide got a name this way. |
| Meadowlake (Enid) missing | The nearest OSM water, 0.45 km away, is an unnamed **golf water hazard**. The lake itself seems unmapped in OSM. | Added from **ODWC Where to Fish** (8.50 acres, City of Enid, Close to Home) as an "ODWC-listed" layer. Golf hazards are now skipped. |
| Beaver County missing | No county boundary for it in the OSM extract | County names now come from Census county boundaries (public domain). All 77 counties load. |
| Duplicates (Eufaula, Keystone, Altus, Guthrie, Optima) | Same lake under two names, or split across counties | Name-variant merge within 8 km. Curated spots carry their exact OSM ids. |
| Holdenville pin | Pin had been placed by a stocking-list name | Now "Holdenville Lake" at the OSM relation position, with access cited to ODWC. |

**Files:** `scripts/build-waters.mjs`, `.github/workflows/import-waters.yml`, `map.js`, `data.js` (`ODWC_LISTED`), `data/town-check.json`. The last one is a per-town debug report; Enid is the only town in it so far.

**Test checklist (done):**
- [x] Search "Meadowlake": the panel shows ODWC acres, operator and source link.
- [x] Search "Holdenville": shows Holdenville Lake and Holdenville Waterworks Lake, once each.
- [x] Waters with an ODWC listing filter on: 16 waters.
- [x] The Action ran green, about 3,948 waters.

**To add another town:** add `["Town", [west, south, east, north]]` to `TOWN_CHECKS` in `build-waters.mjs`, push, and read `data/town-check.json` after the run.

## Phase 2: Tour guide info and catch hotspots. **Built, live**

**Goal:** show guides and "biting now" without making anything up.

- **Guides.** Copied word for word from ODWC's list of [known licensed fishing guides](https://www.wildlifedepartment.com/fishing/fishing-guides) (checked 2026-12-16). Each entry has the business name, the contact and the waters guided exactly as ODWC lists them. 9 guides are matched to our curated lakes. Every guide block says it is listed as licensed by ODWC, not an endorsement, and to confirm the license is current before booking. Oklahoma requires a license to guide for pay ([29 O.S. §4-113A](https://law.justia.com/codes/oklahoma/2019/title-29/section-29-4-113a/)).
- **Hotspots (verified kind).** A water is flagged "Biting now" only when an **ODWC fishing report** rated a species Good or Excellent in the last 21 days. The badge shows the species, rating, date and an ODWC link. Today that's 2 waters, Keystone and Texoma. Turn on the "Biting now" filter to see them.
- **Hotspots (community kind).** Phase 3 adds a separate purple box: "Community reports, last 21 days (not verified)." It counts catch reports per lake and species. It never shows GPS spots.

**Files:** `data.js` (`GUIDES`, `GUIDES_CHECKED`), `app.js` (`guidesHtml`, `hotInfo`), `map.js`, `styles.css`.

**Test checklist (done):**
- [x] The "Biting now" filter shows 2 waters, and each badge has a date and source.
- [x] The Kaw Lake card shows highlights, the ODWC report with its date and source (unchanged), and guides.
- [x] An unsourced "Spring" crappie season on Kaw was removed. It now reads "Season not specified by ODWC".

## Phase 2b: Boat rentals, guides and tours section. **Built, live**

**Goal:** a section where anglers can find a boat to rent or a licensed guide.

- **Boat rentals.** There are 7 marinas. Each one's TravelOK listing (the state tourism site) names the boat rentals it offers. I checked them on 2026-12-16.

  | Marina | Lake |
  |---|---|
  | Paradise Cove | Fort Gibson |
  | Burnt Cabin | Tenkiller |
  | Cookson Bend | Tenkiller |
  | Sixshooter | Tenkiller |
  | Pier 51 | Keystone |
  | Xtreme Cove | Eufaula |
  | Willow Springs | Texoma |

  The section shows the rental types, phone number and a link to each listing. I left out prices because they change. The page says "call ahead". Marinas at Keystone, Eufaula and Texoma also appear on those spot cards.
- **Guides and tours.** The 9 guides copied from ODWC's licensed-guide list, with a note that ODWC lists many more.
- **Not covered yet:** Grand Lake, Broken Bow and many other lakes. I'll add more only from listings that actually name rentals.

**Files:** `data.js` (`BOAT_RENTALS`, `RENTALS_CHECKED`), `app.js` (`rentalsHtml`, `rentalsGuidesHtml`), `index.html` (`#rentals` and the nav link), `styles.css`.

## Phase 2c: Best recent spots. **ODWC part live; angler part built, not live**

**Goal:** one place to see where fishing has been best lately, with angler photos, videos and memes.

- **From ODWC (live now).** Every water with an ODWC fishing report is ranked. Waters with a Good or Excellent rating in the last 21 days come first, then the newest reports. Each entry shows the report date, ratings and source. Reports older than 21 days get an "Older than 21 days" label.
- **From anglers (turns on with Supabase).**
  - **Ranking:** the top 10 waters by catch reports plus posts in the last 14 days. Database view: `best_spots_community`.
  - **Gallery:** the latest 24 photos, memes and video links, each with a Report button.
  - **Share form:** choose a water by name, choose the type, add a caption.
- **Costs and limits.** Supabase's free plan has 1 GB of storage and 5 GB of egress a month. To stay free:
  - Photos are shrunk to 1,600 px JPEG, usually well under 1 MB, with a 2 MB cap.
  - **Videos are links** (YouTube, TikTok, Instagram, Facebook), not uploads. A few uploaded videos would use up the free plan.
- **Privacy.** Redrawing photos in the browser before upload **removes their hidden GPS and camera data**, so a photo doesn't give away someone's exact spot.
- **Moderation.**
  - Posts from regular users wait for your approval in `admin.html`.
  - Certified anglers and admins post straight away.
  - 3 reports hide any post.
  - Deleting a post also deletes its file.
- **Rules shown on the form.** No faces without permission, no private property, nothing the poster didn't make.

**Files:**
- `supabase/schema.sql` adds the `media_posts` table, the `media_public` and `best_spots_community` views, the "media" storage bucket (public, images only, 2 MB) and storage rules: you can upload only into your own folder, and banned users can't upload.
- `js/community.js` adds `renderBest`, `postMedia` and `cleanImage`.
- `admin.html` adds a "Photos, memes and videos waiting" section.
- `index.html` adds the `#best` section; `styles.css` styles it.

**Test checklist:**
- [x] (Local Postgres) A user can upload only into their own folder.
- [x] (Local Postgres) A post can't point at someone else's file.
- [x] (Local Postgres) Video links from other sites are rejected.
- [x] (Local Postgres) A user can't post as visible: user posts start pending, certified posts start visible.
- [x] (Local Postgres) Admin approval shows the post. A banned user can't upload.
- [x] (Local Postgres) The ranking view counts reports and posts.
- [x] (Browser, fake client) The ranking and gallery render.
- [x] (Browser, fake client) Picking a water works. A 3000×2000 photo shrinks to about 11 KB before upload. The "waits for admin check" message shows. The video-link field swaps in.
- [x] With config empty, the section shows a "Coming soon" note and nothing else changes.
- [ ] After Supabase setup: post a real phone photo, approve it, and confirm it shows. Download the file and confirm it has no GPS data.

## Phase 3: Comments, catch reports, certified users. **Built and tested locally, not live**

**Goal:** let people comment and report catches, and let trusted users add spots, safely.

### Roles

| Role | Can do | How you get it |
|---|---|---|
| Visitor (not signed in) | Read visible comments, community hotspots and approved spots | — |
| Registered (`user`) | Comment, report catches, flag posts, request certification, delete own posts, change display name | Sign in |
| Certified (`certified`) | All of the above, plus **submit new public spots** for review | An admin approves the user's request |
| Admin (`admin`) | Hide, restore or delete anything; approve spots and certifications; ban users | You run one SQL line once (below) |
| Banned | Read only | Admin action |

**Certification process.** A user writes why they should be certified (experience, waters they know). It appears in `admin.html`, where you approve or reject it. Approving it upgrades the user automatically.

**Moderation:**
- Every comment has a **Report** button with these reasons: spam, rude, unsafe, private property, wrong info, other.
- **3 reports from different people hide a post automatically** until you review it.
- Admins can hide a comment straight from the map panel.
- `admin.html` lists reported items, waiting spots, certification requests and hidden comments. Each has Keep, Hide, Delete, Approve or Reject buttons.

**Spam protection (enforced in the database):**
- Per-user hourly limits: 5 comments, 10 catch reports, 20 flags, 3 spot submissions, 1 certification request.
- Length limits on every text field.
- Catch dates can't be more than 60 days old or in the future.
- Spot pins must fall inside Oklahoma's bounding box.
- A spot needs an `https://` source link and a ticked box saying it's public or legal-access water.
- Supabase Auth adds its own sign-in rate limits.

**Privacy (what is stored):**
- Email: kept only by Supabase Auth, used to sign in and never shown. With Google sign-in, Supabase receives your Google email and name.
- Display name: chosen by the user.
- Posts: the text and the lake id.
- Catch reports: tied to the **lake, not a GPS point**.
- No phone, address, location history or analytics.

This text appears next to the sign-in box.

### Schema

| Table | Key columns | Who reads | Who writes |
|---|---|---|---|
| `profiles` | id (= auth user), display_name, role, banned | Everyone (name only) | User: display_name only. Admin: role and ban via `set_user_role()` |
| `comments` | water_id, user_id, body (2–1000), status visible/hidden | Visible to all; own and hidden to author and admin | Signed-in, not banned. Delete: author or admin. Status: admin |
| `catch_reports` | water_id, species (fixed list), caught_on, bait, note, status | Same as comments | Same as comments |
| `flags` | target_type comment/catch/spot, target_id, reason; unique per user | Admin only | Signed-in |
| `media_posts` | water_id, kind photo/meme/video_link, storage_path (own folder) or video_url (approved sites), caption, status pending/visible/hidden | Visible to all; own and pending to author and admin | Signed-in, not banned. Status forced by role. Delete: author or admin |
| `spot_submissions` | name, county, lat, lng, access_type, source_url, description, public_attested, status pending/approved/rejected/hidden | Approved to all; own to author; all to admin | **Certified or admin** insert (always pending). Status: admin |
| `certification_requests` | user_id, reason, status | Own and admin | Users with role `user`. Status: admin |
| View `comments_public` | comment and display name, visible only | Everyone | — |
| View `best_spots_community` | water_id, catch_reports, posts, score (last 14 days, top 20) | Everyone | — |
| View `catch_hotspots` | water_id, species, count, latest (last 21 days) | Everyone | — |

`water_id` uses the site's existing ids: `kaw-lake`, `odwc-meadowlake-park` or `way/123…`.

### Files (one at a time)

1. **`supabase/schema.sql`.** Paste it into Supabase, SQL Editor, then Run. It holds the tables, triggers, RLS policies and column grants, and it's safe to re-run.
2. **`js/config.js`.** Paste in the URL, the anon key and (optionally) `OAUTH_PROVIDERS: ["google"]`. Blank means the features are off.
3. **`js/community.js`.** Loads supabase-js from the jsDelivr CDN. It draws the Community box in the map panel: sign-in, comments, catch reports, Report, the certification request and the certified spot form. It also adds approved spots to the map with a purple ring.
4. **`admin.html`.** The moderation queue, at `/ok-fishing/admin.html`, marked `noindex`.
5. **`map.js`** (small change). Adds the `#community-slot` placeholder and fires a `water-selected` event. It also shows community spots as "Suggested by a certified angler, approved by admin, **Not checked by ODWC**".
6. **`index.html`.** Two new script tags. **`styles.css`.** Community styles in the same palette, plus a purple "User posts, not verified" badge.
7. **`supabase/tests/`.** The local test scripts I ran.

### Turning it on (your steps, about 20 minutes)
1. Go to supabase.com, choose New project (free), and pick the region closest to Oklahoma.
2. Open SQL Editor, paste all of `supabase/schema.sql`, and click Run.
3. In Authentication, open URL Configuration. Set Site URL to `https://raymond13441-bit.github.io/ok-fishing/` and add it to the Redirect URLs.
4. Optional: in Authentication, open Providers and enable Google. Supabase shows the Google Cloud steps there.
5. Send me the Project URL and anon key. I'll put them in `js/config.js` and push.
6. Sign in on the site once, then run this in the SQL Editor:
   `update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR-EMAIL');`

### Test checklist
Done locally on Postgres 16, with a stand-in for Supabase's `auth` schema:
- [x] A visitor can't post (permission denied).
- [x] A user can post a comment and a catch report.
- [x] A user **can't set their own role to admin** (permission denied).
- [x] A user can rename themselves.
- [x] A user can't submit a spot. A certified user can.
- [x] A spot outside Oklahoma or without the public-access box is rejected.
- [x] A certified user can't approve their own spot.
- [x] A visitor can't read flags.
- [x] 3 flags hide a comment. The author still sees it, and the admin can restore it.
- [x] Approving a certification upgrades the user.
- [x] A banned user can't post or call admin functions.
- [x] The 6th comment in an hour is blocked. A second certification request in an hour is blocked.
- [x] The schema applies twice without errors.

Done in the browser at phone width, with a fake Supabase client:
- [x] With config empty: no CDN request, no errors, the page is unchanged, and admin.html says "not set up".
- [x] With config set: the Community box renders, user HTML is escaped, posting adds a comment, the certification form shows only for `user`, the spot form shows only for certified users, and approved spots appear on the map.

**Not yet tested:** against a real Supabase project, including the email or Google sign-in round trip. Run these after setup:
- [ ] Sign in on a phone and post a comment. Sign out. Is the comment still visible?
- [ ] Report a comment from 3 test accounts. Is it hidden?
- [ ] Request certification, approve it in admin.html, and check the spot form appears.
- [ ] Submit a spot, approve it, and check the purple pin.

## Phase 4: Pond rentals. **Feasibility plus schema, not enabled**

**Goal:** let landowners list ponds, and let anglers ask about them. **MVP = an inquiry form only. No booking and no payments.**

### What I could verify
- **Fishing license.** ODWC's FAQ says fishing a neighborhood or private pond "in most all cases a fishing license is required." Under the Farm Pond Stocking Program, "landowners and their immediate family are exempt." ([ODWC FAQ](https://wildlifedepartment.com/fishing/regs/frequently-asked-questions-fishing)) Listings should show a notice: "Anglers must follow ODWC license rules. Check current rules." It should not state the rules themselves.
- **Landowner liability.** Oklahoma's recreational-use statute ([76 O.S. §10.1](https://law.justia.com/codes/oklahoma/title-76/section-76-10-1/)) says a landowner who lets the public use land for recreation "owes no duty of care…". **That protection doesn't apply if "any charge is made or is usually made"** for the use, or if a for-profit activity runs on the land. No dollar threshold is stated. **So a paid pond rental likely loses this protection.** That's the biggest reason to get legal advice before taking money. Farm and ranch land has a separate act I haven't reviewed.
- **Guiding.** Taking people fishing for pay needs a guide license, but landowners and agricultural lessees on their own property are exempt ([29 O.S. §4-113A(D)](https://law.justia.com/codes/oklahoma/2019/title-29/section-29-4-113a/)).

### Listing design (in `supabase/ponds.sql`)
- **Fields:** title, county, nearest town, an **approximate** location (rounded to about 1 km so the gate isn't public), acres, species, rules, price note (free text), amenities, up to 6 photos (Supabase Storage paths), a box confirming the owner read the license notice, and a box attesting "I own or lease this land and may allow fishing."
- **Owner verification:** every listing starts `pending` and `unverified`. Only an admin can make it `active` or `verified`, through `set_listing_status()`. Owners can't change those columns. To verify, ask for county assessor parcel info, or a lease, matching the location. That's a manual check.
- **Availability:** free text in the inquiry ("dates wanted"). No calendar in the MVP.
- **Inquiries:** fields are listing, dates wanted, party size, message, and the contact the angler chooses to share. Only the angler, the pond owner and admins can read them. Limit: 5 per hour. The owner replies outside the site.
- **Payments:** none. If added later, use a processor such as Stripe so the site never touches card data. That's a separate decision after legal review.

**Test checklist (done locally):**
- [x] An owner creates a pending listing and can't make it active.
- [x] No inquiries are allowed on a pending listing.
- [x] After admin activation, an inquiry works, the owner sees it, and a third party sees nothing.
- [x] Visitors see active listings only and can't read inquiries.

**Not built yet:** the listing page UI and the photo upload. I'll build those after you decide to go ahead.

### Ask a professional before launching rentals
- Does charging a fee remove the §10.1 protection for the landowner? What waiver or release language holds up in Oklahoma?
- Does **the website** take on liability by listing ponds? This shapes the Terms of Use, the disclaimer and whether you need an LLC.
- Insurance for landowners (and for you, if you ever take a cut).
- Sales tax or lodging tax on rental fees, and 1099 reporting if payments ever pass through you.
- Water-safety items: life jackets, kids, swimming.

---

## Risks
- **Free-plan pause.** Supabase pauses a free project after a week of inactivity. Community features then stop until you un-pause it in the dashboard. The static map keeps working.
- **Moderation load.** Posts are public right away. Auto-hide covers abuse only after 3 reports, so check admin.html weekly.
- **Unverified user content.** Community posts and spots are labeled "not verified" everywhere, but users can still be wrong about access. Spot approval needs a source link, and you are the final check.
- **Private property.** Users might post private ponds. The attestation box, the "private property" report reason and admin review reduce this but can't prevent it.
- **Image abuse.** Memes and photos can be offensive or copyrighted. Pre-approval for regular users and the Report button help, but you must check the queue. If storage fills up (1 GB free), delete old posts or upgrade.
- **CDN dependency.** supabase-js loads from jsDelivr. If that CDN is down, community features fail and the map still works.
- **Sign-in email.** The built-in sender won't reach the public (see Question 2).

## Items you must verify
- [ ] **Meadowlake pin.** The ODWC embedded-map position was used. Confirm it's on the water.
- [ ] **Holdenville.** The ODWC stocking entry "Holdenville City" was matched to Holdenville Lake by name and county. Confirm that's the same water.
- [ ] **Guide list freshness.** The ODWC list has no date, and I matched only 9 of about 240 rows. Re-check before relying on it.
- [ ] **Other Enid Close-to-Home sites.** Crosslin Park and City of Enid Water Works aren't in the ODWC-listed layer yet. Many ODWC directory waters still need to be added by hand, county by county. Asking ODWC for a CSV would be faster.
- [ ] **Legal review** before any paid pond rentals (above).
- [ ] **Regulations.** The site still doesn't state limits or rules. It links to ODWC regulations. Check current regulations and license rules before every trip.
