// ---------------------------------------------------------------
// js/ui/today.js : the Today tab: status strip, hero search, Best bets,
//   In season right now, species pills, saved lakes, "Near me".
// ---------------------------------------------------------------
import { fishArt, icon } from "../icons.js";
import { getSaved, state } from "../state.js";
import { $, HOT_DAYS, HOT_RATINGS, RATING_SCORE, SPECIES_DEFS, daysAgo, distanceMi, esc, hotInfo, isHotRow, latestReport, mapsLink, metricRow, niceDate, shortAgo, sourceLink, srcLine, watersForSpecies } from "../data-utils.js";
import { imgTag, outlineSvg } from "./blocks.js";
import { ALL, ensureWaters } from "../map.js";

// One-line status under the hero: how many lakes are biting, how fresh the newest ODWC report is,
// and how many waters are mapped (count read from data/waters-meta.json, never typed by hand)

export let mappedTotal = null;
export function renderFreshness() {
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
export function renderHero() {
  // Hero photo: Lake Eufaula (brightest of our photos). Credit always shown on the photo.
  const p = PHOTOS.eufaula;
  const license = p.licenseUrl ? `<a href="${p.licenseUrl}" target="_blank" rel="noopener">${p.license}</a>` : p.license;
  $("hero-credit").innerHTML = `Lake Eufaula · ${p.author}, ${license}, <a href="${commonsPage(p.file)}" target="_blank" rel="noopener">Commons</a>`;
  fetch("data/waters-meta.json").then(r => r.json()).then(m => { mappedTotal = m.total; renderFreshness(); }).catch(() => {});
}

// ---------- Hero search: suggestions as you type ----------
// Curated and ODWC-listed waters match right away; the full mapped list joins once it has loaded.
export const heroQ = $("hero-q"), heroResults = $("hero-results");
export let heroIdx = -1;
export function heroPool() {
  if (typeof ALL !== "undefined" && ALL.length) return ALL;
  return [...WATERS.map(w => ({ ...w, curated: true })), ...(typeof ODWC_LISTED !== "undefined" ? ODWC_LISTED : [])];
}
export function renderHeroResults() {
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
    ? hits.map((w, i) => `<li role="option" id="hero-opt-${i}"><button type="button" tabindex="-1" data-id="${esc(w.id)}"><span class="res-ico">${icon(/river|creek|stream/i.test(w.type || "") ? "wind" : /pond/i.test(w.type || "") ? "droplet" : "fish", { size: 18 })}</span><span class="res-txt">${esc(w.name)}
        <small>${esc(w.type || "water")}${w.county ? ` · ${esc(w.county)} County` : ""}${w.curated ? " · Researched" : w.odwc ? " · ODWC-listed" : ""}</small></span></button></li>`).join("")
      + `<li class="results-more"><button type="submit" tabindex="-1">${icon("map", { size: 16 })} Show all matches on the map</button></li>`
    : `<li class="results-empty">No waters match “${esc(heroQ.value.trim())}” yet.</li>`;
  heroQ.setAttribute("aria-expanded", "true");
}
export function closeHeroResults() { heroResults.innerHTML = ""; heroQ.setAttribute("aria-expanded", "false"); heroQ.removeAttribute("aria-activedescendant"); }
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
export function bestBetCandidates() {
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
export function renderBets() {
  const list = bestBetCandidates();
  $("bets").removeAttribute("aria-busy");
  if (!list.length) { $("bets").innerHTML = "<p>No ODWC reports entered yet.</p>"; renderInSeason(0); return; }
  if (state.userLoc) list.forEach(x => x.mi = distanceMi(state.userLoc, x.w));
  list.sort((a, b) => state.userLoc ? a.mi - b.mi : b.score - a.score);
  $("bets-sub").textContent = state.userLoc ? "nearest first" : "from ODWC fishing reports";
  $("bets").innerHTML = list.slice(0, 5).map((b, i) => {
    const place = [b.w.county ? `${b.w.county} County` : "", state.userLoc ? `${Math.round(b.mi)} mi away` : ""].filter(Boolean).join(" · ");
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
export const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export function seasonFit(text) {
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
export function renderInSeason(hotCount) {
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
export const RAIL_KEYS = ["trout", "paddlefish", "crappie", "catfish", "white-bass", "striper", "largemouth", "sunfish"];
export function renderRail() {
  $("species-rail").innerHTML = RAIL_KEYS.map(k => SPECIES_DEFS.find(d => d.key === k)).map(def => {
    const ws = watersForSpecies(def);
    if (!ws.length) return "";
    const hot = ws.filter(isHotRow).length;
    return `<a class="species-pill" href="#species/${def.key}">
      <span class="species-pill-ico">${fishArt(def.key)}</span>
      <span><strong>${def.name}</strong><small>${hot ? `<span class="pill-hot">${hot} biting</span> · ` : ""}${ws.length} water${ws.length === 1 ? "" : "s"}</small></span></a>`;
  }).join("");
}

export function renderSaved() {
  const list = getSaved();
  $("saved-list").innerHTML = list.length
    ? list.map(s => `<a class="saved-chip" href="#lake/${esc(s.id)}">${icon("star", { fill: true, size: 16 })}${esc(s.name)}</a>`).join("")
    : `<p class="saved-empty"><span class="saved-empty-ico">${icon("star", { size: 20 })}</span><span>Tap ${icon("star", { size: 16 })} Save on any lake to pin your home waters here for offline access.</span></p>`;
}
document.addEventListener("saved-changed", renderSaved);

// ---------- Location (kept on the device) ----------
export const setLocLabel = text => { $("use-location").querySelector(".lbl").textContent = text; };
$("use-location").addEventListener("click", () => {
  if (!navigator.geolocation) return;
  setLocLabel("Finding you…");
  navigator.geolocation.getCurrentPosition(p => {
    state.userLoc = { lat: p.coords.latitude, lng: p.coords.longitude };
    document.dispatchEvent(new CustomEvent("user-location", { detail: state.userLoc }));
    setLocLabel("Nearest first");
    renderBets(); renderRail();
  }, () => { setLocLabel("Location off"); }, { maximumAge: 600000, timeout: 10000 });
});


// ---------- Desktop: previous / next buttons beside "Best bets" ----------
document.addEventListener("click", e => {
  const b = e.target.closest(".rail-btn"); if (!b) return;
  const rail = $(b.dataset.rail); const card = rail && rail.querySelector(".bet-card");
  if (!card) return;
  const step = card.getBoundingClientRect().width + 12;
  const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  rail.scrollBy({ left: Number(b.dataset.dir) * step, behavior: smooth ? "smooth" : "auto" });
});
