// ---------------------------------------------------------------
// map.js : statewide map with clustering, filters and a tap-to-select
// detail panel. Uses WATERS (hand-entered, cited) from data.js plus
// data/waters.geojson (imported monthly from OpenStreetMap).
// ---------------------------------------------------------------

const OK_BOUNDS = [[33.6, -103.0], [37.0, -94.4]];
const TYPE_COLORS = {
  lake: "#1f5fa8", reservoir: "#1f5fa8", pond: "#2a8c8c",
  river: "#2a7a4b", creek: "#5a9a3a", stream: "#5a9a3a"
};

const map = L.map("map", { preferCanvas: true });
map.fitBounds(OK_BOUNDS);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 18,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors (ODbL)'
}).addTo(map);

const clusters = L.markerClusterGroup({ chunkedLoading: true, showCoverageOnHover: false, maxClusterRadius: 50 });
map.addLayer(clusters);

const panel = document.getElementById("detail-panel");
const fName = document.getElementById("f-name");
const fType = document.getElementById("f-type");
const fCounty = document.getElementById("f-county");
const fCount = document.getElementById("f-count");
const fResults = document.getElementById("f-results");

let ALL = [];        // every water as a plain object
let markersById = {};

const norm = s => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// "Lake Konawa" and "Konawa Lake" should match the same water
const coreName = s => norm(String(s).replace(/\(.*?\)/g, "")).replace(/\b(lake|reservoir|city|of|the|o)\b/g, " ").replace(/\s+/g, " ").trim();
const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function distanceKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function fromCurated(w) {
  return {
    id: w.id, name: w.name, type: w.type, county: w.county, lat: w.lat, lng: w.lng,
    access: w.access, curated: true, source: SOURCES[w.locationSource], osmIds: w.osmIds || [],
    hot: hotInfo(w)
  };
}

function fromOdwc(o) {
  return { ...o, access: `listed by ODWC${o.program ? " (" + o.program + ")" : ""}`, odwc: true, curated: false };
}

function fromOsm(f) {
  const p = f.properties;
  return {
    id: p.id, name: p.name, type: p.type, county: p.county,
    lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0],
    acres: p.acres, miles: p.miles, operator: p.operator,
    access: p.access === "unknown" ? "not verified" : p.access,
    osm: p.osm, curated: false
  };
}

async function loadWaters() {
  const curated = WATERS.filter(w => w.lat).map(fromCurated);
  const odwc = (typeof ODWC_LISTED !== "undefined" ? ODWC_LISTED : []).map(fromOdwc);
  let osm = [];
  try {
    const res = await fetch("data/waters.geojson");
    if (res.ok) osm = (await res.json()).features.map(fromOsm);
  } catch (e) {
    // Opening index.html straight from disk blocks fetch; the map still shows hand-entered waters.
    console.warn("Could not load data/waters.geojson", e);
  }
  // Skip OSM copies of waters we already entered by hand (same core name, within 15 km).
  // Same lake if the core names match, or one contains the other and they're within 1 km
  const sameWater = (c, o) => {
    const x = coreName(c.name), y = coreName(o.name);
    if (x.length < 3 || y.length < 3) return false;
    const d = distanceKm(c, o);
    return (x === y && d < 25) || ((x.includes(y) || y.includes(x)) && d < 1);
  };
  const known = [...curated, ...odwc];
  // Hide OSM copies: same name nearby, or (for ODWC-listed ponds) any OSM water within 300 m
  const linked = new Set(curated.flatMap(c => c.osmIds));
  const deduped = osm.filter(o => !linked.has(o.osm) && !known.some(c =>
    sameWater(c, o) || (c.odwc && distanceKm(c, o) < 0.3)));
  const odwcNew = odwc.filter(o => !curated.some(c => sameWater(c, o)));
  ALL = [...curated, ...odwcNew, ...deduped];
  const heroCount = document.getElementById("hero-count");
  if (heroCount) heroCount.textContent = ALL.length.toLocaleString();
  fillCountyFilter();
  applyFilters();
}

function fillCountyFilter() {
  const counties = new Set();
  ALL.forEach(w => String(w.county || "").split(",").forEach(c => {
    const name = c.replace(/\(.*\)/, "").trim();
    if (name) counties.add(name);
  }));
  [...counties].sort().forEach(c => fCounty.add(new Option(c, c)));
}

function matches(w) {
  const q = norm(fName.value);
  if (q && !norm(w.name).includes(q)) return false;
  const t = fType.value;
  if (t === "lake" && !["lake", "reservoir"].includes(w.type)) return false;
  if (t === "stream" && !["river", "creek", "stream"].includes(w.type)) return false;
  if (t === "pond" && w.type !== "pond") return false;
  if (t === "mine" && !w.curated) return false;
  if (t === "odwc" && !w.odwc && !w.curated) return false;
  if (t === "hot" && !(w.hot && w.hot.length)) return false;
  if (fCounty.value && !String(w.county).includes(fCounty.value)) return false;
  return true;
}

function makeMarker(w) {
  const m = L.circleMarker([w.lat, w.lng], {
    radius: w.curated ? 9 : w.odwc ? 8 : 6,
    color: w.curated ? "#e8a33d" : w.odwc ? "#13707c" : w.community ? "#6b3fa0" : "#fff",
    weight: w.curated || w.odwc || w.community ? 3 : 1,
    fillColor: w.hot && w.hot.length ? "#d9480f" : (TYPE_COLORS[w.type] || "#1f5fa8"),
    fillOpacity: 0.9
  });
  m.on("click", () => selectWater(w));
  return m;
}

function applyFilters() {
  const shown = ALL.filter(matches);
  clusters.clearLayers();
  markersById = {};
  const markers = shown.map(w => (markersById[w.id] = makeMarker(w)));
  clusters.addLayers(markers);
  fCount.textContent = `${shown.length.toLocaleString()} of ${ALL.length.toLocaleString()} waters`;

  // Quick-pick list of name matches (only once the user has typed something)
  if (fName.value.trim().length >= 2) {
    fResults.innerHTML = shown.slice(0, 15).map(w =>
      `<li><button type="button" data-id="${escapeHtml(w.id)}">${escapeHtml(w.name)} <small>${escapeHtml(w.type)} · ${escapeHtml(w.county)}</small></button></li>`).join("");
  } else {
    fResults.innerHTML = "";
  }
}

function selectWater(w) {
  map.setView([w.lat, w.lng], Math.max(map.getZoom(), 11));
  const size = w.acres ? `${w.acres.toLocaleString()} acres (mapped area)` : w.miles ? `${w.miles} miles mapped in this county` : "";
  const accessNote = w.community
    ? `Suggested by a certified angler and approved by a site admin. Access type given: ${escapeHtml(w.access)}. <strong>Not checked by ODWC.</strong> Confirm before you go.`
    : w.odwc
    ? `Public access: <strong>listed by ODWC</strong>${w.program ? " as a " + escapeHtml(w.program) + " site" : ""}. Operator: ${escapeHtml(w.operator || "not listed")}.`
    : w.curated
    ? `Access: ${escapeHtml(w.access)}`
    : `Public access: <strong>not verified</strong>. Check ODWC, the lake operator or posted signs before fishing.`;
  const extra = w.odwc
    ? `<p>Species of interest: ${w.species.map(escapeHtml).join(", ")}<br>Stocked: ${escapeHtml(w.stocked || "not listed")}</p>`
    : (w.aliases ? `<p class="meta">Also mapped as: ${w.aliases.map(escapeHtml).join(", ")}</p>` : "");
  const sourceLine = w.community
    ? `Source given by submitter: <a href="${escapeHtml(w.url)}" target="_blank" rel="noopener">${escapeHtml(w.url)}</a>`
    : w.odwc
    ? `Source: <a href="${w.url}" target="_blank" rel="noopener">ODWC Where to Fish</a> (checked ${escapeHtml(w.checked)})`
    : w.curated
    ? `Pin source: <a href="${w.source.url}" target="_blank" rel="noopener">${escapeHtml(w.source.name)}</a>`
    : `Source: <a href="https://www.openstreetmap.org/${escapeHtml(w.osm)}" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL)`;
  panel.innerHTML = `
    <button type="button" class="panel-close" aria-label="Close">×</button>
    <h2>${escapeHtml(w.name)}</h2>
    <p class="meta">${escapeHtml(w.type)} · County: ${escapeHtml(w.county)}${w.operator ? " · Operator: " + escapeHtml(w.operator) : ""}</p>
    ${size ? `<p>${size}</p>` : ""}
    ${w.hot && w.hot.length ? `<p class="hot-badge">🔥 Biting (ODWC report): ${w.hot.map(h => `${escapeHtml(h.species)} ${escapeHtml(h.rating)}, ${escapeHtml(h.date)}`).join("; ")}</p>` : ""}
    ${extra}
    <p>${accessNote}</p>
    <p><a href="https://www.google.com/maps/search/?api=1&query=${w.lat},${w.lng}" target="_blank" rel="noopener">Open in maps</a></p>
    ${w.description ? `<p>${escapeHtml(w.description)}</p>` : ""}
    ${w.curated ? `<p><a href="#${escapeHtml(w.id)}">See seasons, access and sources ↓</a></p>` : w.odwc || w.community ? "" : `<p class="muted">No stocking, reports or notes entered for this water yet.</p>`}
    <p><small>${sourceLine}</small></p>
    <div id="community-slot"></div>`;
  panel.hidden = false;
  // Lets js/community.js (optional) add comments and catch reports for this water.
  document.dispatchEvent(new CustomEvent("water-selected", { detail: { id: w.id, name: w.name } }));
  panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  panel.querySelector(".panel-close").addEventListener("click", () => { panel.hidden = true; });
}

[fName, fType, fCounty].forEach(el => el.addEventListener("input", applyFilters));
fResults.addEventListener("click", e => {
  const btn = e.target.closest("button[data-id]");
  if (!btn) return;
  const w = ALL.find(x => x.id === btn.dataset.id);
  if (w) selectWater(w);
});

loadWaters();
