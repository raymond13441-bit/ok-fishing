import { fishArt, icon } from "../icons.js";
import { $, HOT_DAYS, REGS_LINKS, SPECIES_DEFS, distanceMi, esc, isHotRow, niceDate, sourceLink, srcLine, watersForSpecies } from "../data-utils.js";
import { state } from "../state.js";

// One tappable row per water: rank, name, county, ODWC rating or season, bait preview (verbatim), chevron
function waterRow(x, i) {
  const hot = isHotRow(x);
  const dist = state.userLoc ? ` · ${Math.round(distanceMi(state.userLoc, x.w))} mi` : "";
  const pill = x.kind === "report"
    ? `<span class="rating r-${x.rating.toLowerCase()}">${x.rating}</span>`
    : `<span class="rating r-season">${x.season.length > 22 ? "In season guide" : esc(x.season)}</span>`;
  const detail = x.kind === "report"
    ? `<span class="wr-bait"><b>Baits (ODWC):</b> ${esc(x.baits)}</span>${srcLine(`${sourceLink(x.source)}, ${niceDate(x.date)}`)}`
    : `<span class="wr-bait">${esc(x.season)}. ${esc(x.where)}</span>${srcLine(sourceLink(x.source))}`;
  return `<li class="wrow${hot ? " is-hot" : ""}">
    <span class="wr-rank" aria-hidden="true">${i + 1}</span>
    <span class="wr-main">
      <a class="wr-name" href="#lake/${x.w.id}">${esc(x.w.name)}${hot ? ` <span class="mini-hot" role="img" aria-label="Biting now">${icon("flame", { size: 15 })}</span>` : ""}</a>
      <span class="wr-meta">${x.w.county ? esc(x.w.county) + " County" : ""}${dist} ${pill}</span>
      ${detail}
    </span>
    <span class="wr-chev" aria-hidden="true">${icon("chevronRight", { size: 18 })}</span>
  </li>`;
}

// ---------- Species pages ----------
// One-line hint, word for word from data.js: latest ODWC report baits, else the ODWC angler guide's
// first bait, else the season ODWC gives for the top water.

export function speciesHint(def, ws) {
  const r = ws.find(x => x.kind === "report");
  if (r) return `<b>ODWC report</b> ${esc(r.baits)} (${esc(r.w.name)})`;
  const g = SPECIES_BAIT.find(b => def.bait.includes(b.species));
  if (g && g.baits.length) return `<b>ODWC guide</b> ${esc(g.baits[0])}`;
  const h = ws.find(x => x.kind === "highlight");
  if (h) return `<b>ODWC</b> ${esc(h.season)} · ${esc(h.w.name)}`;
  return "";
}
export function renderSpeciesIndex() {
  const withCount = SPECIES_DEFS.map(def => { const ws = watersForSpecies(def); return { def, ws, n: ws.length, hot: ws.filter(isHotRow).length }; })
    .sort((a, b) => b.hot - a.hot || b.n - a.n);
  $("species-grid").innerHTML = withCount.filter(x => x.n).map(({ def, ws, n, hot }) => `
    <a class="species-card" href="#species/${def.key}">
      <span class="species-band">${fishArt(def.key)}</span>
      <span class="species-body"><strong>${def.name}</strong><span class="species-count">${n} water${n === 1 ? "" : "s"}</span>
        ${hot ? `<span class="pill-hot"><i class="hot-dot" aria-hidden="true"></i>${hot} biting now</span>` : ""}
        <span class="species-hint">${speciesHint(def, ws)}</span></span>
    </a>`).join("");
  const soon = withCount.filter(x => !x.n).map(x => x.def.name);
  $("species-more").textContent = soon.length ? `Coming later: ${soon.join(", ")}.` : "";
}
export function renderSpeciesPage(key) {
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
    ${waters.length ? `<ol class="water-rows">${waters.map(waterRow).join("")}</ol>
      <p class="tiny muted">${icon("flame", { size: 14 })} Good or Excellent in an ODWC report from the last ${HOT_DAYS} days. A season chip means an ODWC angler guide names the water, with no recent report.</p>`
      : `<p class="muted">${def.missing || "No sourced waters yet."}</p>`}
    ${ponds.length ? `<h2 class="row-title">ODWC Close to Home ponds</h2><ul class="rows rows-detailed">${ponds.map(o => `<li class="row"><a href="#lake/${o.id}">${o.name}</a>, ${o.town}<div class="row-detail">Stocked: ${o.stocked} ${srcLine(`<a class="srclink" href="${o.url}" target="_blank" rel="noopener">ODWC Where to Fish</a>`)}</div></li>`).join("")}</ul>` : ""}
    <h2 class="row-title">Bait</h2>
    ${baits.length ? baits.map(b => `<div class="block report"><h3><span class="badge badge-report">ODWC</span> ${b.species}</h3><ul>${b.baits.map(x => `<li>${x}</li>`).join("")}</ul>${srcLine(sourceLink(b.source))}</div>`).join("")
      : `<p class="muted">${def.missing || "No ODWC bait guide entered yet."}${def.special === "paddlefish" ? " " + sourceLink("odwcPaddlefishGuide") : ""}</p>`}
    ${def.beginner ? `<div class="block guide"><h3><span class="badge badge-guide">Guide note</span> Good first fish</h3><p>Sunfish bite readily close to shore on simple tackle, which makes them a good fish for kids and beginners. Try a city or Close to Home pond.</p></div>` : ""}`;
  return true;
}

