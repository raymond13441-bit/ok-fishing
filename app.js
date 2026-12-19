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
// Whole calendar days between a report date ("2026-12-13") and today on this phone
const ymdUTC = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
const daysAgo = date => { const [y, m, d] = date.split("-").map(Number); return Math.round((ymdUTC(new Date()) - Date.UTC(y, m - 1, d)) / DAY); };
const niceDate = date => new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const agoText = d => d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
const mapsLink = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

// Turn a source key like "odwcStocking2025" into a clickable link
function sourceLink(key) {
  const s = SOURCES[key];
  if (!s) return "<em>(source missing, do not trust)</em>";
  return `<a class="srclink" href="${s.url}" target="_blank" rel="noopener">${s.name}</a>`;
}
const srcLine = (html) => `<small class="src">${icon("info", { size: 14 })} ${html}</small>`;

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
  return `<p class="hot-badge" title="From ODWC fishing reports in the last ${HOT_DAYS} days">${icon("flame", { size: 18 })} Biting now: ${hot.map(h => `${h.species} (${h.rating})`).join("; ")}</p>`;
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
      ${srcLine(sourceLink(s.source))}</li>`).join("");
  return `<div class="block verified"><h4><span class="badge badge-verified">Verified</span> Stocking</h4><ul>${rows}</ul></div>`;
}
function highlightsHtml(water) {
  if (!water.highlights || water.highlights.length === 0) return "";
  const rows = water.highlights.map(h => `
    <li><strong>${h.species}</strong>: ${h.season}<br>${h.where}
      ${srcLine(sourceLink(h.source))}</li>`).join("");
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
    ${srcLine(sourceLink(r.source))}`).join("") + `</div>`;
}
function accessHtml(water) {
  if (!water.facilities && !water.permits) return "";
  return `<div class="block verified"><h4><span class="badge badge-verified">Verified</span> Access and facilities</h4>
    ${water.accessTypes ? `<p class="chips">${water.accessTypes.map(a => `<span class="chip">${a}</span>`).join("")}</p>` : ""}
    ${water.facilities ? `<p>${water.facilities} ${srcLine(sourceLink(water.facilitiesSource))}</p>` : ""}
    ${water.permits ? `<p><strong>Permits:</strong> ${water.permits} ${srcLine(sourceLink(water.permitsSource))}</p>` : ""}
  </div>`;
}
const guidesFor = id => (typeof GUIDES !== "undefined" ? GUIDES : []).filter(g => g.waterIds.includes(id));
const rentalsFor = id => (typeof BOAT_RENTALS !== "undefined" ? BOAT_RENTALS : []).filter(r => r.waterIds.includes(id));
const telLink = phone => `<a href="tel:${phone.replace(/[^0-9]/g, "")}">${phone}</a>`;
const callBtn = phone => `<a class="btn btn-small btn-call" href="tel:${phone.replace(/[^0-9]/g, "")}">${icon("phone", { size: 18 })}${phone}</a>`;
const lakeLinks = list => list.map(x => x.id ? `<a href="#lake/${x.id}">${x.name}</a>` : x.name).join(", ");
function guidesHtml(water, exceptId) {
  const list = guidesFor(water.id);
  if (!list.length) return "";
  return `<div class="block report"><h4><span class="badge badge-report">ODWC list</span> Licensed guides</h4>
    <ul class="plain">${list.map(g => `<li><strong>${g.business}</strong> ${callBtn(g.phone)}<br><small>Guides (as listed by ODWC): ${lakeLinks(g.waters)}</small></li>`).join("")}</ul>
    ${srcLine(`${sourceLink("odwcGuides")}, checked ${GUIDES_CHECKED}`)}</div>`;
}
function rentalsHtml(water) {
  const list = rentalsFor(water.id);
  if (!list.length) return "";
  return `<div class="block verified"><h4><span class="badge badge-verified">Verified</span> Boat rentals</h4>
    <ul class="plain">${list.map(r => `<li><strong>${r.business}</strong>, ${r.town} ${callBtn(r.phone)}<br><small>${r.rentals.join(", ")}</small> ${srcLine(`<a class="srclink" href="${r.url}" target="_blank" rel="noopener">TravelOK listing</a>, checked ${RENTALS_CHECKED}`)}</li>`).join("")}</ul></div>`;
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
let OUTLINES = {};
fetch("data/outlines.json").then(r => r.ok ? r.json() : null).then(d => {
  if (!d || !d.outlines) return;
  OUTLINES = d.outlines;
  document.dispatchEvent(new CustomEvent("outlines-loaded"));
}).catch(() => {});
function photoSrc(p, width) { return p.key ? `images/${p.key}-${width >= 800 ? 1000 : 480}.jpg` : commonsImg(p.file, width); }
function imgTag(p, width, attrs = "") {
  return `<img src="${photoSrc(p, width)}" data-fallback="${commonsImg(p.file, width)}" onerror="if(this.dataset.fallback&&this.src!==this.dataset.fallback){this.src=this.dataset.fallback}else{this.style.visibility='hidden'}" alt="${p.alt}" ${attrs}>`;
}
function outlineSvg(water) {
  const o = (water.osmIds || []).map(id => OUTLINES[id]).find(Boolean);
  if (!o) return `<svg class="art-waves" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22 Q12 16 25 22 T50 22 T75 22 T100 22 V40 H0Z"/><path d="M0 30 Q12 25 25 30 T50 30 T75 30 T100 30 V40 H0Z"/></svg>`;
  const pad = 6;
  return `<svg class="art-outline" viewBox="${-pad} ${-pad} ${o.w + pad * 2} ${o.h + pad * 2}" aria-hidden="true">${o.paths.map(d => `<path d="${d}" class="${o.kind}"/>`).join("")}</svg>`;
}
function photoHtml(water, cls = "card-photo") {
  const p = water.photo;
  if (!p) {
    const hasOutline = (water.osmIds || []).some(id => OUTLINES[id]);
    return `<figure class="${cls} art" aria-hidden="true">${outlineSvg(water)}${hasOutline ? `<figcaption class="art-credit">Outline © OpenStreetMap</figcaption>` : ""}</figure>`;
  }
  const license = p.licenseUrl ? `<a href="${p.licenseUrl}" target="_blank" rel="noopener">${p.license}</a>` : p.license;
  return `<figure class="${cls}">
      ${imgTag(p, 800, 'loading="lazy" decoding="async" width="800" height="500"')}
      <figcaption>${p.author}, ${license}, <a href="${commonsPage(p.file)}" target="_blank" rel="noopener">Commons</a></figcaption>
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

// ODWC conditions text ("1 ft above normal, falling, clear, 48°F") -> numbers you can scan
function parseConditions(text) {
  const t = String(text || "");
  const temp = t.match(/(\d+)\s*°\s*F/i);
  const lvl = t.match(/(\d+(?:\.\d+)?)\s*(?:ft|feet)\s*(above|below)\s*normal/i);
  const trend = /falling/i.test(t) ? "↓" : /rising/i.test(t) ? "↑" : /stable/i.test(t) ? "→" : "";
  const clarity = (t.match(/\b(clear|murky|muddy|stained|dingy)\b/i) || [])[1];
  return {
    temp: temp ? `${temp[1]}°F` : null,
    level: lvl ? `${lvl[2] === "above" ? "+" : "−"}${lvl[1]} ft` : /normal level/i.test(t) ? "Normal" : null,
    trend, trendWord: trend === "↓" ? "falling" : trend === "↑" ? "rising" : trend === "→" ? "stable" : "",
    clarity: clarity ? clarity[0].toUpperCase() + clarity.slice(1).toLowerCase() : null
  };
}

// "Fish it like this": plain steps built only from the latest ODWC report (verbatim baits)
function fishItHtml(water) {
  const r = latestReport(water);
  if (!r) return "";
  const steps = r.catches.slice().sort((a, b) => (RATING_SCORE[b.rating] ?? 0) - (RATING_SCORE[a.rating] ?? 0));
  return `<div class="block fish-it"><h4><span class="badge badge-report">ODWC</span> Fish it like this</h4>
    ${metricRow(r)}
    <ol>${steps.map(c => `<li><strong>${c.species}</strong> <span class="rating r-${c.rating.toLowerCase()}">${c.rating}</span><br>${c.baits}</li>`).join("")}</ol>
    ${srcLine(`${sourceLink(r.source)}, ${niceDate(r.date)} (${agoText(daysAgo(r.date))})`)}</div>`;
}
// Older reports only: the latest one is already shown in "Fish it like this"
function olderReportsHtml(water) {
  const latest = latestReport(water);
  const older = (water.reports || []).filter(r => r !== latest);
  return older.length ? reportsHtml({ reports: older }) : "";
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
function speciesWaterRow(x, detailed) {
  const dist = userLoc ? `<span class="dist">${Math.round(distanceMi(userLoc, x.w))} mi</span>` : "";
  if (x.kind === "report") {
    const hot = daysAgo(x.date) <= HOT_DAYS && HOT_RATINGS.has(x.rating);
    return `<li class="row"><a href="#lake/${x.w.id}">${x.w.name}</a>${hot ? ` <span class="mini-hot" title="Biting now" role="img" aria-label="Biting now">${icon("flame", { size: 16 })}</span>` : ""}
      <span class="rating r-${x.rating.toLowerCase()}">${x.rating}</span>${dist}
      ${detailed ? `<div class="row-detail">${x.baits} ${srcLine(`${sourceLink(x.source)}, ${niceDate(x.date)}`)}</div>` : ""}</li>`;
  }
  return `<li class="row"><a href="#lake/${x.w.id}">${x.w.name}</a> <span class="rating r-season">${x.season.length > 22 ? "In season guide" : x.season}</span>${dist}
    ${detailed ? `<div class="row-detail">${x.season}. ${x.where} ${srcLine(sourceLink(x.source))}</div>` : ""}</li>`;
}

// ---------- Today ----------
let userLoc = null;
function distanceMi(a, b) {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
// One-line status under the hero: how many lakes are biting, how fresh the newest ODWC report is,
// and how many waters are mapped (count read from data/waters-meta.json, never typed by hand)
let mappedTotal = null;
const shortAgo = d => d <= 0 ? "today" : `${d}d ago`;
function renderFreshness() {
  const reported = WATERS.filter(w => (w.reports || []).length);
  const dates = reported.flatMap(w => w.reports.map(r => r.date)).sort();
  const newest = dates[dates.length - 1];
  const hotCount = WATERS.filter(w => hotInfo(w).length).length;
  const parts = [];
  parts.push(hotCount ? `<strong>${hotCount} lake${hotCount === 1 ? "" : "s"} biting now</strong>` : `<strong>No fresh "Biting now" reports</strong>`);
  if (newest) parts.push(`Updated ${niceDate(newest)} (${shortAgo(daysAgo(newest))})`);
  if (mappedTotal) parts.push(`<a href="#map">${mappedTotal.toLocaleString()} OK waters</a>`);
  $("freshness").innerHTML = `<span class="fresh-dot ${!hotCount || (newest && daysAgo(newest) > 7) ? "stale" : ""}" aria-hidden="true"></span>
    <span class="fresh-text">${parts.join(" · ")}</span>`;
}
function renderHero() {
  const p = PHOTOS.robbersCave;
  $("hero-credit").innerHTML = `Robbers Cave State Park · ${p.author}, <a href="${p.licenseUrl}" target="_blank" rel="noopener">${p.license}</a>, <a href="${commonsPage(p.file)}" target="_blank" rel="noopener">Commons</a>`;
  fetch("data/waters-meta.json").then(r => r.json()).then(m => { mappedTotal = m.total; renderFreshness(); }).catch(() => {});
}

// ---------- Hero search: suggestions as you type ----------
// Curated and ODWC-listed waters match right away; the full mapped list joins once it has loaded.
const heroQ = $("hero-q"), heroResults = $("hero-results");
let heroIdx = -1;
function heroPool() {
  if (typeof ALL !== "undefined" && ALL.length) return ALL;
  return [...WATERS.map(w => ({ ...w, curated: true })), ...(typeof ODWC_LISTED !== "undefined" ? ODWC_LISTED : [])];
}
function renderHeroResults() {
  const q = heroQ.value.trim().toLowerCase();
  heroIdx = -1;
  if (q.length < 2) { heroResults.innerHTML = ""; heroQ.setAttribute("aria-expanded", "false"); return; }
  const score = w => {
    const n = w.name.toLowerCase();
    return (n.startsWith(q) ? 0 : n.includes(" " + q) ? 1 : 2) + (w.curated ? 0 : w.odwc ? 0.5 : 1);
  };
  const hits = heroPool().filter(w => w.name.toLowerCase().includes(q) || String(w.county || "").toLowerCase().includes(q))
    .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name)).slice(0, 6);
  heroResults.innerHTML = hits.length
    ? hits.map((w, i) => `<li role="option" id="hero-opt-${i}"><button type="button" tabindex="-1" data-id="${esc(w.id)}">${esc(w.name)}
        <small>${esc(w.type || "water")}${w.county ? ` · ${esc(w.county)} County` : ""}${w.curated ? " · Researched" : w.odwc ? " · ODWC-listed" : ""}</small></button></li>`).join("")
      + `<li class="results-more"><button type="submit" tabindex="-1">${icon("map", { size: 16 })} Show all matches on the map</button></li>`
    : `<li class="results-empty">No waters match “${esc(heroQ.value.trim())}” yet.</li>`;
  heroQ.setAttribute("aria-expanded", "true");
}
function closeHeroResults() { heroResults.innerHTML = ""; heroQ.setAttribute("aria-expanded", "false"); heroQ.removeAttribute("aria-activedescendant"); }
heroQ.addEventListener("focus", () => { if (typeof ensureWaters === "function") ensureWaters(); }, { once: true });
heroQ.addEventListener("input", renderHeroResults);
document.addEventListener("waters-loaded", () => { if (document.activeElement === heroQ) renderHeroResults(); });
heroQ.addEventListener("keydown", e => {
  const opts = [...heroResults.querySelectorAll("button[data-id]")];
  if (e.key === "Escape") return closeHeroResults();
  if (!opts.length || !["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) return;
  if (e.key === "Enter") { if (heroIdx >= 0) { e.preventDefault(); opts[heroIdx].click(); } return; }
  e.preventDefault();
  heroIdx = (heroIdx + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length;
  opts.forEach((o, i) => o.parentElement.classList.toggle("active", i === heroIdx));
  heroQ.setAttribute("aria-activedescendant", `hero-opt-${heroIdx}`);
});
heroResults.addEventListener("click", e => {
  const b = e.target.closest("button[data-id]"); if (!b) return;
  closeHeroResults(); heroQ.blur();
  location.hash = "#lake/" + encodeURIComponent(b.dataset.id);
});
document.addEventListener("click", e => { if (!e.target.closest("#hero-search")) closeHeroResults(); });
$("hero-search").addEventListener("submit", e => {
  e.preventDefault();
  const q = heroQ.value.trim();
  closeHeroResults();
  location.hash = "#map";
  if (q) setTimeout(() => { const f = $("f-name"); f.value = q; f.dispatchEvent(new Event("input", { bubbles: true })); f.focus(); }, 80);
});

// ---------- Best bets: photo on top, the facts below ----------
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
function metricRow(r) {
  const c = parseConditions(r.conditions);
  const tiles = [
    c.temp && `<div class="metric"><b>${c.temp}</b><span>Water</span></div>`,
    c.level && `<div class="metric"><b>${c.level} ${c.trend}</b><span>${c.trendWord ? c.trendWord[0].toUpperCase() + c.trendWord.slice(1) : "Level"}</span></div>`,
    c.clarity && `<div class="metric"><b>${c.clarity}</b><span>Clarity</span></div>`
  ].filter(Boolean);
  return tiles.length ? `<div class="metrics">${tiles.join("")}</div>` : "";
}
// Top bets, swiped sideways: nearest first once we know where you are, otherwise best rated
function renderBets() {
  const list = bestBetCandidates();
  if (!list.length) { $("bets").innerHTML = "<p>No ODWC reports entered yet.</p>"; renderInSeason(0); return; }
  if (userLoc) list.forEach(x => x.mi = distanceMi(userLoc, x.w));
  list.sort((a, b) => userLoc ? a.mi - b.mi : b.score - a.score);
  $("bets-sub").textContent = userLoc ? "nearest first" : "from ODWC fishing reports";
  $("bets").innerHTML = list.slice(0, 5).map((b, i) => {
    const place = [b.w.county ? `${b.w.county} County` : "", userLoc ? `${Math.round(b.mi)} mi away` : ""].filter(Boolean).join(" · ");
    const pill = `#${i + 1} · ${b.hot ? `${icon("flame", { size: 14 })} Biting now — ${b.c.rating}` : `ODWC report — ${b.c.rating}`}`;
    return `
    <article class="bet-card ${b.hot ? "is-hot" : ""}">
      <a class="bet-photo" href="#lake/${b.w.id}" tabindex="-1" aria-hidden="true">
        ${b.w.photo ? imgTag(b.w.photo, 800, `class="bet-img" ${i ? 'loading="lazy"' : ""}`) : `<div class="bet-img art">${outlineSvg(b.w)}</div>`}
        <span class="bet-pill">${pill}</span>
        ${b.w.photo ? `<small class="bet-credit">${b.w.photo.author}, ${b.w.photo.license}</small>` : ""}
      </a>
      <div class="bet-body">
        <h3 class="bet-title"><a href="#lake/${b.w.id}">${b.w.name}</a></h3>
        ${place ? `<p class="bet-place">${esc(place)}</p>` : ""}
        <p class="bet-species"><strong>${b.c.species}</strong> <span class="rating r-${b.c.rating.toLowerCase()}">${b.c.rating}</span></p>
        ${metricRow(b.r)}
        <p class="bet-bait"><span class="bait-label">Baits (ODWC):</span> ${b.c.baits}</p>
        <div class="bet-foot">
          <a class="bet-src" href="${SOURCES[b.r.source].url}" target="_blank" rel="noopener"><span class="badge badge-report">ODWC</span> ${niceDate(b.r.date)} · ${shortAgo(daysAgo(b.r.date))}</a>
          <a class="icon-btn bet-dir" href="${mapsLink(b.w.lat, b.w.lng)}" target="_blank" rel="noopener" aria-label="Directions to ${esc(b.w.name)}" title="Directions">${icon("directions")}</a>
          <a class="bet-more" href="#lake/${b.w.id}">Details ${icon("arrowRight", { size: 16 })}</a>
        </div>
      </div>
    </article>`;
  }).join("");
  renderInSeason(list.filter(b => b.hot).length);
}

// ---------- In season right now (fallback when few lakes are biting) ----------
// Uses only the season text ODWC wrote for each water (data.js "highlights").
// A highlight counts when that text names the current month (or a range that includes it),
// or says "Year-round". Vague text ("Spring run", "Not specified") is never guessed at.
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function seasonFit(text) {
  const t = String(text || "").toLowerCase();
  const now = new Date().getMonth();
  if (/year-round/.test(t)) return { fit: true, specific: false };
  const found = [...t.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?/g)].map(m => MONTHS.indexOf(m[1]));
  if (!found.length) return { fit: false };
  if (found.length >= 2 && /\b(to|through|until)\b|–|-/.test(t)) {
    const [a, b] = [found[0], found[1]];
    const inRange = a <= b ? now >= a && now <= b : now >= a || now <= b;
    return { fit: inRange, specific: true };
  }
  return { fit: found.includes(now), specific: true };
}
function renderInSeason(hotCount) {
  const box = $("in-season");
  if (hotCount >= 3) { box.hidden = true; return; }
  const picks = [];
  for (const w of WATERS) for (const h of w.highlights || []) {
    const s = seasonFit(h.season);
    if (s.fit) picks.push({ w, h, specific: s.specific });
  }
  picks.sort((a, b) => (b.specific - a.specific) || a.w.name.localeCompare(b.w.name));
  if (!picks.length) { box.hidden = true; return; }
  $("in-season-rail").innerHTML = picks.slice(0, 8).map(({ w, h }) => `
    <article class="season-card">
      <p class="season-top"><span class="badge badge-report">ODWC</span> <span class="season-when">${esc(h.season)}</span></p>
      <h3><a href="#lake/${w.id}">${esc(h.species)}</a></h3>
      <p class="season-where"><a href="#lake/${w.id}">${esc(w.name)}</a> · ${esc(h.where)}</p>
      ${srcLine(sourceLink(h.source))}
    </article>`).join("");
  box.hidden = false;
}

// ---------- By species: compact pills straight to each species page ----------
const RAIL_KEYS = ["trout", "paddlefish", "crappie", "catfish", "white-bass", "striper", "largemouth", "sunfish"];
function renderRail() {
  $("species-rail").innerHTML = RAIL_KEYS.map(k => SPECIES_DEFS.find(d => d.key === k)).map(def => {
    const ws = watersForSpecies(def);
    if (!ws.length) return "";
    const hot = ws.filter(isHotRow).length;
    return `<a class="species-pill" href="#species/${def.key}">
      <span class="species-pill-ico">${fishArt(def.key)}</span>
      <span><strong>${def.name}</strong><small>${hot ? `<span class="pill-hot">${hot} biting</span> · ` : ""}${ws.length} water${ws.length === 1 ? "" : "s"}</small></span></a>`;
  }).join("");
}

// ---------- Saved lakes (stored only on this phone) ----------
const SAVED_KEY = "okf-saved";
const getSaved = () => { try { return JSON.parse(localStorage.getItem(SAVED_KEY)) || []; } catch { return []; } };
const isSaved = id => getSaved().some(s => s.id === id);
const saveLabel = on => `${icon("star", { fill: on, size: 18 })}${on ? "Saved" : "Save"}`;
function toggleSaved(w) {
  const list = getSaved();
  const next = isSaved(w.id) ? list.filter(s => s.id !== w.id) : [...list, { id: w.id, name: w.name }];
  localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  renderSaved();
}
function renderSaved() {
  const list = getSaved();
  $("saved-list").innerHTML = list.length
    ? list.map(s => `<a class="saved-chip" href="#lake/${esc(s.id)}">${icon("star", { fill: true, size: 16 })}${esc(s.name)}</a>`).join("")
    : `<p class="saved-empty">Tap ${icon("star", { size: 16 })} Save on any lake to pin your home waters here for offline access.</p>`;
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
// Lake card in "boat ramp" order: who/where -> actions -> live weather and wind ->
// how to fish it (latest ODWC report) -> everything else folded into three sections.
function sheetSection(title, hint, html) {
  if (!html.trim()) return "";
  return `<details class="sheet-sec"><summary><span><strong>${title}</strong><small>${hint}</small></span>${icon("chevronRight", { size: 18 })}</summary>
    <div class="sheet-sec-body">${html}</div></details>`;
}
function sheetHtml(w) {
  const place = [w.town, w.county ? `${esc(w.county)} County` : "", userLoc && w.lat ? `${Math.round(distanceMi(userLoc, w))} mi away` : ""].filter(Boolean).join(" · ");
  const saved = isSaved(w.id);
  const head = w.curated ? photoHtml(w, "sheet-photo") : `<figure class="sheet-photo art small-art" aria-hidden="true">${outlineSvg({})}</figure>`;
  const srcPill = w.curated ? `<span class="badge badge-report">ODWC-researched</span>`
    : w.odwc ? `<span class="badge badge-report">Listed by ODWC</span>`
    : w.community ? `<span class="badge badge-community">Anglers</span>`
    : `<span class="badge badge-guide">Mapped only</span>`;
  const hasReport = w.curated && latestReport(w);
  const zone4 = w.curated ? (hasReport ? fishItHtml(w) : highlightsHtml(w)) : "";
  const rest = w.curated ? [
    sheetSection("Overview and species", "About this water, seasons, stocking, tips",
      [w.description ? `<p class="card-desc">${w.description}</p>` : "", hasReport ? highlightsHtml(w) : "", stockingHtml(w), guideHtml(w)].join("")),
    sheetSection("Access and ramps", "Public access, ramps and bank sites, water level",
      [accessHtml(w), levelHtml(w), locationHtml(w)].join("")),
    sheetSection("Guides, rentals and history", "Licensed guides, boat rentals, older ODWC reports",
      [guidesHtml(w), rentalsHtml(w), olderReportsHtml(w)].join(""))
  ].join("") : genericBodyHtml(w);
  return `${head}
    <div class="sheet-inner">
      <p class="card-type"><span>${esc(w.type)}</span> ${srcPill}</p>
      <h2 id="sheet-title">${esc(w.name)}</h2>
      ${place ? `<p class="card-place">${place}</p>` : ""}
      ${w.curated ? hotBadgeHtml(w) + reportAgeHtml(w) : ""}
      <div class="sheet-actions">
        <a class="btn btn-primary" href="${mapsLink(w.lat, w.lng)}" target="_blank" rel="noopener">${icon("directions", { size: 18 })}Directions</a>
        <button class="btn btn-ghost-dark save-btn" type="button" aria-pressed="${saved}">${saveLabel(saved)}</button>
        <a class="btn btn-ghost-dark" href="#map" data-focus="${esc(w.id)}">${icon("map", { size: 18 })}On map</a>
      </div>
      <div id="conditions" class="conditions-strip" aria-live="polite"></div>
      ${zone4}
      <div class="sheet-secs">${rest}</div>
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
    save.innerHTML = saveLabel(on); save.setAttribute("aria-pressed", on);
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
// Restored: this helper went missing in an earlier update, so live weather never loaded.
async function fetchJson(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/geo+json" } });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
const wxInflight = {};
function getForecast(w) {
  const key = `okf-wx-${w.lat.toFixed(2)},${w.lng.toFixed(2)}`;
  const cached = JSON.parse(sessionStorage.getItem(key) || "null");
  if (cached && Date.now() - cached.t < 30 * 60000) return Promise.resolve(cached.periods);
  if (wxInflight[key]) return wxInflight[key];
  return (wxInflight[key] = (async () => {
    const pt = await fetchJson(`https://api.weather.gov/points/${w.lat.toFixed(4)},${w.lng.toFixed(4)}`);
    const fc = await fetchJson(pt.properties.forecastHourly);
    const periods = fc.properties.periods.slice(0, 8).map(p => ({ start: p.startTime, temp: p.temperature, unit: p.temperatureUnit, wind: p.windSpeed, dir: p.windDirection, sky: p.shortForecast }));
    sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), periods }));
    return periods;
  })().finally(() => { delete wxInflight[key]; }));
}
async function loadConditions(w) {
  const box = $("conditions");
  if (!box || !w.lat) return;
  const nwsPage = `https://forecast.weather.gov/MapClick.php?lat=${w.lat}&lon=${w.lng}`;
  const nwsLink = `<a href="${nwsPage}" target="_blank" rel="noopener">Full NWS forecast ${icon("external", { size: 14 })}</a>`;
  const tile = (v, label) => `<div class="metric"><b>${v}</b><span>${label}</span></div>`;
  box.innerHTML = `<p class="strip-head"><span class="badge badge-verified">Live</span> Weather and wind</p>
    <div class="metrics is-loading">${tile("…", "Temp")}${tile("…", "Wind")}${tile("…", "Sky")}</div>`;
  try {
    const periods = await getForecast(w);
    if (!currentWater || currentWater.id !== w.id) return;
    const now = periods[0];
    box.innerHTML = `<p class="strip-head"><span class="badge badge-verified">Live</span> Weather and wind <span class="strip-link">${nwsLink}</span></p>
      <div class="metrics">${tile(`${now.temp}°${esc(now.unit)}`, "Temp")}${tile(`${esc(now.dir)} ${esc(now.wind)}`, "Wind")}${tile(esc(now.sky), "Sky")}</div>
      <div class="wx-hours" aria-label="Next hours">${periods.slice(1).map(p => `<span><b>${new Date(p.start).toLocaleTimeString("en-US", { hour: "numeric" })}</b>${p.temp}° · ${esc(p.dir)} ${esc(p.wind)}</span>`).join("")}</div>
      ${srcLine(`<a class="srclink" href="${nwsPage}" target="_blank" rel="noopener">National Weather Service</a> hourly forecast for this pin`)}`;
  } catch (e) {
    box.innerHTML = `<p class="strip-head">Weather and wind</p><p class="small strip-fail">Live weather didn't load${navigator.onLine ? "" : " (you're offline)"}. ${nwsLink}</p>`;
  }
}
// ---------- Species pages ----------
const isHotRow = x => x.kind === "report" && daysAgo(x.date) <= HOT_DAYS && HOT_RATINGS.has(x.rating);
// One-line hint, word for word from data.js: latest ODWC report baits, else the ODWC angler guide's
// first bait, else the season ODWC gives for the top water.
function speciesHint(def, ws) {
  const r = ws.find(x => x.kind === "report");
  if (r) return `<b>ODWC report</b> ${esc(r.baits)} (${esc(r.w.name)})`;
  const g = SPECIES_BAIT.find(b => def.bait.includes(b.species));
  if (g && g.baits.length) return `<b>ODWC guide</b> ${esc(g.baits[0])}`;
  const h = ws.find(x => x.kind === "highlight");
  if (h) return `<b>ODWC</b> ${esc(h.season)} · ${esc(h.w.name)}`;
  return "";
}
function renderSpeciesIndex() {
  const withCount = SPECIES_DEFS.map(def => { const ws = watersForSpecies(def); return { def, ws, n: ws.length, hot: ws.filter(isHotRow).length }; })
    .sort((a, b) => b.hot - a.hot || b.n - a.n);
  $("species-grid").innerHTML = withCount.filter(x => x.n).map(({ def, ws, n, hot }) => `
    <a class="species-card" href="#species/${def.key}">
      <span class="species-band">${fishArt(def.key)}${hot ? `<span class="pill-hot">${icon("flame", { size: 12 })}${hot} biting now</span>` : ""}</span>
      <span class="species-body"><strong>${def.name}</strong><span class="species-count">${n} water${n === 1 ? "" : "s"}</span>
        <span class="species-hint">${speciesHint(def, ws)}</span></span>
    </a>`).join("");
  const soon = withCount.filter(x => !x.n).map(x => x.def.name);
  $("species-more").textContent = soon.length ? `Coming later: ${soon.join(", ")}.` : "";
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
    <div class="species-bar">
      <a class="back-link" href="#species">${icon("chevronLeft")} All species</a>
      <a class="regs-pill" href="https://wildlifedepartment.com/fishing/regs" target="_blank" rel="noopener">ODWC regulations ${icon("external")}</a>
    </div>
    <div class="species-head"><span class="species-band">${fishArt(def.key)}</span><h1 class="view-title">${def.name}</h1></div>
    <div class="panel regs-box">
      <h2>Regs at a glance</h2>
      <p>We don't copy limits or seasons here because they change. Check the current rules before you go:</p>
      <ul>${regs.map(k => `<li>${sourceLink(k)}</li>`).join("")}</ul>
      ${def.special === "paddlefish" ? `<p class="small">Paddlefish have their own rules on ODWC's paddlefish page. Read it before every trip.</p>` : ""}
      ${def.special === "trout" ? `<p class="small">Trout areas and their seasons are listed on ODWC's trout pages.</p>` : ""}
      ${def.special === "gar" ? `<p class="small">Alligator gar are covered on ODWC's statewide limits page.</p>` : ""}
    </div>
    <h2 class="row-title">Best waters right now</h2>
    ${waters.length ? `<ul class="rows rows-detailed">${waters.map(x => speciesWaterRow(x, true)).join("")}</ul>
      <p class="tiny muted">${icon("flame", { size: 14 })} Good or Excellent in an ODWC report from the last ${HOT_DAYS} days. A season chip means an ODWC angler guide names the water, with no recent report.</p>`
      : `<p class="muted">${def.missing || "No sourced waters yet."}</p>`}
    ${ponds.length ? `<h2 class="row-title">ODWC Close to Home ponds</h2><ul class="rows rows-detailed">${ponds.map(o => `<li class="row"><a href="#lake/${o.id}">${o.name}</a>, ${o.town}<div class="row-detail">Stocked: ${o.stocked} ${srcLine(`<a class="srclink" href="${o.url}" target="_blank" rel="noopener">ODWC Where to Fish</a>`)}</div></li>`).join("")}</ul>` : ""}
    <h2 class="row-title">Bait</h2>
    ${baits.length ? baits.map(b => `<div class="block report"><h4><span class="badge badge-report">ODWC</span> ${b.species}</h4><ul>${b.baits.map(x => `<li>${x}</li>`).join("")}</ul>${srcLine(sourceLink(b.source))}</div>`).join("")
      : `<p class="muted">${def.missing || "No ODWC bait guide entered yet."}${def.special === "paddlefish" ? " " + sourceLink("odwcPaddlefishGuide") : ""}</p>`}
    ${def.beginner ? `<div class="block guide"><h4><span class="badge badge-guide">Guide note</span> Good first fish</h4><p>Sunfish bite readily close to shore on simple tackle, which makes them a good fish for kids and beginners. Try a city or Close to Home pond.</p></div>` : ""}`;
  return true;
}

// ---------- Trip: lake picker, rentals, guides ----------
// Lake names for the picker: every water a rental or guide lists (tidied names)
function tripLakes() {
  const names = new Map();
  BOAT_RENTALS.forEach(r => names.set(r.lake.replace(/ \(.*\)$/, ""), r.waterIds[0] || null));
  GUIDES.forEach(g => g.waters.forEach(x => { if (!names.has(x.name) || x.id) names.set(x.name, x.id || names.get(x.name) || null); }));
  return [...names.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}
function rentalsGuidesHtml(lake, kind = "all") {
  const pick = lake ? lake.toLowerCase() : "";
  const rentals = BOAT_RENTALS.filter(r => !pick || r.lake.toLowerCase().startsWith(pick));
  const guides = GUIDES.filter(g => !pick || g.waters.some(x => x.name.toLowerCase() === pick));
  const onMap = id => id ? `<a class="btn btn-small btn-ghost-dark" href="#map" data-focus-map="${id}">On map</a>` : "";
  const rentalCards = rentals.map(r => `
    <article class="info-card">
      <h3>${r.business}</h3>
      <p class="meta">${r.lake} · ${r.town}</p>
      <p class="chips">${r.rentals.map(x => `<span class="chip">${x}</span>`).join("")}</p>
      <p class="btn-row">${callBtn(r.phone)} ${onMap(r.waterIds[0])}</p>
      ${srcLine(`<a class="srclink" href="${r.url}" target="_blank" rel="noopener">TravelOK listing</a>, checked ${RENTALS_CHECKED}`)}
    </article>`).join("");
  const guideCards = guides.map(g => `
    <article class="info-card">
      <h3>${g.business}</h3>
      <p class="small">Guides: ${lakeLinks(g.waters)}</p>
      <p class="btn-row">${callBtn(g.phone)}</p>
      ${srcLine(`${sourceLink("odwcGuides")}, checked ${GUIDES_CHECKED}`)}
    </article>`).join("");
  const showR = kind !== "guides", showG = kind !== "rentals";
  return `
    ${showR ? `<h2 class="row-title"><span class="badge badge-verified">Verified</span> Rent a boat <span class="count">${rentals.length}</span></h2>
    ${rentals.length ? `<div class="info-grid">${rentalCards}</div>` : `<p class="muted small">No checked rentals for this lake yet.</p>`}` : ""}
    ${showG ? `<h2 class="row-title"><span class="badge badge-report">ODWC list</span> Licensed guides <span class="count">${guides.length}</span></h2>
    ${guides.length ? `<div class="info-grid">${guideCards}</div>` : `<p class="muted small">None of the guides we copied list this lake.</p>`}
    ${srcLine(`Guides from ${sourceLink("odwcGuides")}, checked ${GUIDES_CHECKED}. Lake names tidied; ODWC's list has more guides.`)}` : ""}`;
}
let tripKind = "all";
function renderTrip() {
  const lake = $("trip-lake").value, pick = lake.toLowerCase();
  $("kc-rentals").textContent = `(${BOAT_RENTALS.filter(r => !pick || r.lake.toLowerCase().startsWith(pick)).length})`;
  $("kc-guides").textContent = `(${GUIDES.filter(g => !pick || g.waters.some(x => x.name.toLowerCase() === pick)).length})`;
  $("rentals-guides-list").innerHTML = rentalsGuidesHtml(lake, tripKind);
}
tripLakes().forEach(([name]) => $("trip-lake").add(new Option(name, name)));
$("trip-lake").addEventListener("change", renderTrip);
document.querySelector(".kind-pills").addEventListener("click", e => {
  const b = e.target.closest("[data-kind]"); if (!b) return;
  tripKind = b.dataset.kind;
  document.querySelectorAll(".kind-pills [data-kind]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  renderTrip();
});
// Segmented tabs: Trip tools (default) | Rentals & guides. #trip/rentals opens the second.
function showTripTab(name) {
  const dir = name === "rentals";
  $("trip-tools").hidden = dir; $("trip-dir").hidden = !dir;
  $("tab-tools").setAttribute("aria-selected", String(!dir)); $("tab-dir").setAttribute("aria-selected", String(dir));
  $("tab-tools").tabIndex = dir ? -1 : 0; $("tab-dir").tabIndex = dir ? 0 : -1;
}
$("tab-tools").addEventListener("click", () => { showTripTab("tools"); history.replaceState(null, "", "#trip"); });
$("tab-dir").addEventListener("click", () => { showTripTab("rentals"); history.replaceState(null, "", "#trip/rentals"); });
document.querySelector(".seg").addEventListener("keydown", e => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const next = $("tab-tools").getAttribute("aria-selected") === "true" ? $("tab-dir") : $("tab-tools");
  next.click(); next.focus();
});
document.addEventListener("click", e => {
  const a = e.target.closest("[data-focus-map]");
  if (a) window.pendingMapFocus = a.dataset.focusMap;
});

// ---------- Share my trip (text message + calendar check-in reminder) ----------
const PLAN_KEY = "okf-trip";
function planFromForm() {
  const v = Object.fromEntries(new FormData($("float-plan")));
  if (!v.where || !v.back) return null;
  const [h, m] = v.back.split(":").map(Number);
  const back = new Date(); back.setHours(h, m, 0, 0);
  if (back < new Date(Date.now() - 3600e3)) back.setDate(back.getDate() + 1); // after midnight
  return { where: v.where, boat: v.boat, back: back.toISOString() };
}
const timeText = iso => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const sms = msg => { location.href = `sms:?&body=${encodeURIComponent(msg)}`; };
$("float-plan").addEventListener("submit", e => {
  e.preventDefault();
  const plan = planFromForm(); if (!plan) return;
  localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
  $("fp-late").hidden = false;
  sms(`Fishing trip: I'm at ${plan.where}. I plan to be back by ${timeText(plan.back)}.${plan.boat ? " " + plan.boat + "." : ""} If you don't hear from me by then, please check on me.`);
});
$("fp-reminder").addEventListener("click", () => {
  const plan = planFromForm();
  if (!plan) { $("float-plan").reportValidity(); return; }
  const t = d => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//OK Fishing//Trip//EN", "BEGIN:VEVENT",
    `UID:${Date.now()}@okfishing`, `DTSTAMP:${t(Date.now())}`, `DTSTART:${t(plan.back)}`, `DTEND:${t(new Date(plan.back).getTime() + 15 * 60000)}`,
    `SUMMARY:Check in: back from fishing at ${plan.where.replace(/[,;]/g, " ")}`,
    "BEGIN:VALARM", "TRIGGER:-PT0M", "ACTION:DISPLAY", "DESCRIPTION:Text your contact that you're back safe", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "fishing-check-in.ics"; a.click();
});
$("fp-late").addEventListener("click", e => {
  const b = e.target.closest("button[data-late]"); if (!b) return;
  const plan = JSON.parse(localStorage.getItem(PLAN_KEY) || "null"); if (!plan) return;
  const add = Number(b.dataset.late);
  if (!add) { localStorage.removeItem(PLAN_KEY); $("fp-late").hidden = true; return sms(`Back safe from ${plan.where}.`); }
  plan.back = new Date(new Date(plan.back).getTime() + add * 60000).toISOString();
  localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
  sms(`Running late at ${plan.where}. New time to be back: ${timeText(plan.back)}.`);
});
if (localStorage.getItem(PLAN_KEY)) $("fp-late").hidden = false;

// ---------- My catch log (stored only on this phone) ----------
const LOG_KEY = "okf-log";
const getLog = () => { try { return JSON.parse(localStorage.getItem(LOG_KEY)) || []; } catch { return []; } };
function renderLog() {
  const log = getLog();
  $("log-list").innerHTML = log.length ? `
    <ul class="rows log-rows">${log.map((c, i) => `<li class="row"><strong>${esc(c.species)}</strong>${c.length ? ` · ${esc(c.length)} in` : ""} · ${esc(c.water)}
      <span class="dist">${esc(c.date)}</span><div class="row-detail">${[c.bait && "Bait: " + esc(c.bait), c.notes && esc(c.notes)].filter(Boolean).join(" · ")}
      <button class="c-link" type="button" data-del="${i}">Delete</button></div></li>`).join("")}</ul>
    <p class="btn-row"><button class="btn btn-small btn-ghost-dark" type="button" id="log-export">Export CSV</button>
    <span class="tiny muted">${log.length} catch${log.length === 1 ? "" : "es"}, saved on this phone only.</span></p>`
    : `<p class="small muted">No catches logged yet.</p>`;
}
$("catch-log").addEventListener("submit", e => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target));
  localStorage.setItem(LOG_KEY, JSON.stringify([v, ...getLog()]));
  e.target.reset(); e.target.date.valueAsDate = new Date();
  renderLog();
});
$("log-list").addEventListener("click", e => {
  const del = e.target.closest("[data-del]");
  if (del) { const log = getLog(); log.splice(Number(del.dataset.del), 1); localStorage.setItem(LOG_KEY, JSON.stringify(log)); return renderLog(); }
  if (e.target.id === "log-export") {
    const cols = ["date", "water", "species", "bait", "length", "notes"];
    const csv = [cols.join(","), ...getLog().map(c => cols.map(k => `"${String(c[k] || "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "my-catch-log.csv"; a.click();
  }
});
$("catch-log").date.valueAsDate = new Date();
$("water-names").innerHTML = WATERS.map(w => `<option value="${esc(w.name)}">`).join("");
$("species-names").innerHTML = ["Largemouth bass", "Channel catfish", "Blue catfish", "Flathead catfish", "Crappie", "White bass", "Hybrid striped bass", "Striped bass", "Rainbow trout", "Bluegill", "Paddlefish", "Gar"].map(x => `<option value="${x}">`).join("");

// ---------- Tabs and routing ----------
const VIEWS = ["today", "map", "species", "trip", "community", "ponds"];
const communityOn = () => !!(window.OKF_CONFIG && window.OKF_CONFIG.SUPABASE_URL);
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
      if (typeof ensureWaters === "function") ensureWaters();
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
  if (h === "trip" || h === "trip/rentals") {
    showView("trip"); showTripTab(h === "trip/rentals" ? "rentals" : "tools"); window.scrollTo(0, 0);
    return;
  }
  if (h === "map/radar") {
    showView("map");
    document.dispatchEvent(new CustomEvent("radar-request"));
    return;
  }
  if (h === "species") { $("species-index").hidden = false; $("species-page").hidden = true; }
  // Old links like #kaw-lake open the lake card
  if (!VIEWS.includes(h) && h && WATERS.some(w => w.id === h)) { showView(lastView); openLake(h); return; }
  showView(VIEWS.includes(h) && (h !== "community" || communityOn()) ? h : "today");
  if (h !== "map") window.scrollTo(0, 0);
}

// ---------- Theme: match the phone (default), daylight, or pre-dawn dark ----------
// The choice is stored on this phone only ("okf-theme"). No choice = follow the phone.
const darkQuery = matchMedia("(prefers-color-scheme: dark)");
const THEME_NAMES = { auto: "match phone", light: "daylight", dark: "pre-dawn (dark)" };
function applyTheme() {
  const root = document.documentElement;
  const pref = root.dataset.themePref || "auto";
  const dark = pref === "dark" || (pref === "auto" && darkQuery.matches);
  root.dataset.theme = dark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? "#131d20" : "#ffffff";
  $("theme-toggle").querySelector(".theme-ico").innerHTML = icon(pref === "auto" ? "auto" : dark ? "moon" : "sun");
  $("theme-toggle").setAttribute("aria-label", `Theme: ${THEME_NAMES[pref]}. Change light or dark mode`);
  document.querySelectorAll("[data-theme-choice]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.themeChoice === pref)));
}
function setThemeMenu(open) {
  $("theme-menu").hidden = !open;
  $("theme-toggle").setAttribute("aria-expanded", String(open));
}
$("theme-toggle").addEventListener("click", e => { e.stopPropagation(); setThemeMenu($("theme-menu").hidden); });
$("theme-menu").addEventListener("click", e => {
  const b = e.target.closest("[data-theme-choice]"); if (!b) return;
  const pref = b.dataset.themeChoice;
  try { pref === "auto" ? localStorage.removeItem("okf-theme") : localStorage.setItem("okf-theme", pref); } catch {}
  document.documentElement.dataset.themePref = pref;
  applyTheme(); setThemeMenu(false); $("theme-toggle").focus();
});
document.addEventListener("click", e => { if (!e.target.closest(".theme-wrap")) setThemeMenu(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("theme-menu").hidden) { setThemeMenu(false); $("theme-toggle").focus(); } });
// When the phone switches light/dark (e.g. at sunset), follow it unless you picked one
darkQuery.addEventListener("change", applyTheme);
applyTheme();

// ---------- Location (kept on the device) ----------
const setLocLabel = text => { $("use-location").querySelector(".lbl").textContent = text; };
$("use-location").addEventListener("click", () => {
  if (!navigator.geolocation) return;
  setLocLabel("Finding you…");
  navigator.geolocation.getCurrentPosition(p => {
    userLoc = { lat: p.coords.latitude, lng: p.coords.longitude };
    document.dispatchEvent(new CustomEvent("user-location", { detail: userLoc }));
    setLocLabel("Nearest first");
    renderBets(); renderRail();
  }, () => { setLocLabel("Location off"); }, { maximumAge: 600000, timeout: 10000 });
});

// ---------- About & trust sheet ----------
$("trust-btn").addEventListener("click", () => $("trust").showModal());
document.querySelectorAll("[data-open-trust]").forEach(b => b.addEventListener("click", () => $("trust").showModal()));
$("trust").addEventListener("click", e => { if (e.target === $("trust")) $("trust").close(); });

// ---------- Install prompt ----------
let installEvent = null;
const INSTALL_KEY = "okf-install-dismissed";
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
function showInstall(html) {
  if (standalone() || localStorage.getItem(INSTALL_KEY)) return;
  $("install-card").innerHTML = `${html}<button class="icon-btn install-x" type="button" aria-label="Dismiss">${icon("x")}</button>`;
  $("install-card").hidden = false;
}
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault(); installEvent = e;
  showInstall(`<p><strong>Install the app.</strong> Opens full screen and works with weak signal at the lake.</p><button class="btn btn-small btn-primary" type="button" id="install-go">Install</button>`);
});
if (/iphone|ipad/i.test(navigator.userAgent) && !standalone())
  showInstall(`<p><strong>Add to your Home Screen:</strong> tap Share ${icon("share", { size: 16 })}, then "Add to Home Screen". It opens like an app and works with weak signal.</p>`);
$("install-card").addEventListener("click", async e => {
  if (e.target.closest(".install-x")) { localStorage.setItem(INSTALL_KEY, "1"); $("install-card").hidden = true; }
  if (e.target.id === "install-go" && installEvent) { installEvent.prompt(); await installEvent.userChoice; $("install-card").hidden = true; }
});

// ---------- Offline banner ----------
const updateOnline = () => { $("offline-note").hidden = navigator.onLine; };
window.addEventListener("online", updateOnline); window.addEventListener("offline", updateOnline);

// ---------- Start ----------
renderFreshness();
renderHero();
renderBets();
renderRail();
renderSaved();
renderSpeciesIndex();
renderTrip();
renderLog();
if (communityOn()) document.querySelector('.tabbar a[data-tab="community"]').hidden = false;
document.addEventListener("outlines-loaded", () => {
  renderBets();
  if (currentWater && currentWater.curated && !currentWater.photo) {
    const head = document.querySelector("#sheet-body .sheet-photo"); if (head) head.outerHTML = photoHtml(currentWater, "sheet-photo");
  }
});
updateOnline();
window.addEventListener("hashchange", route);
// Run the first route after map.js and radar.js have loaded, so a direct link to #map works
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", route); else route();
