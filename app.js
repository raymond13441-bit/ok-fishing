// ---------------------------------------------------------------
// app.js : reads WATERS from data.js and draws a card for each one.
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
  if (water.stocking.length === 0) {
    return "<p class='empty'>No stocking records entered yet.</p>";
  }
  const rows = water.stocking.map(s => `
    <li>
      <strong>${s.species}</strong>: ${s.number.toLocaleString()} fish, ${s.sizeInches} in (${s.year})<br>
      <small>Source: ${sourceLink(s.source)}</small>
    </li>`).join("");
  return `<ul>${rows}</ul>`;
}

function levelHtml(water) {
  if (!water.usgsSiteId) return "<p class='empty'>No gage linked yet.</p>";
  return `<p>Gage: ${sourceLink(water.gageSource)}<br>
          <small>Live reading coming in Step 3.</small></p>`;
}

// Lake-by-lake bait from ODWC fishing reports
function reportsHtml(water) {
  const reports = water.reports || [];
  if (reports.length === 0) return "<p class='empty'>No ODWC report entered yet.</p>";
  return reports.map(r => `
    <p><strong>${r.date}</strong>: ${r.conditions}</p>
    <ul>${r.catches.map(c => `<li><strong>${c.species}</strong> (${c.rating}): ${c.baits}</li>`).join("")}</ul>
    <small>Source: ${sourceLink(r.source)}. A snapshot from that date, not a guarantee.</small>`).join("");
}

// Statewide bait by species from ODWC angler guides
function speciesBaitHtml() {
  return SPECIES_BAIT.map(sp => `
    <div class="block report">
      <h3>${sp.species}</h3>
      <ul>${sp.baits.map(b => `<li>${b}</li>`).join("")}</ul>
      <small>Source: ${sourceLink(sp.source)}</small>
    </div>`).join("");
}

function guideHtml(water) {
  if (water.guideNotes.length === 0) return "<p class='empty'>No notes yet.</p>";
  return "<ul>" + water.guideNotes.map(n => `<li>${n}</li>`).join("") + "</ul>";
}

function cardHtml(water) {
  return `
  <article class="card" id="${water.id}">
    <h2>${water.name}</h2>
    <p class="meta">${water.type} · County: ${water.county} · Access: ${water.access}</p>
    ${water.lat ? `<p class="meta">Location: ${water.lat}, ${water.lng} (<a href="https://www.google.com/maps/search/?api=1&query=${water.lat},${water.lng}" target="_blank" rel="noopener">open in maps</a>) · pin source: ${sourceLink(water.locationSource)}${water.locationNote ? "<br>" + water.locationNote : ""}</p>` : ""}

    <div class="block verified">
      <h3><span class="badge badge-verified">Verified</span> Stocking</h3>
      ${stockingHtml(water)}
    </div>

    <div class="block verified">
      <h3><span class="badge badge-verified">Verified</span> Water level</h3>
      ${levelHtml(water)}
    </div>

    <div class="block report">
      <h3><span class="badge badge-report">ODWC report</span> Baits working lately</h3>
      ${reportsHtml(water)}
    </div>

    <div class="block guide">
      <h3><span class="badge badge-guide">Guide note</span> Lures and tips</h3>
      ${guideHtml(water)}
    </div>
  </article>`;
}

function render(filterText) {
  const q = (filterText || "").toLowerCase().trim();
  const matches = WATERS.filter(w => {
    const reportSpecies = (w.reports || []).flatMap(r => r.catches.map(c => c.species + " " + c.baits));
    const haystack = [w.name, w.county, w.type, ...w.stocking.map(s => s.species), ...reportSpecies]
      .join(" ").toLowerCase();
    return haystack.includes(q);
  });
  listEl.innerHTML = matches.length
    ? matches.map(cardHtml).join("")
    : "<p class='empty'>No waters match that search.</p>";
}

document.getElementById("species-bait-list").innerHTML = speciesBaitHtml();
searchEl.addEventListener("input", () => render(searchEl.value));
render("");

// ---------------- Map ----------------
// Leaflet draws the map; OpenStreetMap provides the background tiles.
const map = L.map("map");
map.fitBounds([[33.6, -103.0], [37.0, -94.4]]);   // whole state of Oklahoma
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 18,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

WATERS.filter(w => w.lat).forEach(w => {
  L.marker([w.lat, w.lng]).addTo(map)
    .bindPopup(`<strong>${w.name}</strong><br>${w.type}<br><a href="#${w.id}">See details</a>`);
});
