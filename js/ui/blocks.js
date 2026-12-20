import { icon } from "../icons.js";
import { state } from "../state.js";
import { $, HOT_DAYS, HOT_RATINGS, RATING_SCORE, agoText, callBtn, daysAgo, distanceMi, guidesFor, lakeLinks, latestReport, niceDate, rentalsFor, sourceLink, srcLine } from "../data-utils.js";

// ---------- Card blocks (all cited) ----------

export function stockingHtml(water) {
  if (!water.stocking || water.stocking.length === 0) return "";
  const rows = water.stocking.map(s => `
    <li><strong>${s.species}</strong>: ${s.number.toLocaleString()} fish, ${s.sizeInches} in (${s.year})
      ${srcLine(sourceLink(s.source))}</li>`).join("");
  return `<div class="block verified"><h4><span class="badge badge-verified">Verified</span> Stocking</h4><ul>${rows}</ul></div>`;
}
export function highlightsHtml(water) {
  if (!water.highlights || water.highlights.length === 0) return "";
  const rows = water.highlights.map(h => `
    <li><strong>${h.species}</strong>: ${h.season}<br>${h.where}
      ${srcLine(sourceLink(h.source))}</li>`).join("");
  return `<div class="block report"><h4><span class="badge badge-report">ODWC</span> Species and seasons</h4><ul>${rows}</ul></div>`;
}
export function levelHtml(water) {
  if (!water.usgsSiteId) return "";
  return `<div class="block verified"><h4><span class="badge badge-verified">Verified</span> Water level</h4>
    <p>Gage: ${sourceLink(water.gageSource)}<br><small>Live reading coming soon.</small></p></div>`;
}
// Lake-by-lake bait from ODWC fishing reports (keeps the date + source on every report)
export function reportsHtml(water) {
  const reports = water.reports || [];
  if (reports.length === 0) return "";
  return `<div class="block report"><h4><span class="badge badge-report">ODWC report</span> Baits working lately</h4>` +
    reports.map(r => `
    <p><strong>${r.date}</strong>: ${r.conditions}</p>
    <ul>${r.catches.map(c => `<li><strong>${c.species}</strong> (${c.rating}): ${c.baits}</li>`).join("")}</ul>
    ${srcLine(sourceLink(r.source))}`).join("") + `</div>`;
}
export function accessHtml(water) {
  if (!water.facilities && !water.permits) return "";
  return `<div class="block verified"><h4><span class="badge badge-verified">Verified</span> Access and facilities</h4>
    ${water.accessTypes ? `<p class="chips">${water.accessTypes.map(a => `<span class="chip">${a}</span>`).join("")}</p>` : ""}
    ${water.facilities ? `<p>${water.facilities} ${srcLine(sourceLink(water.facilitiesSource))}</p>` : ""}
    ${water.permits ? `<p><strong>Permits:</strong> ${water.permits} ${srcLine(sourceLink(water.permitsSource))}</p>` : ""}
  </div>`;
}

export function guidesHtml(water, exceptId) {
  const list = guidesFor(water.id);
  if (!list.length) return "";
  return `<div class="block report"><h4><span class="badge badge-report">ODWC list</span> Licensed guides</h4>
    <ul class="plain">${list.map(g => `<li><strong>${g.business}</strong> ${callBtn(g.phone)}<br><small>Guides (as listed by ODWC): ${lakeLinks(g.waters)}</small></li>`).join("")}</ul>
    ${srcLine(`${sourceLink("odwcGuides")}, checked ${GUIDES_CHECKED}`)}</div>`;
}
export function rentalsHtml(water) {
  const list = rentalsFor(water.id);
  if (!list.length) return "";
  return `<div class="block verified"><h4><span class="badge badge-verified">Verified</span> Boat rentals</h4>
    <ul class="plain">${list.map(r => `<li><strong>${r.business}</strong>, ${r.town} ${callBtn(r.phone)}<br><small>${r.rentals.join(", ")}</small> ${srcLine(`<a class="srclink" href="${r.url}" target="_blank" rel="noopener">TravelOK listing</a>, checked ${RENTALS_CHECKED}`)}</li>`).join("")}</ul></div>`;
}
export function guideHtml(water) {
  if (!water.guideNotes || water.guideNotes.length === 0) return "";
  return `<div class="block guide"><h4><span class="badge badge-guide">Guide note</span> Tips</h4><ul>${water.guideNotes.map(n => `<li>${n}</li>`).join("")}</ul></div>`;
}
export function locationHtml(water) {
  if (!water.lat) return "";
  return `<p class="small muted">Location: ${water.lat}, ${water.lng} ·
    pin source: ${sourceLink(water.locationSource)}${water.locationNote ? "<br>" + water.locationNote : ""}</p>`;
}
export let OUTLINES = {};
fetch("data/outlines.json").then(r => r.ok ? r.json() : null).then(d => {
  if (!d || !d.outlines) return;
  OUTLINES = d.outlines;
  document.dispatchEvent(new CustomEvent("outlines-loaded"));
}).catch(() => {});
export function photoSrc(p, width) { return p.key ? `images/${p.key}-${width >= 800 ? 1000 : 480}.jpg` : commonsImg(p.file, width); }
export function imgTag(p, width, attrs = "") {
  return `<img src="${photoSrc(p, width)}" data-fallback="${commonsImg(p.file, width)}" onerror="if(this.dataset.fallback&&this.src!==this.dataset.fallback){this.src=this.dataset.fallback}else{this.style.visibility='hidden'}" alt="${p.alt}" ${attrs}>`;
}
export function outlineSvg(water) {
  const o = (water.osmIds || []).map(id => OUTLINES[id]).find(Boolean);
  if (!o) return `<svg class="art-waves" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22 Q12 16 25 22 T50 22 T75 22 T100 22 V40 H0Z"/><path d="M0 30 Q12 25 25 30 T50 30 T75 30 T100 30 V40 H0Z"/></svg>`;
  const pad = 6;
  return `<svg class="art-outline" viewBox="${-pad} ${-pad} ${o.w + pad * 2} ${o.h + pad * 2}" aria-hidden="true">${o.paths.map(d => `<path d="${d}" class="${o.kind}"/>`).join("")}</svg>`;
}
export function photoHtml(water, cls = "card-photo") {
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

// "Fish it like this": plain steps built only from the latest ODWC report (verbatim baits)
export function fishItHtml(water) {
  const r = latestReport(water);
  if (!r) return "";
  const steps = r.catches.slice().sort((a, b) => (RATING_SCORE[b.rating] ?? 0) - (RATING_SCORE[a.rating] ?? 0));
  // Baits stay ODWC's own words, split at their commas into easy-to-scan pills
  const pills = baits => String(baits).split(/\s*[,;]\s*/).filter(Boolean).map(b => `<span class="bait">${b}</span>`).join("");
  return `<div class="fish-it"><h3 class="zone-title"><span class="badge badge-report">ODWC</span> Fish it like this</h3>
    <ol>${steps.map(c => `<li><p class="fish-row"><strong>${c.species}</strong> <span class="rating r-${c.rating.toLowerCase()}">${c.rating}</span></p><p class="baits" aria-label="Baits (ODWC): ${String(c.baits).replace(/"/g, "&quot;")}">${pills(c.baits)}</p></li>`).join("")}</ol>
    ${srcLine(`${sourceLink(r.source)}, ${niceDate(r.date)} (${agoText(daysAgo(r.date))})`)}</div>`;
}
// Older reports only: the latest one is already shown in "Fish it like this"
export function olderReportsHtml(water) {
  const latest = latestReport(water);
  const older = (water.reports || []).filter(r => r !== latest);
  return older.length ? reportsHtml({ reports: older }) : "";
}


export function speciesWaterRow(x, detailed) {
  const dist = state.userLoc ? `<span class="dist">${Math.round(distanceMi(state.userLoc, x.w))} mi</span>` : "";
  if (x.kind === "report") {
    const hot = daysAgo(x.date) <= HOT_DAYS && HOT_RATINGS.has(x.rating);
    return `<li class="row"><a href="#lake/${x.w.id}">${x.w.name}</a>${hot ? ` <span class="mini-hot" title="Biting now" role="img" aria-label="Biting now">${icon("flame", { size: 16 })}</span>` : ""}
      <span class="rating r-${x.rating.toLowerCase()}">${x.rating}</span>${dist}
      ${detailed ? `<div class="row-detail">${x.baits} ${srcLine(`${sourceLink(x.source)}, ${niceDate(x.date)}`)}</div>` : ""}</li>`;
  }
  return `<li class="row"><a href="#lake/${x.w.id}">${x.w.name}</a> <span class="rating r-season">${x.season.length > 22 ? "In season guide" : x.season}</span>${dist}
    ${detailed ? `<div class="row-detail">${x.season}. ${x.where} ${srcLine(sourceLink(x.source))}</div>` : ""}</li>`;
}


export const saveLabel = on => `${icon("star", { fill: on, size: 18 })}${on ? "Saved" : "Save"}`;
