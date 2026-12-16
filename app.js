// ---------------------------------------------------------------
// app.js : draws the researched-spot cards and the bait guide
// from WATERS, SOURCES and SPECIES_BAIT in data.js.
// ---------------------------------------------------------------

const listEl = document.getElementById("water-list");
const searchEl = document.getElementById("search");

// Turn a source key like "odwcStocking2025" into a clickable link
function sourceLink(key) {
  const s = SOURCES[key];
  if (!s) return "<em>(source missing, do not trust)</em>";
  return `<a href="${s.url}" target="_blank" rel="noopener">${s.name}</a>`;
}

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

// Lake-by-lake bait from ODWC fishing reports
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

// ---------- Hotspots (from dated ODWC fishing reports) ----------
const HOT_DAYS = 21;
const HOT_RATINGS = new Set(["Good", "Excellent"]);
function hotInfo(water) {
  const now = Date.now();
  const hits = [];
  for (const r of water.reports || []) {
    const ageDays = (now - new Date(r.date + "T12:00:00").getTime()) / 86400000;
    if (ageDays > HOT_DAYS) continue;
    for (const c of r.catches) if (HOT_RATINGS.has(c.rating)) hits.push({ species: c.species, rating: c.rating, date: r.date, source: r.source });
  }
  return hits;
}
function hotBadgeHtml(water) {
  const hot = hotInfo(water);
  if (!hot.length) return "";
  return `<p class="hot-badge" title="From ODWC fishing reports in the last ${HOT_DAYS} days">🔥 Biting: ${hot.map(h => `${h.species} (${h.rating}, ${h.date})`).join("; ")}</p>`;
}

// ---------- Licensed guides (ODWC list) ----------
function guidesHtml(water) {
  const list = (typeof GUIDES !== "undefined" ? GUIDES : []).filter(g => g.waterIds.includes(water.id));
  if (!list.length) return "";
  return `<div class="block report"><h4><span class="badge badge-report">ODWC list</span> Licensed fishing guides</h4>
    <ul>${list.map(g => `<li><strong>${g.business}</strong>, <a href="tel:${g.phone.replace(/[^0-9]/g, "")}">${g.phone}</a><br><small>Waters guided (as listed by ODWC): ${g.watersGuided}</small></li>`).join("")}</ul>
    <small class="src">Source: ${sourceLink("odwcGuides")}, checked ${GUIDES_CHECKED}. Listed as licensed by ODWC; not an endorsement. Confirm the license is current before you book. The ODWC list may include more guides for this water.</small></div>`;
}

// ---------- Boat rentals (TravelOK listings) ----------
const telLink = phone => `<a href="tel:${phone.replace(/[^0-9]/g, "")}">${phone}</a>`;
function rentalsHtml(water) {
  const list = (typeof BOAT_RENTALS !== "undefined" ? BOAT_RENTALS : []).filter(r => r.waterIds.includes(water.id));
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
    <a href="https://www.google.com/maps/search/?api=1&query=${water.lat},${water.lng}" target="_blank" rel="noopener">Directions</a> ·
    pin source: ${sourceLink(water.locationSource)}${water.locationNote ? "<br>" + water.locationNote : ""}</p>`;
}

function photoHtml(water) {
  const p = water.photo;
  if (!p) {
    return `<div class="card-photo card-photo-empty" aria-hidden="true"><span>${water.type}</span></div>`;
  }
  const license = p.licenseUrl ? `<a href="${p.licenseUrl}" target="_blank" rel="noopener">${p.license}</a>` : p.license;
  return `<figure class="card-photo">
      <img src="${commonsImg(p.file, 800)}" alt="${p.alt}" loading="lazy" decoding="async" width="800" height="500">
      <figcaption>${p.author}, ${license}, <a href="${commonsPage(p.file)}" target="_blank" rel="noopener">Commons</a></figcaption>
    </figure>`;
}

// Species mentioned anywhere on the card, shown as chips
function speciesList(water) {
  const names = [
    ...(water.highlights || []).map(h => h.species),
    ...(water.stocking || []).map(s => s.species),
    ...(water.reports || []).flatMap(r => r.catches.map(c => c.species))
  ];
  return [...new Set(names)].slice(0, 5);
}

function cardHtml(water) {
  const species = speciesList(water);
  const place = [water.town, water.county ? `${water.county} County` : ""].filter(Boolean).join(" · ");
  const details = [highlightsHtml(water), accessHtml(water), stockingHtml(water), reportsHtml(water), guidesHtml(water), rentalsHtml(water), levelHtml(water), guideHtml(water)].join("");
  return `
  <article class="spot-card" id="${water.id}">
    ${photoHtml(water)}
    <div class="card-body">
      <p class="card-type">${water.type}${water.access && water.access !== "unknown" ? " · " + water.access : ""}</p>
      <h3>${water.name}</h3>
      <p class="card-place">${place}</p>
      ${hotBadgeHtml(water)}
      ${water.description ? `<p class="card-desc">${water.description}</p>` : ""}
      ${species.length ? `<p class="chips">${species.map(s => `<span class="chip chip-fish">${s}</span>`).join("")}</p>` : ""}
      <details class="card-details">
        <summary>Seasons, access and sources</summary>
        ${details || "<p class='muted'>Nothing entered yet beyond the location.</p>"}
        ${locationHtml(water)}
      </details>
    </div>
  </article>`;
}

function render(filterText) {
  const q = (filterText || "").toLowerCase().trim();
  // Spots with a full write-up first
  const ordered = [...WATERS].sort((a, b) => (b.description ? 1 : 0) - (a.description ? 1 : 0));
  const matches = ordered.filter(w => {
    const haystack = [w.name, w.county, w.town, w.type, ...speciesList(w),
      ...(w.reports || []).flatMap(r => r.catches.map(c => c.baits))].join(" ").toLowerCase();
    return haystack.includes(q);
  });
  listEl.innerHTML = matches.length
    ? matches.map(cardHtml).join("")
    : "<p class='muted'>No spots match that search.</p>";
}

// Statewide bait by species from ODWC angler guides
function speciesBaitHtml() {
  return SPECIES_BAIT.map(sp => `
    <article class="bait-card">
      <h3>${sp.species}</h3>
      <ul>${sp.baits.map(b => `<li>${b}</li>`).join("")}</ul>
      <small class="src">Source: ${sourceLink(sp.source)}</small>
    </article>`).join("");
}

// ---------- "Rentals & guides" section ----------
function rentalsGuidesHtml() {
  const waterLink = id => {
    const w = WATERS.find(x => x.id === id);
    return w ? `<a href="#${w.id}">${w.name}</a>` : "";
  };
  const rentals = BOAT_RENTALS.map(r => `
    <article class="info-card">
      <h3>${r.business}</h3>
      <p class="meta">${r.lake} · ${r.town}</p>
      <p class="chips">${r.rentals.map(x => `<span class="chip">${x}</span>`).join("")}</p>
      <p>${telLink(r.phone)} · <a href="${r.url}" target="_blank" rel="noopener">TravelOK listing</a></p>
      ${r.waterIds.length ? `<p class="small">Spot card: ${r.waterIds.map(waterLink).join(", ")}</p>` : ""}
    </article>`).join("");
  const guides = GUIDES.map(g => `
    <article class="info-card">
      <h3>${g.business}</h3>
      <p>${telLink(g.phone)}</p>
      <p class="small">Waters guided (as listed by ODWC): ${g.watersGuided}</p>
    </article>`).join("");
  return `
    <h3 class="sub-head"><span class="badge badge-verified">Verified</span> Boat rentals</h3>
    <div class="info-grid">${rentals}</div>
    <p class="src small">From each business's listing on TravelOK, the state tourism site, checked ${RENTALS_CHECKED}. These are the marinas we have checked so far, not every rental in Oklahoma. Call ahead for prices, hours and life jacket rules.</p>
    <h3 class="sub-head"><span class="badge badge-report">ODWC list</span> Fishing guides and tours</h3>
    <div class="info-grid">${guides}</div>
    <p class="src small">Copied from ${sourceLink("odwcGuides")}, checked ${GUIDES_CHECKED}. ODWC's list has many more guides than shown here. Listed as licensed by ODWC; not an endorsement. Confirm the license is current before you book.</p>`;
}

// ---------- "Best recent spots" section (ODWC reports, newest first) ----------
function bestSpotsHtml() {
  const rows = [];
  for (const w of WATERS) {
    const best = (w.reports || []).slice().sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!best) continue;
    const good = best.catches.filter(c => HOT_RATINGS.has(c.rating));
    rows.push({ w, best, good, ageDays: Math.floor((Date.now() - new Date(best.date + "T12:00:00")) / 86400000) });
  }
  rows.sort((a, b) => (b.good.length > 0) - (a.good.length > 0) || a.ageDays - b.ageDays);
  if (!rows.length) return `<p class="muted">No ODWC fishing reports entered yet.</p>`;
  return `<ol class="best-list">${rows.map(r => `
    <li class="${r.ageDays <= HOT_DAYS && r.good.length ? "is-hot" : ""}">
      <a href="#${r.w.id}"><strong>${r.w.name}</strong></a>
      ${r.ageDays <= HOT_DAYS && r.good.length ? `<span class="hot-badge">🔥 Biting</span>` : r.ageDays > HOT_DAYS ? `<span class="badge badge-guide">Older than ${HOT_DAYS} days</span>` : ""}
      <p class="small">ODWC report ${r.best.date}: ${r.best.catches.map(c => `${c.species} <strong>${c.rating}</strong>`).join(", ")}</p>
      <small class="src">Source: ${sourceLink(r.best.source)}</small>
    </li>`).join("")}</ol>
    <p class="src small">Ranked by ODWC fishing reports: waters with a Good or Excellent rating in the last ${HOT_DAYS} days first, then newest report. Only waters we have entered reports for are ranked.</p>`;
}

// Opening a card from the map ("See details") expands it
function openCardFromHash() {
  const card = location.hash && document.getElementById(location.hash.slice(1));
  if (card && card.classList.contains("spot-card")) {
    card.querySelector("details").open = true;
    card.classList.add("flash");
    setTimeout(() => card.classList.remove("flash"), 1600);
  }
}

document.getElementById("species-bait-list").innerHTML = speciesBaitHtml();
document.getElementById("rentals-guides-list").innerHTML = rentalsGuidesHtml();
document.getElementById("best-odwc").innerHTML = bestSpotsHtml();
searchEl.addEventListener("input", () => render(searchEl.value));
window.addEventListener("hashchange", openCardFromHash);
render("");
openCardFromHash();
