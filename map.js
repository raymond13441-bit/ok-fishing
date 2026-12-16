// ---------------------------------------------------------------
// map.js : full-screen statewide map. Pins are colored by REPORT HEAT
// (Biting now / recent ODWC report / sourced, no report / mapped only).
// Tapping a pin opens the lake card bottom sheet (openLake in app.js).
// Data: WATERS + ODWC_LISTED (data.js) and data/waters.geojson (monthly OSM import).
// ---------------------------------------------------------------

const OK_BOUNDS = [[33.6, -103.0], [37.0, -94.4]];
const HEAT_STYLE = {
  hot:     { fill: "#e0a526", ring: "#5a3a00", r: 10, w: 3 },
  recent:  { fill: "#0f6e73", ring: "#ffffff", r: 9,  w: 2.5 },
  sourced: { fill: "#b5532f", ring: "#ffffff", r: 8,  w: 2 },
  none:    { fill: "#7d8a90", ring: "#ffffff", r: 5,  w: 1 }
};
const NEAR_MILES = 25; // "Near me" = within 25 miles in a straight line (not drive time)

const map = L.map("map", { preferCanvas: true, zoomControl: false });
L.control.zoom({ position: "bottomright" }).addTo(map);
map.fitBounds(OK_BOUNDS);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 18,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors (ODbL)'
}).addTo(map);

const clusters = L.markerClusterGroup({
  chunkedLoading: true, showCoverageOnHover: false, maxClusterRadius: 50,
  // A cluster turns gold when it holds a "Biting now" water, so hot spots stand out statewide
  iconCreateFunction: c => {
    const kids = c.getAllChildMarkers();
    const heat = kids.some(m => m.options.heat === "hot") ? "hot" : kids.some(m => m.options.heat === "recent") ? "recent" : "";
    const n = c.getChildCount();
    return L.divIcon({ html: `<span>${n}</span>`, className: `heat-cluster ${heat}`, iconSize: L.point(n > 99 ? 44 : 38, n > 99 ? 44 : 38) });
  }
});
map.addLayer(clusters);

const fName = document.getElementById("f-name");
const fType = document.getElementById("f-type");
const fCounty = document.getElementById("f-county");
const fSpecies = document.getElementById("f-species");
const fCount = document.getElementById("f-count");
const fResults = document.getElementById("f-results");
const chips = [...document.querySelectorAll(".fchip[data-f]")];
const active = new Set();

let ALL = [];        // every water as a plain object
let markersById = {};
let mapLoc = null;   // user location for "Near me" (never leaves the device)

const norm = s => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// "Lake Konawa" and "Konawa Lake" should match the same water
const coreName = s => norm(String(s).replace(/\(.*?\)/g, "")).replace(/\b(lake|reservoir|city|of|the|o)\b/g, " ").replace(/\s+/g, " ").trim();
const escapeHtml = esc;

function distanceKm(a, b) { return distanceMi(a, b) * 1.609344; }

function fromCurated(w) {
  const x = {
    id: w.id, name: w.name, type: w.type, county: w.county, lat: w.lat, lng: w.lng,
    access: w.access, curated: true, osmIds: w.osmIds || [], reports: w.reports,
    hot: hotInfo(w), species: speciesList(w),
    rentals: rentalsFor(w.id).length > 0, guide: guidesFor(w.id).length > 0
  };
  x.heat = heatOf(x);
  return x;
}
function fromOdwc(o) {
  const x = { ...o, access: `listed by ODWC${o.program ? " (" + o.program + ")" : ""}`, odwc: true, curated: false };
  x.heat = heatOf(x);
  return x;
}
function fromOsm(f) {
  const p = f.properties;
  return {
    id: p.id, name: p.name, type: p.type, county: p.county,
    lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0],
    acres: p.acres, miles: p.miles, operator: p.operator, aliases: p.aliases,
    access: p.access === "unknown" ? "not verified" : p.access,
    osm: p.osm, curated: false, heat: "none"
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
    console.warn("Could not load data/waters.geojson", e);
  }
  // Same lake if the core names match within 25 km, or one contains the other within 1 km
  const sameWater = (c, o) => {
    const x = coreName(c.name), y = coreName(o.name);
    if (x.length < 3 || y.length < 3) return false;
    const d = distanceKm(c, o);
    return (x === y && d < 25) || ((x.includes(y) || y.includes(x)) && d < 1);
  };
  const known = [...curated, ...odwc];
  const linked = new Set(curated.flatMap(c => c.osmIds));
  const deduped = osm.filter(o => !linked.has(o.osm) && !known.some(c =>
    sameWater(c, o) || (c.odwc && distanceKm(c, o) < 0.3)));
  const odwcNew = odwc.filter(o => !curated.some(c => sameWater(c, o)));
  ALL = [...curated, ...odwcNew, ...deduped];
  fName.placeholder = `Search ${ALL.length.toLocaleString()} lakes, rivers and ponds`;
  fillSelects();
  applyFilters();
  document.querySelector(".map-loading")?.remove();
  document.dispatchEvent(new CustomEvent("waters-loaded"));
}

function fillSelects() {
  const counties = new Set();
  ALL.forEach(w => String(w.county || "").split(",").forEach(c => {
    const name = c.replace(/\(.*\)/, "").trim();
    if (name) counties.add(name);
  }));
  [...counties].sort().forEach(c => fCounty.add(new Option(c, c)));
  SPECIES_DEFS.forEach(d => fSpecies.add(new Option(d.name, d.key)));
}

function matches(w) {
  const q = norm(fName.value);
  if (q && !norm(w.name).includes(q)) return false;
  const t = fType.value;
  if (t === "lake" && !["lake", "reservoir"].includes(w.type)) return false;
  if (t === "stream" && !["river", "creek", "stream"].includes(w.type)) return false;
  if (t === "pond" && w.type !== "pond") return false;
  if (fCounty.value && !String(w.county).includes(fCounty.value)) return false;
  if (fSpecies.value) {
    const def = SPECIES_DEFS.find(d => d.key === fSpecies.value);
    if (!(w.species || []).some(s => def.match.test(s))) return false;
  }
  if (active.has("hot") && w.heat !== "hot") return false;
  if (active.has("sourced") && !w.curated && !w.odwc && !w.community) return false;
  if (active.has("rentals") && !w.rentals) return false;
  if (active.has("guide") && !w.guide) return false;
  if (active.has("near") && mapLoc && distanceMi(mapLoc, w) > NEAR_MILES) return false;
  return true;
}

function makeMarker(w) {
  const s = HEAT_STYLE[w.heat || "none"];
  const m = L.circleMarker([w.lat, w.lng], {
    radius: s.r, color: w.community ? "#6b3fa0" : s.ring, weight: s.w,
    fillColor: s.fill, fillOpacity: 0.95, heat: w.heat
  });
  m.on("click", () => { openLake(w); centerAbove(w); history.replaceState(null, "", "#map"); });
  return m;
}

function applyFilters() {
  const shown = ALL.filter(matches);
  clusters.clearLayers();
  markersById = {};
  clusters.addLayers(shown.map(w => (markersById[w.id] = makeMarker(w))));
  const extra = active.has("near") && mapLoc ? ` within ${NEAR_MILES} mi (straight line)` : "";
  fCount.textContent = `${shown.length.toLocaleString()} of ${ALL.length.toLocaleString()} waters${extra}`;
  if (fSpecies.value) fCount.textContent += " · species filter shows only waters with sourced species info";
  if (fName.value.trim().length >= 2) {
    fResults.innerHTML = shown.slice(0, 8).map(w =>
      `<li><button type="button" data-id="${escapeHtml(w.id)}">${escapeHtml(w.name)} <small>${escapeHtml(w.type)} · ${escapeHtml(w.county)}</small></button></li>`).join("");
  } else {
    fResults.innerHTML = "";
  }
  if (active.has("near") && mapLoc && shown.length) map.fitBounds(L.latLngBounds(shown.map(w => [w.lat, w.lng])).pad(0.1), { maxZoom: 11 });
}

// Center the pin in the part of the map the bottom sheet doesn't cover
function centerAbove(w, zoom) {
  map.setView([w.lat, w.lng], zoom ?? map.getZoom(), { animate: false });
  const sheet = document.getElementById("lake-sheet");
  if (window.innerWidth < 700 && !sheet.hidden) map.panBy([0, sheet.offsetHeight / 2], { animate: false });
}
function focusWater(w) {
  openLake(w);
  centerAbove(w, Math.max(map.getZoom(), 12));
}

[fName, fType, fCounty, fSpecies].forEach(el => el.addEventListener("input", applyFilters));
chips.forEach(chip => chip.addEventListener("click", () => {
  const f = chip.dataset.f;
  const on = !active.has(f);
  if (f === "near" && on && !mapLoc) {
    if (!navigator.geolocation) return;
    chip.textContent = "📍 Finding you…";
    navigator.geolocation.getCurrentPosition(p => {
      mapLoc = { lat: p.coords.latitude, lng: p.coords.longitude };
      chip.textContent = `📍 Within ${NEAR_MILES} mi`;
      active.add("near"); chip.setAttribute("aria-pressed", "true"); applyFilters();
    }, () => { chip.textContent = "📍 Location off"; }, { maximumAge: 600000, timeout: 10000 });
    return;
  }
  on ? active.add(f) : active.delete(f);
  chip.setAttribute("aria-pressed", String(on));
  applyFilters();
}));
document.addEventListener("user-location", e => { mapLoc = e.detail; });
fResults.addEventListener("click", e => {
  const btn = e.target.closest("button[data-id]");
  if (!btn) return;
  const w = ALL.find(x => x.id === btn.dataset.id);
  if (w) { fResults.innerHTML = ""; fName.blur(); focusWater(w); history.replaceState(null, "", "#map"); }
});

// Leaflet needs a size refresh when its tab becomes visible
document.addEventListener("view-shown", e => {
  if (e.detail !== "map") return;
  setTimeout(() => {
    map.invalidateSize();
    if (window.pendingMapFocus) {
      const w = ALL.find(x => x.id === window.pendingMapFocus);
      window.pendingMapFocus = null;
      if (w) map.setView([w.lat, w.lng], 12);
    }
  }, 50);
});

loadWaters();
