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
    access: w.access, curated: true, source: SOURCES[w.locationSource]
  };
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
  let osm = [];
  try {
    const res = await fetch("data/waters.geojson");
    if (res.ok) osm = (await res.json()).features.map(fromOsm);
  } catch (e) {
    // Opening index.html straight from disk blocks fetch; the map still shows hand-entered waters.
    console.warn("Could not load data/waters.geojson", e);
  }
  // Skip OSM copies of waters we already entered by hand (same core name, within 15 km).
  const sameName = (a, b) => {
    const x = coreName(a), y = coreName(b);
    return x.length >= 3 && y.length >= 3 && (x === y || x.includes(y) || y.includes(x));
  };
  const deduped = osm.filter(o => !curated.some(c => sameName(c.name, o.name) && distanceKm(c, o) < 25));
  ALL = [...curated, ...deduped];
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
  if (fCounty.value && !String(w.county).includes(fCounty.value)) return false;
  return true;
}

function makeMarker(w) {
  const m = L.circleMarker([w.lat, w.lng], {
    radius: w.curated ? 9 : 6,
    color: w.curated ? "#c07a1a" : "#fff",
    weight: w.curated ? 3 : 1,
    fillColor: TYPE_COLORS[w.type] || "#1f5fa8",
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
  const accessNote = w.curated
    ? `Access: ${escapeHtml(w.access)}`
    : `Public access: <strong>not verified</strong>. Check ODWC, the lake operator or posted signs before fishing.`;
  const sourceLine = w.curated
    ? `Pin source: <a href="${w.source.url}" target="_blank" rel="noopener">${escapeHtml(w.source.name)}</a>`
    : `Source: <a href="https://www.openstreetmap.org/${escapeHtml(w.osm)}" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL)`;
  panel.innerHTML = `
    <button type="button" class="panel-close" aria-label="Close">×</button>
    <h2>${escapeHtml(w.name)}</h2>
    <p class="meta">${escapeHtml(w.type)} · County: ${escapeHtml(w.county)}${w.operator ? " · Operator: " + escapeHtml(w.operator) : ""}</p>
    ${size ? `<p>${size}</p>` : ""}
    <p>${accessNote}</p>
    <p><a href="https://www.google.com/maps/search/?api=1&query=${w.lat},${w.lng}" target="_blank" rel="noopener">Open in maps</a></p>
    ${w.curated ? `<p><a href="#${escapeHtml(w.id)}">See seasons, access and sources ↓</a></p>` : `<p class="empty">No stocking, reports or notes entered for this water yet.</p>`}
    <p><small>${sourceLine}</small></p>`;
  panel.hidden = false;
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
