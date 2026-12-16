// ---------------------------------------------------------------
// app.js : the "pocket guide" app shell.
//   - tabs (Today, Map, Species, Trip, Community) driven by the URL hash
//   - Today: best bet, species rail, report freshness, saved lakes
//   - lake card bottom sheet (opens from any tab)
//   - species pages, trip tools, live weather (National Weather Service)
// Data comes from data.js. RULE: every fact shown as Verified/ODWC links its source.
// ---------------------------------------------------------------

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = id => document.getElementById(id);
const DAY = 86400000;
const daysAgo = date => Math.floor((Date.now() - new Date(date + "T12:00:00").getTime()) / DAY);
const niceDate = date => new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const agoText = d => d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
const mapsLink = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

// Turn a source key like "odwcStocking2025" into a clickable link
function sourceLink(key) {
  const s = SOURCES[key];
  if (!s) return "<em>(source missing, do not trust)</em>";
  return `<a href="${s.url}" target="_blank" rel="noopener">${s.name}</a>`;
}

// ---------- Report heat ----------
const HOT_DAYS = 21;      // "Biting now" = Good/Excellent ODWC report within 3 weeks
const RECENT_DAYS = 60;   // "Recent report" on the map
const HOT_RATINGS = new Set(["Good", "Excellent"]);
const RATING_SCORE = { Excellent: 4, Good: 3, Fair: 2, Slow: 1, Poor: 0 };

const latestReport = w => (w.reports || []).slice().sort((a, b) => b.date.localeCompare(a.date))[0];
function hotInfo(water) {
  const hits = [];
  for (const r of water.reports || []) {
    if (daysAgo(r.date) > HOT_DAYS) continue;
    for (const c of r.catches) if (HOT_RATINGS.has(c.rating)) hits.push({ species: c.species, rating: c.rating, date: r.date, source: r.source });
  }
  return hits;
}
function heatOf(w) {
  if (w.hot && w.hot.length) return "hot";
  const r = latestReport(w);
  if (r && daysAgo(r.date) <= RECENT_DAYS) return "recent";
  if (w.curated || w.odwc || w.community) return "sourced";
  return "none";
}
function hotBadgeHtml(water) {
  const hot = hotInfo(water);
  if (!hot.length) return "";
  return `<p class="hot-badge" title="From ODWC fishing reports in the last ${HOT_DAYS} days">🔥 Biting now: ${hot.map(h => `${h.species} (${h.rating})`).join("; ")}</p>`;
}
function reportAgeHtml(water) {
  const r = latestReport(water);
  if (!r) return "";
  const d = daysAgo(r.date);
  return `<a class="age-chip ${d > HOT_DAYS ? "stale" : ""}" href="${SOURCES[r.source].url}" target="_blank" rel="noopener">ODWC report, ${niceDate(r.date)} · ${agoText(d)}</a>`;
}

// ---------- Card blocks (all cited) ----------
function stockingHtml(water) {
  if (!water.stocking || water.stocking.length === 0) return "";
  const rows = water.stocking.map(s => `
    <li><strong>${s.species}</strong>: ${s.number.toLocaleString()} fish, ${s.sizeInches} in (${s.year})
      <small class="src">Source: ${sourceLink(s.source)}</small></li>`).join("");
  return `<div class="block verified"><h4><span class="badge badge-verified">Verified</span> Stocking</h4><ul>${rows}</ul></div>`;
}
function highlightsHtml(water) {
  if (!water.highlights || water.highlights.length === 0) return "";
  const rows = water.highlights.map(h => `
    <li><strong>${h.species}</strong>: ${h.season}<br>${h.where}
      <small class="src">Source: ${sourceLink(h.source)}</small></li>`).join("");
  return `<div class="block report"><h4><span class="badge badge-report">ODWC</span> Species and seasons</h4><ul>${rows}</ul></div>`;
}
function levelHtml(water) {
  if (!water.usgsSiteId) return "";
  return `<div class="block verified"><h4><span class="badge badge-verified">Verified</span> Water level</h4>
    <p>Gage: ${sourceLink(water.gageSource)}<br><small>Live reading coming soon.</small></p></div>`;
}
// Lake-by-lake bait from ODWC fishing reports (keeps the date + source on every report)
function reportsHtml(water) {
  const reports = water.reports || [];
  if (reports.length === 0) return "";
  return `<div class="block report"><h4><span class="badge badge-report">ODWC report</span> Baits working lately</h4>` +
    reports.map(r => `
    <p><strong>${r.date}</strong>: ${r.conditions}</p>
    <ul>${r.catches.map(c => `<li><strong>${c.species}</strong> (${c.rating}): ${c.baits}</li>`).join("")}</ul>
    <small class="src">Source: ${sourceLink(r.source)}. A snapshot from that date, not a guarantee.</small>`).join("") + `</div>`;
}
function accessHtml(water) {
  if (!water.facilities && !water.permits) return "";
  return `<div class="block verified"><h4><span class="badge badge-verified">Verified</span> Access and facilities</h4>
    ${water.accessTypes ? `<p class="chips">${water.accessTypes.map(a => `<span class="chip">${a}</span>`).join("")}</p>` : ""}
    ${water.facilities ? `<p>${water.facilities} <small class="src">Source: ${sourceLink(water.facilitiesSource)}</small></p>` : ""}
    ${water.permits ? `<p><strong>Permits:</strong> ${water.permits} <small class="src">Source: ${sourceLink(water.permitsSource)}</small></p>` : ""}
  </div>`;
}
const guidesFor = id => (typeof GUIDES !== "undefined" ? GUIDES : []).filter(g => g.waterIds.includes(id));
const rentalsFor = id => (typeof BOAT_RENTALS !== "undefined" ? BOAT_RENTALS : []).filter(r => r.waterIds.includes(id));
const telLink = phone => `<a href="tel:${phone.replace(/[^0-9]/g, "")}">${phone}</a>`;
function guidesHtml(water) {
  const list = guidesFor(water.id);
  if (!list.length) return "";
  return `<div class="block report"><h4><span class="badge badge-report">ODWC list</span> Licensed fishing guides</h4>
    <ul>${list.map(g => `<li><strong>${g.business}</strong>, ${telLink(g.phone)}<br><small>Waters guided (as listed by ODWC): ${g.watersGuided}</small></li>`).join("")}</ul>
    <small class="src">Source: ${sourceLink("odwcGuides")}, checked ${GUIDES_CHECKED}. Listed as licensed by ODWC; not an endorsement. Confirm the license is current before you book. The ODWC list may include more guides for this water.</small></div>`;
}
function rentalsHtml(water) {
  const list = rentalsFor(water.id);
  if (!list.length) return "";
  return `<div class="block verified"><h4><span class="badge badge-verified">Verified</span> Boat rentals</h4>
    <ul>${list.map(r => `<li><strong>${r.business}</strong>, ${r.town}, ${telLink(r.phone)}<br><small>${r.rentals.join(", ")} · <a href="${r.url}" target="_blank" rel="noopener">TravelOK listing</a></small></li>`).join("")}</ul>
    <small class="src">Checked ${RENTALS_CHECKED}. Call ahead for prices and availability.</small></div>`;
}
function guideHtml(water) {
  if (!water.guideNotes || water.guideNotes.length === 0) return "";
  return `<div class="block guide"><h4><span class="badge badge-guide">Guide note</span> Tips</h4><ul>${water.guideNotes.map(n => `<li>${n}</li>`).join("")}</ul></div>`;
}
function locationHtml(water) {
  if (!water.lat) return "";
  return `<p class="small muted">Location: ${water.lat}, ${water.lng} ·
    pin source: ${sourceLink(water.locationSource)}${water.locationNote ? "<br>" + water.locationNote : ""}</p>`;
}
function photoHtml(water, cls = "card-photo") {
  const p = water.photo;
  if (!p) return `<div class="${cls} card-photo-empty" aria-hidden="true"><span>${water.type}</span></div>`;
  const license = p.licenseUrl ? `<a href="${p.licenseUrl}" target="_blank" rel="noopener">${p.license}</a>` : p.license;
  return `<figure class="${cls}">
      <img src="${commonsImg(p.file, 800)}" alt="${p.alt}" loading="lazy" decoding="async" width="800" height="500">
      <figcaption>Photo: ${p.author}, ${license}, <a href="${commonsPage(p.file)}" target="_blank" rel="noopener">Commons</a></figcaption>
    </figure>`;
}
function speciesList(water) {
  const names = [
    ...(water.highlights || []).map(h => h.species),
    ...(water.stocking || []).map(s => s.species),
    ...(water.reports || []).flatMap(r => r.catches.map(c => c.species)),
    ...(water.species || [])
  ];
  return [...new Set(names)];
}

// "Fish it like this": plain steps built only from the latest ODWC report (verbatim baits)
function fishItHtml(water) {
  const r = latestReport(water);
  if (!r) return "";
  const steps = r.catches.slice().sort((a, b) => (RATING_SCORE[b.rating] ?? 0) - (RATING_SCORE[a.rating] ?? 0));
  return `<div class="block fish-it"><h4><span class="badge badge-report">ODWC</span> Fish it like this</h4>
    <p class="small"><strong>Water:</strong> ${r.conditions}</p>
    <ol>${steps.map(c => `<li><strong>${c.species}</strong> <span class="rating r-${c.rating.toLowerCase()}">${c.rating}</span><br>Use ${c.baits}.</li>`).join("")}</ol>
    <small class="src">From ${sourceLink(r.source)}, ${niceDate(r.date)} (${agoText(daysAgo(r.date))}). What ODWC saw working that week, not a guarantee.</small></div>`;
}

// ---------- Researched-spot cards (Species tab list) ----------
function cardHtml(water) {
  const species = speciesList(water).slice(0, 4);
  const place = [water.town, water.county ? `${water.county} County` : ""].filter(Boolean).join(" · ");
  return `
  <article class="spot-card" id="${water.id}">
    <a class="card-link" href="#lake/${water.id}" aria-label="Open ${esc(water.name)}">
      ${photoHtml(water)}
    </a>
    <div class="card-body">
      <p class="card-type">${water.type}${water.access && water.access !== "unknown" ? " · " + water.access : ""}</p>
      <h3><a href="#lake/${water.id}">${water.name}</a></h3>
      <p class="card-place">${place}</p>
      ${hotBadgeHtml(water)} ${reportAgeHtml(water)}
      ${species.length ? `<p class="chips">${species.map(s => `<span class="chip chip-fish">${s}</span>`).join("")}</p>` : ""}
    </div>
  </article>`;
}
function renderList(filterText) {
  const q = (filterText || "").toLowerCase().trim();
  const ordered = [...WATERS].sort((a, b) => (b.description ? 1 : 0) - (a.description ? 1 : 0));
  const hits = ordered.filter(w => [w.name, w.county, w.town, w.type, ...speciesList(w),
    ...(w.reports || []).flatMap(r => r.catches.map(c => c.baits))].join(" ").toLowerCase().includes(q));
  $("water-list").innerHTML = hits.length ? hits.map(cardHtml).join("") : "<p class='muted'>No spots match that search.</p>";
}

// ---------- Species definitions (field guide) ----------
const SPECIES_DEFS = [
  { key: "crappie", name: "Crappie", match: /crappie/i, bait: ["Crappie"] },
  { key: "catfish", name: "Catfish", match: /catfish/i, bait: ["Blue catfish", "Channel catfish", "Flathead catfish"] },
  { key: "largemouth", name: "Largemouth bass", match: /largemouth|black bass/i, bait: [],
    missing: "We haven't added an ODWC bass angler guide yet. The lake reports below still list baits that are working." },
  { key: "white-bass", name: "White bass", match: /white bass/i, bait: ["White bass"] },
  { key: "striper", name: "Striped and hybrid bass", match: /strip|hybrid/i, bait: ["Striped and hybrid striped bass"] },
  { key: "trout", name: "Trout", match: /trout/i, bait: [], special: "trout",
    missing: "No ODWC trout bait guide entered yet." },
  { key: "paddlefish", name: "Paddlefish (spoonbill)", match: /paddlefish|spoonbill/i, bait: [], special: "paddlefish",
    missing: "No paddlefish bait list here. See the ODWC paddlefish angler guide for methods." },
  { key: "sunfish", name: "Sunfish", match: /sunfish|bluegill|redear/i, bait: ["Sunfish (bluegill etc.)"], beginner: true },
  { key: "gar", name: "Gar", match: /\bgar\b/i, bait: [], special: "gar",
    missing: "We haven't researched gar waters yet. Alligator gar have their own rules; check the ODWC limits page." }
];
const REGS_LINKS = {
  base: ["odwcLimits", "odwcLicenses"],
  trout: ["odwcTroutRegs", "odwcTroutAreas"],
  paddlefish: ["odwcPaddlefish", "odwcPaddlefishGuide"],
  gar: []
};

// Waters for a species: dated ODWC reports first (best rating, newest), then researched highlights.
function watersForSpecies(def) {
  const out = [];
  for (const w of WATERS) {
    const r = latestReport(w);
    const c = r && r.catches.filter(x => def.match.test(x.species)).sort((a, b) => (RATING_SCORE[b.rating] ?? 0) - (RATING_SCORE[a.rating] ?? 0))[0];
    if (c) { out.push({ w, kind: "report", rating: c.rating, date: r.date, baits: c.baits, source: r.source }); continue; }
    const h = (w.highlights || []).find(x => def.match.test(x.species));
    if (h) out.push({ w, kind: "highlight", season: h.season, where: h.where, source: h.source });
  }
  const score = x => x.kind === "report"
    ? 100 + (daysAgo(x.date) <= HOT_DAYS ? 50 : 0) + (RATING_SCORE[x.rating] ?? 0) * 10 - daysAgo(x.date) / 10
    : 0;
  return out.sort((a, b) => score(b) - score(a));
}
function speciesWaterRow(x) {
  if (x.kind === "report") {
    const hot = daysAgo(x.date) <= HOT_DAYS && HOT_RATINGS.has(x.rating);
    return `<li><a href="#lake/${x.w.id}"><strong>${x.w.name}</strong></a> ${hot ? "<span class='mini-hot'>🔥</span>" : ""}
      <span class="rating r-${x.rating.toLowerCase()}">${x.rating}</span>
      <br><small>${x.baits} · ODWC report ${niceDate(x.date)}</small></li>`;
  }
  return `<li><a href="#lake/${x.w.id}"><strong>${x.w.name}</strong></a> <span class="tag">Researched</span>
    <br><small>${x.season} · ${sourceLink(x.source)}</small></li>`;
}

// ---------- Today ----------
let userLoc = null;
function distanceMi(a, b) {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function renderFreshness() {
  const dates = WATERS.flatMap(w => (w.reports || []).map(r => r.date)).sort();
  const newest = dates[dates.length - 1];
  $("freshness").innerHTML = newest
    ? `<span class="fresh-dot ${daysAgo(newest) > 7 ? "stale" : ""}"></span> Newest ODWC report in this guide: <strong>${niceDate(newest)}</strong> (${agoText(daysAgo(newest))}). ${sourceLink("odwcReports")}`
    : "No ODWC reports entered yet.";
}
function bestBetCandidates() {
  const out = [];
  for (const w of WATERS) {
    const r = latestReport(w);
    if (!r) continue;
    const c = r.catches.slice().sort((a, b) => (RATING_SCORE[b.rating] ?? 0) - (RATING_SCORE[a.rating] ?? 0))[0];
    const hot = daysAgo(r.date) <= HOT_DAYS && HOT_RATINGS.has(c.rating);
    out.push({ w, r, c, hot, score: (hot ? 100 : 0) + (RATING_SCORE[c.rating] ?? 0) * 10 - daysAgo(r.date) });
  }
  return out;
}
function renderBestBet() {
  let list = bestBetCandidates();
  if (!list.length) { $("best-bet").innerHTML = "<p>No ODWC reports entered yet.</p>"; return; }
  if (userLoc) list.forEach(x => x.mi = distanceMi(userLoc, x.w));
  list.sort((a, b) => userLoc && a.hot === b.hot ? a.mi - b.mi : b.score - a.score);
  const b = list[0];
  const bb = $("best-bet");
  bb.classList.remove("skeleton");
  bb.innerHTML = `
    ${b.w.photo ? `<img class="bb-img" src="${commonsImg(b.w.photo.file, 900)}" alt="${b.w.photo.alt}">` : ""}
    <div class="bb-shade"></div>
    <div class="bb-content">
      <p class="bb-eyebrow">${userLoc ? `Best bet near you · ${Math.round(b.mi)} mi` : "Best bet in Oklahoma"}</p>
      <h2 class="bb-title">${b.w.name}</h2>
      <p class="bb-line"><span class="bb-species">${b.c.species}</span> ${b.hot ? `<span class="bb-hot">🔥 Biting now</span>` : `<span class="bb-stale">${b.c.rating}, latest report</span>`}</p>
      <p class="bb-bait">Top bait: ${b.c.baits}</p>
      <p class="bb-src">ODWC report, ${niceDate(b.r.date)} (${agoText(daysAgo(b.r.date))}) · <a href="${SOURCES[b.r.source].url}" target="_blank" rel="noopener">source</a></p>
      <p class="btn-row">
        <a class="btn btn-primary" href="${mapsLink(b.w.lat, b.w.lng)}" target="_blank" rel="noopener">Directions</a>
        <a class="btn btn-ghost" href="#lake/${b.w.id}">Lake card</a>
      </p>
    </div>
    ${b.w.photo ? `<p class="bb-credit">Photo: ${b.w.photo.author}, ${b.w.photo.license}</p>` : ""}`;
}
const RAIL_KEYS = ["trout", "paddlefish", "crappie", "catfish", "white-bass", "striper", "largemouth", "sunfish"];
function renderRail() {
  $("species-rail").innerHTML = RAIL_KEYS.map(k => SPECIES_DEFS.find(d => d.key === k)).map(def => {
    const top = watersForSpecies(def).slice(0, 3);
    return `<article class="rail-card">
      <h3><a href="#species/${def.key}">${def.name}</a></h3>
      ${top.length ? `<ol class="rail-list">${top.map(speciesWaterRow).join("")}</ol>` : `<p class="small muted">No sourced waters yet.</p>`}
      <a class="rail-more" href="#species/${def.key}">Field guide →</a>
    </article>`;
  }).join("");
}

// ---------- Saved lakes (stored only on this phone) ----------
const SAVED_KEY = "okf-saved";
const getSaved = () => { try { return JSON.parse(localStorage.getItem(SAVED_KEY)) || []; } catch { return []; } };
const isSaved = id => getSaved().some(s => s.id === id);
function toggleSaved(w) {
  const list = getSaved();
  const next = isSaved(w.id) ? list.filter(s => s.id !== w.id) : [...list, { id: w.id, name: w.name }];
  localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  renderSaved();
}
function renderSaved() {
  const list = getSaved();
  $("saved-list").innerHTML = list.length
    ? list.map(s => `<a class="saved-chip" href="#lake/${esc(s.id)}">★ ${esc(s.name)}</a>`).join("")
    : `<p class="small muted">Tap ☆ Save on any lake card. Saved lakes open even without signal.</p>`;
}

// ---------- Lake card bottom sheet ----------
let currentWater = null;
function findWater(id) {
  const curated = WATERS.find(w => w.id === id);
  if (curated) return { ...curated, curated: true, hot: hotInfo(curated) };
  if (typeof ALL !== "undefined") { const w = ALL.find(x => x.id === id); if (w) return w; }
  const o = (typeof ODWC_LISTED !== "undefined" ? ODWC_LISTED : []).find(x => x.id === id);
  return o ? { ...o, odwc: true } : null;
}
function genericBodyHtml(w) {
  const size = w.acres ? `${Number(w.acres).toLocaleString()} acres (mapped area)` : w.miles ? `${w.miles} miles mapped in this county` : "";
  const accessNote = w.community
    ? `Suggested by a certified angler and approved by a site admin. Access type given: ${esc(w.access)}. <strong>Not checked by ODWC.</strong> Confirm before you go.`
    : w.odwc
    ? `Public access: <strong>listed by ODWC</strong>${w.program ? " as a " + esc(w.program) + " site" : ""}. Operator: ${esc(w.operator || "not listed")}.`
    : `Public access: <strong>not verified</strong>. Check ODWC, the lake operator or posted signs before fishing.`;
  const sourceLine = w.community
    ? `Source given by submitter: <a href="${esc(w.url)}" target="_blank" rel="noopener">${esc(w.url)}</a>`
    : w.odwc
    ? `Source: <a href="${esc(w.url)}" target="_blank" rel="noopener">ODWC Where to Fish</a> (checked ${esc(w.checked)})`
    : `Source: <a href="https://www.openstreetmap.org/${esc(w.osm)}" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL)`;
  return `
    ${size ? `<p>${size}</p>` : ""}
    ${w.odwc ? `<p>Species of interest: ${(w.species || []).map(esc).join(", ")}<br>Stocked: ${esc(w.stocked || "not listed")}</p>` : ""}
    ${w.aliases ? `<p class="meta">Also mapped as: ${w.aliases.map(esc).join(", ")}</p>` : ""}
    ${w.description ? `<p>${esc(w.description)}</p>` : ""}
    <p>${accessNote}</p>
    ${w.odwc || w.community ? "" : `<p class="muted">No stocking, reports or notes entered for this water yet.</p>`}
    <p><small>${sourceLine}</small></p>`;
}
function sheetHtml(w) {
  const place = [w.town, w.county ? `${esc(w.county)} County` : ""].filter(Boolean).join(" · ");
  const saved = isSaved(w.id);
  const head = w.curated ? photoHtml(w, "sheet-photo") : `<div class="sheet-photo card-photo-empty"><span>${esc(w.type)}</span></div>`;
  const body = w.curated
    ? [w.description ? `<p class="card-desc">${w.description}</p>` : "", fishItHtml(w), `<div id="conditions" class="block conditions"></div>`,
       highlightsHtml(w), guidesHtml(w), rentalsHtml(w), accessHtml(w), stockingHtml(w), reportsHtml(w), levelHtml(w), guideHtml(w), locationHtml(w)].join("")
    : genericBodyHtml(w) + `<div id="conditions" class="block conditions"></div>`;
  return `${head}
    <div class="sheet-inner">
      <p class="card-type">${esc(w.type)}${w.curated ? " · Researched spot" : w.odwc ? " · Listed by ODWC" : ""}</p>
      <h2 id="sheet-title">${esc(w.name)}</h2>
      <p class="card-place">${place}</p>
      ${w.curated ? hotBadgeHtml(w) + reportAgeHtml(w) : ""}
      <p class="btn-row">
        <a class="btn btn-primary" href="${mapsLink(w.lat, w.lng)}" target="_blank" rel="noopener">Directions</a>
        <button class="btn btn-ghost-dark save-btn" type="button" aria-pressed="${saved}">${saved ? "★ Saved" : "☆ Save"}</button>
        <a class="btn btn-ghost-dark" href="#map" data-focus="${esc(w.id)}">On map</a>
      </p>
      ${body}
      <div id="community-slot"></div>
    </div>`;
}
function openLake(id) {
  const w = typeof id === "object" ? (id.curated ? findWater(id.id) : id) : findWater(id);
  if (!w) return false;
  currentWater = w;
  $("sheet-body").innerHTML = sheetHtml(w);
  const sheet = $("lake-sheet");
  sheet.hidden = false; $("sheet-backdrop").hidden = false;
  sheet.classList.remove("full"); sheet.classList.add("half");
  $("sheet-body").scrollTop = 0;
  sheet.querySelector(".sheet-close").focus({ preventScroll: true });
  document.dispatchEvent(new CustomEvent("water-selected", { detail: { id: w.id, name: w.name } }));
  loadConditions(w);
  return true;
}
function closeSheet() {
  $("lake-sheet").hidden = true; $("sheet-backdrop").hidden = true; currentWater = null;
  if (location.hash.startsWith("#lake/")) history.replaceState(null, "", "#" + (lastView || "today"));
}
$("lake-sheet").addEventListener("click", e => {
  if (e.target.closest(".sheet-close")) return closeSheet();
  if (e.target.closest(".sheet-handle")) { const s = $("lake-sheet"); s.classList.toggle("full"); s.classList.toggle("half"); return; }
  const save = e.target.closest(".save-btn");
  if (save && currentWater) {
    toggleSaved(currentWater);
    const on = isSaved(currentWater.id);
    save.textContent = on ? "★ Saved" : "☆ Save"; save.setAttribute("aria-pressed", on);
  }
  const focus = e.target.closest("[data-focus]");
  if (focus) { window.pendingMapFocus = focus.dataset.focus; }
});
$("sheet-backdrop").addEventListener("click", closeSheet);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("lake-sheet").hidden) closeSheet(); });
// Swipe the handle: up = full, down = half, down again = close
(() => {
  let y0 = null;
  const handle = document.querySelector(".sheet-handle");
  handle.addEventListener("pointerdown", e => { y0 = e.clientY; });
  window.addEventListener("pointerup", e => {
    if (y0 === null) return;
    const dy = e.clientY - y0; y0 = null;
    const s = $("lake-sheet");
    if (dy < -40) { s.classList.add("full"); s.classList.remove("half"); }
    else if (dy > 40) { if (s.classList.contains("full")) { s.classList.remove("full"); s.classList.add("half"); } else closeSheet(); }
  });
})();

// ---------- Live weather: National Weather Service (free, open data) ----------
async function loadConditions(w) {
  const box = $("conditions");
  if (!box || !w.lat) return;
  const key = `okf-wx-${w.lat.toFixed(2)},${w.lng.toFixed(2)}`;
  box.innerHTML = `<h4><span class="badge badge-verified">Live</span> Weather and wind</h4><p class="small muted">Loading the National Weather Service forecast…</p>`;
  const nwsPage = `https://forecast.weather.gov/MapClick.php?lat=${w.lat}&lon=${w.lng}`;
  try {
    let periods;
    const cached = JSON.parse(sessionStorage.getItem(key) || "null");
    if (cached && Date.now() - cached.t < 30 * 60000) periods = cached.periods;
    else {
      const pt = await fetchJson(`https://api.weather.gov/points/${w.lat.toFixed(4)},${w.lng.toFixed(4)}`);
      const fc = await fetchJson(pt.properties.forecastHourly);
      periods = fc.properties.periods.slice(0, 8).map(p => ({ start: p.startTime, temp: p.temperature, unit: p.temperatureUnit, wind: p.windSpeed, dir: p.windDirection, sky: p.shortForecast }));
      sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), periods }));
    }
    if (!currentWater || currentWater.id !== w.id) return;
    const now = periods[0];
    box.innerHTML = `<h4><span class="badge badge-verified">Live</span> Weather and wind</h4>
      <p class="wx-now"><strong>${now.temp}°${now.unit}</strong> · ${esc(now.sky)} · Wind <strong>${esc(now.dir)} ${esc(now.wind)}</strong></p>
      <div class="wx-hours">${periods.slice(1).map(p => `<span><b>${new Date(p.start).toLocaleTimeString("en-US", { hour: "numeric" })}</b>${p.temp}° · ${esc(p.dir)} ${esc(p.wind)}</span>`).join("")}</div>
      <small class="src">Hourly forecast from the <a href="${nwsPage}" target="_blank" rel="noopener">National Weather Service</a> for this pin. On big lakes, wind matters most: check it before you launch.</small>`;
  } catch (e) {
    box.innerHTML = `<h4>Weather and wind</h4><p class="small">Live weather didn't load${navigator.onLine ? "" : " (you're offline)"}. <a href="${nwsPage}" target="_blank" rel="noopener">Open the NWS forecast</a>.</p>`;
  }
}
async function fetchJson(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/geo+json" } });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

// ---------- Species pages ----------
function renderSpeciesIndex() {
  $("species-grid").innerHTML = SPECIES_DEFS.map(def => {
    const n = watersForSpecies(def).length;
    return `<a class="species-tile" href="#species/${def.key}"><strong>${def.name}</strong><span>${n ? `${n} sourced water${n === 1 ? "" : "s"}` : "Coming soon"}</span></a>`;
  }).join("");
}
function renderSpeciesPage(key) {
  const def = SPECIES_DEFS.find(d => d.key === key);
  if (!def) return false;
  const waters = watersForSpecies(def);
  const baits = SPECIES_BAIT.filter(b => def.bait.includes(b.species));
  const regs = [...REGS_LINKS.base, ...(REGS_LINKS[def.special] || [])];
  const ponds = def.key === "sunfish" || def.key === "catfish"
    ? (typeof ODWC_LISTED !== "undefined" ? ODWC_LISTED : []).filter(o => def.match.test(o.stocked + " " + o.species.join(" "))) : [];
  $("species-page").innerHTML = `
    <p><a class="back-link" href="#species">← All species</a></p>
    <h1 class="view-title">${def.name}</h1>
    <div class="panel regs-box">
      <h2>Regs at a glance</h2>
      <p>We don't copy limits or seasons here because they change. Check the current rules before you go:</p>
      <ul>${regs.map(k => `<li>${sourceLink(k)}</li>`).join("")}</ul>
      ${def.special === "paddlefish" ? `<p class="small">Paddlefish have their own rules on ODWC's paddlefish page. Read it before every trip.</p>` : ""}
      ${def.special === "trout" ? `<p class="small">Trout areas and their seasons are listed on ODWC's trout pages.</p>` : ""}
      ${def.special === "gar" ? `<p class="small">Alligator gar are covered on ODWC's statewide limits page.</p>` : ""}
    </div>
    <h2 class="row-title">Best waters right now</h2>
    ${waters.length ? `<ol class="species-waters">${waters.map(speciesWaterRow).join("")}</ol>
      <p class="src small">🔥 = Good or Excellent in an ODWC report from the last ${HOT_DAYS} days. "Researched" = an ODWC angler guide names this water for ${def.name.toLowerCase()}, with a season but no recent report.</p>`
      : `<p class="muted">${def.missing || "No sourced waters yet."}</p>`}
    ${ponds.length ? `<h2 class="row-title">ODWC Close to Home ponds</h2><ul class="species-waters">${ponds.map(o => `<li><a href="#lake/${o.id}"><strong>${o.name}</strong></a>, ${o.town}<br><small>Stocked: ${o.stocked} · <a href="${o.url}" target="_blank" rel="noopener">ODWC</a></small></li>`).join("")}</ul>` : ""}
    <h2 class="row-title">Bait</h2>
    ${baits.length ? baits.map(b => `<div class="block report"><h4><span class="badge badge-report">ODWC</span> ${b.species}</h4><ul>${b.baits.map(x => `<li>${x}</li>`).join("")}</ul><small class="src">Source: ${sourceLink(b.source)}</small></div>`).join("")
      : `<p class="muted">${def.missing || "No ODWC bait guide entered yet."}${def.special === "paddlefish" ? " " + sourceLink("odwcPaddlefishGuide") : ""}</p>`}
    ${def.beginner ? `<div class="block guide"><h4><span class="badge badge-guide">Guide note</span> Good first fish</h4><p>Sunfish bite readily close to shore on simple tackle, which makes them a good fish for kids and beginners. Try a city or Close to Home pond.</p></div>` : ""}`;
  return true;
}

// ---------- Trip: rentals, guides, float plan ----------
function rentalsGuidesHtml() {
  const waterLink = id => { const w = WATERS.find(x => x.id === id); return w ? `<a href="#lake/${w.id}">${w.name}</a>` : ""; };
  const rentals = BOAT_RENTALS.map(r => `
    <article class="info-card">
      <h3>${r.business}</h3>
      <p class="meta">${r.lake} · ${r.town}</p>
      <p class="chips">${r.rentals.map(x => `<span class="chip">${x}</span>`).join("")}</p>
      <p>${telLink(r.phone)} · <a href="${r.url}" target="_blank" rel="noopener">TravelOK listing</a></p>
      ${r.waterIds.length ? `<p class="small">Lake card: ${r.waterIds.map(waterLink).join(", ")}</p>` : ""}
    </article>`).join("");
  const guides = GUIDES.map(g => `
    <article class="info-card">
      <h3>${g.business}</h3>
      <p>${telLink(g.phone)}</p>
      <p class="small">Waters guided (as listed by ODWC): ${g.watersGuided}</p>
    </article>`).join("");
  return `
    <h2 class="row-title"><span class="badge badge-verified">Verified</span> Rent a boat</h2>
    <div class="info-grid">${rentals}</div>
    <p class="src small">From each business's listing on TravelOK, the state tourism site, checked ${RENTALS_CHECKED}. These are the marinas we have checked so far, not every rental in Oklahoma. Call ahead for prices, hours and life jacket rules.</p>
    <h2 class="row-title"><span class="badge badge-report">ODWC list</span> Hire a licensed guide</h2>
    <div class="info-grid">${guides}</div>
    <p class="src small">Copied from ${sourceLink("odwcGuides")}, checked ${GUIDES_CHECKED}. ODWC's list has many more guides than shown here. Listed as licensed by ODWC; not an endorsement. Confirm the license is current before you book.</p>`;
}
$("float-plan").addEventListener("submit", e => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target));
  const [h, m] = v.back.split(":").map(Number);
  const back = new Date(); back.setHours(h, m, 0, 0);
  const msg = `Fishing trip: I'm at ${v.where}. I plan to be back by ${back.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.${v.boat ? " " + v.boat + "." : ""} If you don't hear from me by then, please check on me.`;
  location.href = `sms:?&body=${encodeURIComponent(msg)}`;
});

// ---------- Community tab: ODWC ranking ----------
function bestSpotsHtml() {
  const rows = bestBetCandidates().sort((a, b) => b.score - a.score);
  if (!rows.length) return `<p class="muted">No ODWC fishing reports entered yet.</p>`;
  return `<ol class="best-list">${rows.map(r => `
    <li class="${r.hot ? "is-hot" : ""}">
      <a href="#lake/${r.w.id}"><strong>${r.w.name}</strong></a>
      ${r.hot ? `<span class="hot-badge">🔥 Biting</span>` : daysAgo(r.r.date) > HOT_DAYS ? `<span class="badge badge-guide">Older than ${HOT_DAYS} days</span>` : ""}
      <p class="small">ODWC report ${niceDate(r.r.date)}: ${r.r.catches.map(c => `${c.species} <strong>${c.rating}</strong>`).join(", ")}</p>
      <small class="src">Source: ${sourceLink(r.r.source)}</small>
    </li>`).join("")}</ol>
    <p class="src small">Ranked by ODWC fishing reports: Good or Excellent in the last ${HOT_DAYS} days first, then best rating and newest report. Only waters we have entered reports for are ranked.</p>`;
}

// ---------- Tabs and routing ----------
const VIEWS = ["today", "map", "species", "trip", "community"];
let lastView = "today";
function showView(name) {
  lastView = name;
  document.querySelectorAll(".view").forEach(v => { v.hidden = v.dataset.view !== name; });
  document.querySelectorAll(".tabbar a").forEach(a => a.toggleAttribute("aria-current", a.dataset.tab === name));
  document.body.dataset.view = name;
  document.dispatchEvent(new CustomEvent("view-shown", { detail: name }));
}
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith("lake/")) {
    const id = h.slice(5);
    if (!document.querySelector(".view:not([hidden])")) showView("today");
    if (!openLake(id)) {
      // Imported waters load a moment later; try again once they're in.
      document.addEventListener("waters-loaded", () => openLake(id), { once: true });
    }
    return;
  }
  if (!$("lake-sheet").hidden) { $("lake-sheet").hidden = true; $("sheet-backdrop").hidden = true; }
  if (h.startsWith("species/")) {
    showView("species");
    const ok = renderSpeciesPage(h.slice(8));
    $("species-index").hidden = ok; $("species-page").hidden = !ok;
    window.scrollTo(0, 0);
    return;
  }
  if (h === "species") { $("species-index").hidden = false; $("species-page").hidden = true; }
  // Old links like #kaw-lake open the lake card
  if (!VIEWS.includes(h) && h && WATERS.some(w => w.id === h)) { showView(lastView); openLake(h); return; }
  showView(VIEWS.includes(h) ? h : "today");
  if (h !== "map") window.scrollTo(0, 0);
}

// ---------- Theme (pre-dawn mode) ----------
$("theme-toggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("okf-theme", next);
  $("theme-toggle").setAttribute("aria-label", next === "dark" ? "Switch to daylight mode" : "Switch to pre-dawn dark mode");
});

// ---------- Location (kept on the device) ----------
$("use-location").addEventListener("click", () => {
  if (!navigator.geolocation) return;
  $("use-location").textContent = "📍 Finding you…";
  navigator.geolocation.getCurrentPosition(p => {
    userLoc = { lat: p.coords.latitude, lng: p.coords.longitude };
    document.dispatchEvent(new CustomEvent("user-location", { detail: userLoc }));
    $("use-location").textContent = "📍 Showing best bets near you";
    renderBestBet();
  }, () => { $("use-location").textContent = "📍 Location not available"; }, { maximumAge: 600000, timeout: 10000 });
});

// ---------- Offline banner ----------
const updateOnline = () => { $("offline-note").hidden = navigator.onLine; };
window.addEventListener("online", updateOnline); window.addEventListener("offline", updateOnline);

// ---------- Start ----------
renderFreshness();
renderBestBet();
renderRail();
renderSaved();
renderSpeciesIndex();
renderList("");
$("search").addEventListener("input", e => renderList(e.target.value));
$("rentals-guides-list").innerHTML = rentalsGuidesHtml();
$("best-odwc").innerHTML = bestSpotsHtml();
updateOnline();
window.addEventListener("hashchange", route);
route();
