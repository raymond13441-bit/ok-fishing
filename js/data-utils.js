// ---------------------------------------------------------------
// js/data-utils.js : small helpers that read data.js (WATERS, SOURCES...).
//   dates and report "heat" (Biting now), source links, species lists,
//   ODWC conditions text -> numbers, distances.
// RULE: every fact shown as Verified/ODWC links its source (sourceLink, srcLine).
// ---------------------------------------------------------------
import { icon } from "./icons.js";

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const $ = id => document.getElementById(id);
export const DAY = 86400000;
// Whole calendar days between a report date ("2026-12-13") and today on this phone
export const ymdUTC = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
export const daysAgo = date => { const [y, m, d] = date.split("-").map(Number); return Math.round((ymdUTC(new Date()) - Date.UTC(y, m - 1, d)) / DAY); };
export const niceDate = date => new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const agoText = d => d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
export const mapsLink = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

// Turn a source key like "odwcStocking2025" into a clickable link
export function sourceLink(key) {
  const s = SOURCES[key];
  if (!s) return "<em>(source missing, do not trust)</em>";
  return `<a class="srclink" href="${s.url}" target="_blank" rel="noopener">${s.name}</a>`;
}
export const srcLine = (html) => `<small class="src">${icon("info", { size: 14 })} ${html}</small>`;


// ---------- Report heat ----------
export const HOT_DAYS = 21;      // "Biting now" = Good/Excellent ODWC report within 3 weeks
export const RECENT_DAYS = 60;   // "Recent report" on the map
export const HOT_RATINGS = new Set(["Good", "Excellent"]);
export const RATING_SCORE = { Excellent: 4, Good: 3, Fair: 2, Slow: 1, Poor: 0 };

export const latestReport = w => (w.reports || []).slice().sort((a, b) => b.date.localeCompare(a.date))[0];
export function hotInfo(water) {
  const hits = [];
  for (const r of water.reports || []) {
    if (daysAgo(r.date) > HOT_DAYS) continue;
    for (const c of r.catches) if (HOT_RATINGS.has(c.rating)) hits.push({ species: c.species, rating: c.rating, date: r.date, source: r.source });
  }
  return hits;
}
export function heatOf(w) {
  if (w.hot && w.hot.length) return "hot";
  const r = latestReport(w);
  if (r && daysAgo(r.date) <= RECENT_DAYS) return "recent";
  if (w.curated || w.odwc || w.community) return "sourced";
  return "none";
}
export function hotBadgeHtml(water) {
  const hot = hotInfo(water);
  if (!hot.length) return "";
  return `<p class="hot-badge" title="From ODWC fishing reports in the last ${HOT_DAYS} days">${icon("flame", { size: 18 })} Biting now: ${hot.map(h => `${h.species} (${h.rating})`).join("; ")}</p>`;
}
export function reportAgeHtml(water) {
  const r = latestReport(water);
  if (!r) return "";
  const d = daysAgo(r.date);
  return `<a class="age-chip ${d > HOT_DAYS ? "stale" : ""}" href="${SOURCES[r.source].url}" target="_blank" rel="noopener">ODWC report, ${niceDate(r.date)} · ${agoText(d)}</a>`;
}


export const guidesFor = id => (typeof GUIDES !== "undefined" ? GUIDES : []).filter(g => g.waterIds.includes(id));
export const rentalsFor = id => (typeof BOAT_RENTALS !== "undefined" ? BOAT_RENTALS : []).filter(r => r.waterIds.includes(id));
export const telLink = phone => `<a href="tel:${phone.replace(/[^0-9]/g, "")}">${phone}</a>`;
export const callBtn = phone => `<a class="btn btn-small btn-call" href="tel:${phone.replace(/[^0-9]/g, "")}">${icon("phone", { size: 18 })}${phone}</a>`;
export const lakeLinks = list => list.map(x => x.id ? `<a href="#lake/${x.id}">${x.name}</a>` : x.name).join(", ");

export function speciesList(water) {
  const names = [
    ...(water.highlights || []).map(h => h.species),
    ...(water.stocking || []).map(s => s.species),
    ...(water.reports || []).flatMap(r => r.catches.map(c => c.species)),
    ...(water.species || [])
  ];
  return [...new Set(names)];
}

// ODWC conditions text ("1 ft above normal, falling, clear, 48°F") -> numbers you can scan
export function parseConditions(text) {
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


// ---------- Species definitions (field guide) ----------
export const SPECIES_DEFS = [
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
export const REGS_LINKS = {
  base: ["odwcLimits", "odwcLicenses"],
  trout: ["odwcTroutRegs", "odwcTroutAreas"],
  paddlefish: ["odwcPaddlefish", "odwcPaddlefishGuide"],
  gar: []
};

// Waters for a species: dated ODWC reports first (best rating, newest), then researched highlights.
export function watersForSpecies(def) {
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

export function distanceMi(a, b) {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const shortAgo = d => d <= 0 ? "today" : `${d}d ago`;

export function metricRow(r) {
  const c = parseConditions(r.conditions);
  const tiles = [
    c.temp && `<div class="metric"><b>${c.temp}</b><span>Water</span></div>`,
    c.level && `<div class="metric"><b>${c.level} ${c.trend}</b><span>${c.trendWord ? c.trendWord[0].toUpperCase() + c.trendWord.slice(1) : "Level"}</span></div>`,
    c.clarity && `<div class="metric"><b>${c.clarity}</b><span>Clarity</span></div>`
  ].filter(Boolean);
  return tiles.length ? `<div class="metrics">${tiles.join("")}</div>` : "";
}

export const isHotRow = x => x.kind === "report" && daysAgo(x.date) <= HOT_DAYS && HOT_RATINGS.has(x.rating);
