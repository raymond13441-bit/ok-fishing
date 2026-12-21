// ---------------------------------------------------------------
// map.js : full-screen statewide map. Pins are colored by REPORT HEAT
// (Biting now / recent ODWC report / sourced, no report / mapped only).
// Tapping a pin opens the lake card bottom sheet (openLake in js/ui/sheet.js).
// Data: WATERS + ODWC_LISTED (data.js) and data/waters.geojson (monthly OSM import).
// ---------------------------------------------------------------
import { icon } from "./icons.js";
import { $, SPECIES_DEFS, distanceMi, esc, guidesFor, heatOf, hotInfo, rentalsFor, speciesList } from "./data-utils.js";
import { openLake, openLakeAt, sheetVisibleHeight } from "./ui/sheet.js";

export const OK_BOUNDS = [[33.6, -103.0], [37.0, -94.4]];
// Same colors as before; every pin now has a white ring so it reads on satellite too
export const HEAT_STYLE = {
  hot:     { fill: "#d98a12", ring: "#ffffff", r: 10, w: 2.5 },
  recent:  { fill: "#0d5c63", ring: "#ffffff", r: 8.5, w: 2.5 },
  sourced: { fill: "#c8552d", ring: "#ffffff", r: 7.5, w: 2 },
  none:    { fill: "#64757a", ring: "#ffffff", r: 5.5, w: 1.5 }
};
export const NEAR_MILES = 25; // "Near me" = within 25 miles in a straight line (not drive time)

// zoomSnap 0.25 lets the statewide view fit Oklahoma snugly instead of jumping a whole zoom level
export const map = L.map("map", { preferCanvas: true, zoomControl: false, zoomSnap: 0.25, center: [35.5, -98.5], zoom: 6 });
L.control.zoom({ position: "bottomright" }).addTo(map);

// ---------- Locate me (location stays on this device) ----------
let youMarker = null;
export function showYou(loc) {
  const ll = [loc.lat, loc.lng];
  if (!youMarker) youMarker = L.marker(ll, { icon: L.divIcon({ className: "you-dot", html: "<span></span>", iconSize: [22, 22] }), keyboard: false, interactive: false, zIndexOffset: 1000 }).addTo(map);
  else youMarker.setLatLng(ll);
}
const LocateControl = L.Control.extend({
  options: { position: "bottomright" },
  onAdd() {
    const b = L.DomUtil.create("button", "map-locate glass");
    b.type = "button"; b.setAttribute("aria-label", "Center the map on my location"); b.title = "My location";
    b.innerHTML = icon("locate", { size: 20 });
    L.DomEvent.disableClickPropagation(b);
    b.addEventListener("click", () => {
      if (!navigator.geolocation) return;
      b.classList.add("busy");
      navigator.geolocation.getCurrentPosition(p => {
        b.classList.remove("busy");
        mapLoc = { lat: p.coords.latitude, lng: p.coords.longitude };
        document.dispatchEvent(new CustomEvent("user-location", { detail: mapLoc }));
        showYou(mapLoc);
        userMoved = true;
        map.setView([mapLoc.lat, mapLoc.lng], Math.max(map.getZoom(), 10));
      }, () => { b.classList.remove("busy"); b.setAttribute("aria-label", "Location is off. Turn it on in your browser to center the map on you."); },
      { maximumAge: 600000, timeout: 10000 });
    });
    return b;
  }
});
new LocateControl().addTo(map);

// Did the person pan or zoom yet? Until they do, the map keeps Oklahoma framed
// (first open, late layout, phone rotation).
let userMoved = false, fitting = false;
map.on("dragstart", () => { userMoved = true; });
map.on("zoomstart", () => { if (!fitting) userMoved = true; });
export function fitOklahoma() {
  const el = map.getContainer();
  if (!el.offsetWidth || !el.offsetHeight) return false;
  map.invalidateSize({ pan: false });
  const ov = document.querySelector(".map-overlay");
  const phone = window.innerWidth < 700;
  const top = (ov && phone ? ov.offsetTop + ov.offsetHeight : 0) + 12;
  const left = !phone && ov ? ov.offsetWidth + 24 : 12;
  fitting = true;
  map.fitBounds(OK_BOUNDS, { paddingTopLeft: [phone ? 8 : left, top], paddingBottomRight: [phone ? 8 : 64, 12], animate: false });
  fitting = false;
  return true;
}
// The Map tab starts hidden (zero size), so the Oklahoma view is set the first time it opens.
export let mapFitted = false;
// Named so js/radar.js can swap it for satellite or topo
export const streetsLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 18,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors (ODbL)'
}).addTo(map);

export const clusters = L.markerClusterGroup({
  chunkedLoading: true, showCoverageOnHover: false,
  // Wider clusters when zoomed out, so the statewide view isn't a wall of overlapping bubbles
  maxClusterRadius: z => (z <= 7 ? 52 : z <= 9 ? 40 : 32), disableClusteringAtZoom: 12,
  // A cluster turns gold when it holds a "Biting now" water, so hot spots stand out statewide
  iconCreateFunction: c => {
    const kids = c.getAllChildMarkers();
    const heat = kids.some(m => m.options.heat === "hot") ? "hot" : kids.some(m => m.options.heat === "recent") ? "recent" : "";
    const n = c.getChildCount();
    const size = n < 10 ? 32 : n < 100 ? 38 : 44;
    return L.divIcon({ html: `<span>${n}</span>`, className: `heat-cluster ${heat}`, iconSize: L.point(size, size) });
  }
});
map.addLayer(clusters);

export const fName = document.getElementById("f-name");
export const fType = document.getElementById("f-type");
export const fCounty = document.getElementById("f-county");
export const fSpecies = document.getElementById("f-species");
export const fCount = document.getElementById("f-count");
export const fResults = document.getElementById("f-results");
export const chips = [...document.querySelectorAll(".fchip[data-f]")];
export const active = new Set();
export const fLegendBtn = document.getElementById("legend-btn");
export const fListBtn = document.getElementById("list-toggle");
export const mapList = document.getElementById("map-list");

export let ALL = [];        // every water as a plain object
export let markersById = {};
export let mapLoc = null;   // user location for "Near me" (never leaves the device)

export const norm = s => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// "Lake Konawa" and "Konawa Lake" should match the same water
export const coreName = s => norm(String(s).replace(/\(.*?\)/g, "")).replace(/\b(lake|reservoir|city|of|the|o)\b/g, " ").replace(/\s+/g, " ").trim();
export const escapeHtml = esc;

export function distanceKm(a, b) { return distanceMi(a, b) * 1.609344; }

export function fromCurated(w) {
  const x = {
    id: w.id, name: w.name, type: w.type, county: w.county, lat: w.lat, lng: w.lng,
    access: w.access, curated: true, osmIds: w.osmIds || [], reports: w.reports,
    hot: hotInfo(w), species: speciesList(w),
    rentals: rentalsFor(w.id).length > 0, guide: guidesFor(w.id).length > 0
  };
  x.heat = heatOf(x);
  return x;
}
export function fromOdwc(o) {
  const x = { ...o, access: `listed by ODWC${o.program ? " (" + o.program + ")" : ""}`, odwc: true, curated: false };
  x.heat = heatOf(x);
  return x;
}
export function fromOsm(f) {
  const p = f.properties;
  return {
    id: p.id, name: p.name, type: p.type, county: p.county,
    lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0],
    acres: p.acres, miles: p.miles, operator: p.operator, aliases: p.aliases,
    access: p.access === "unknown" ? "not verified" : p.access,
    osm: p.osm, curated: false, heat: "none"
  };
}

// The 3,900-water file is only fetched when the map (or a lake from it) is needed,
// so Today opens fast on weak lake-side signal.
export let watersPromise = null;
export function ensureWaters() { return watersPromise || (watersPromise = loadWaters()); }
export async function loadWaters() {
  const curated = WATERS.filter(w => w.lat).map(fromCurated);
  const odwc = (typeof ODWC_LISTED !== "undefined" ? ODWC_LISTED : []).map(fromOdwc);
  let osm = [];
  ALL = [...curated, ...odwc];
  try {
    const res = await fetch("data/waters.geojson");
    // Creeks and small streams are left off the map (too many pins, rarely fishing destinations). Rivers stay.
    if (res.ok) osm = (await res.json()).features.map(fromOsm).filter(w => w.type !== "creek" && w.type !== "stream");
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
  ALL = [...curated, ...odwcNew, ...deduped, ...ALL.filter(w => w.community)];
  fName.placeholder = "Search OK waters…";
  fName.title = `Search ${ALL.length.toLocaleString()} Oklahoma lakes, rivers and ponds`;
  fillSelects();
  applyFilters();
  document.querySelector(".map-loading")?.remove();
  document.dispatchEvent(new CustomEvent("waters-loaded"));
}

export function fillSelects() {
  const counties = new Set();
  ALL.forEach(w => String(w.county || "").split(",").forEach(c => {
    const name = c.replace(/\(.*\)/, "").trim();
    if (name) counties.add(name);
  }));
  [...counties].sort().forEach(c => fCounty.add(new Option(c, c)));
  SPECIES_DEFS.forEach(d => fSpecies.add(new Option(d.name, d.key)));
}

export function matches(w) {
  const q = norm(fName.value);
  if (q && !norm(w.name).includes(q)) return false;
  const t = fType.value;
  if (t === "lake" && !["lake", "reservoir"].includes(w.type)) return false;
  if (t === "stream" && !["river", "creek", "stream"].includes(w.type)) return false; // "Rivers" option
  if (t === "pond" && w.type !== "pond") return false;
  if (fCounty.value && !String(w.county).includes(fCounty.value)) return false;
  if (fSpecies.value) {
    const def = SPECIES_DEFS.find(d => d.key === fSpecies.value);
    if (!(w.species || []).some(s => def.match.test(s))) return false;
  }
  // Unverified ponds (mapped only, no source) are hidden unless asked for: they are often private
  if (!active.has("unverified") && w.heat === "none" && w.type === "pond" && !q) return false;
  if (active.has("hot") && w.heat !== "hot") return false;
  if (active.has("sourced") && !w.curated && !w.odwc && !w.community) return false;
  if (active.has("rentals") && !w.rentals) return false;
  if (active.has("guide") && !w.guide) return false;
  if (active.has("near") && mapLoc && distanceMi(mapLoc, w) > NEAR_MILES) return false;
  return true;
}

export function makeMarker(w) {
  const s = HEAT_STYLE[w.heat || "none"];
  const m = L.circleMarker([w.lat, w.lng], {
    radius: s.r, color: w.community ? "#6b3fa0" : s.ring, weight: s.w,
    fillColor: s.fill, fillOpacity: 0.95, heat: w.heat
  });
  // Tapping a pin opens the card low ("peek") so the map stays in view
  m.on("click", () => { openLakeAt(w, "peek"); centerAbove(w); history.replaceState(null, "", "#map"); });
  return m;
}

export function applyFilters() {
  const shown = ALL.filter(matches);
  clusters.clearLayers();
  markersById = {};
  clusters.addLayers(shown.map(w => (markersById[w.id] = makeMarker(w))));
  const extra = active.has("near") && mapLoc ? ` within ${NEAR_MILES} mi (straight line)` : "";
  const filtering = [...active].some(f => f !== "unverified") || fType.value || fCounty.value || fSpecies.value;
  fCount.hidden = !filtering;
  fCount.textContent = `${shown.length.toLocaleString()} water${shown.length === 1 ? "" : "s"}${extra}`;
  if (fSpecies.value) fCount.textContent += " with sourced species info";
  renderMapList(shown);
  updateFilterCount();
  if (fName.value.trim().length >= 2) {
    fResults.innerHTML = shown.slice(0, 8).map(w =>
      `<li><button type="button" data-id="${escapeHtml(w.id)}">${escapeHtml(w.name)} <small>${escapeHtml(w.type)} · ${escapeHtml(w.county)}</small></button></li>`).join("");
  } else {
    fResults.innerHTML = "";
  }
  if (active.has("near") && mapLoc && shown.length) map.fitBounds(L.latLngBounds(shown.map(w => [w.lat, w.lng])).pad(0.1), { maxZoom: 11 });
}

// Center the pin in the part of the map the lake card doesn't cover:
// phones = above the bottom sheet; wider screens = left of the docked card (and right of an open list)
export function centerAbove(w, zoom) {
  map.setView([w.lat, w.lng], zoom ?? map.getZoom(), { animate: false });
  const sheet = document.getElementById("lake-sheet");
  if (sheet.hidden) return;
  if (window.innerWidth < 700) {
    // Middle of the strip between the floating search/chips and the top of the card
    const ov = document.querySelector(".map-overlay");
    const ovBottom = ov ? ov.offsetTop + ov.offsetHeight : 0;
    map.panBy([0, (sheetVisibleHeight() - ovBottom) / 2], { animate: false });
    return;
  }
  const listOpen = document.body.classList.contains("map-list-open");
  const left = listOpen ? mapList.offsetWidth + 20 : 0;
  map.panBy([(sheet.offsetWidth + 16 - left) / 2, 0], { animate: false });
}
export function focusWater(w) {
  openLakeAt(w, "peek");
  centerAbove(w, Math.max(map.getZoom(), 12));
}

// Active chips show a check mark (not color alone)
document.querySelectorAll(".map-overlay .fchip[data-f]").forEach(c => c.insertAdjacentHTML("afterbegin", `<span class="chk" aria-hidden="true">${icon("check", { size: 16 })}</span>`));
export const chipLabel = (chip, text) => { chip.querySelector(".lbl").textContent = text; };
[fName, fType, fCounty, fSpecies].forEach(el => el.addEventListener("input", applyFilters));
chips.forEach(chip => chip.addEventListener("click", () => {
  const f = chip.dataset.f;
  const on = !active.has(f);
  if (f === "near" && on && !mapLoc) {
    if (!navigator.geolocation) return;
    chipLabel(chip, "Finding you…");
    navigator.geolocation.getCurrentPosition(p => {
      mapLoc = { lat: p.coords.latitude, lng: p.coords.longitude };
      showYou(mapLoc); userMoved = true;
      chipLabel(chip, `Within ${NEAR_MILES} mi`);
      active.add("near"); chip.setAttribute("aria-pressed", "true"); applyFilters();
    }, () => { chipLabel(chip, "Location off"); }, { maximumAge: 600000, timeout: 10000 });
    return;
  }
  on ? active.add(f) : active.delete(f);
  chip.setAttribute("aria-pressed", String(on));
  applyFilters();
}));

// ---------- Filters panel: species, type, county, rentals, guides, unverified ponds ----------
export const filtersBtn = document.getElementById("filters-btn");
export const filtersPanel = document.getElementById("filters-panel");
export const PANEL_FLAGS = ["rentals", "guide", "unverified"];
export function updateFilterCount() {
  const n = [fSpecies, fType, fCounty].filter(el => el.value).length + PANEL_FLAGS.filter(f => active.has(f)).length;
  const badge = document.getElementById("filters-count");
  badge.hidden = !n; badge.textContent = n;
  filtersBtn.classList.toggle("has-count", n > 0);
  filtersBtn.setAttribute("aria-label", n ? `Filters, ${n} on` : "Filters");
}
export function setFiltersOpen(open) {
  filtersPanel.hidden = !open;
  document.getElementById("filters-scrim").hidden = !open;
  filtersBtn.setAttribute("aria-expanded", String(open));
  if (open) { document.getElementById("layers-panel").hidden = true; document.getElementById("layers-btn")?.setAttribute("aria-expanded", "false"); }
}
filtersBtn.addEventListener("click", () => setFiltersOpen(filtersPanel.hidden));
document.getElementById("layers-btn").addEventListener("click", () => { if (!filtersPanel.hidden) setFiltersOpen(false); });
document.getElementById("filters-done").addEventListener("click", () => { setFiltersOpen(false); filtersBtn.focus(); });
document.getElementById("filters-clear").addEventListener("click", () => {
  [fSpecies, fType, fCounty].forEach(el => { el.value = ""; });
  PANEL_FLAGS.forEach(f => active.delete(f));
  filtersPanel.querySelectorAll(".fchip[data-f]").forEach(c => c.setAttribute("aria-pressed", "false"));
  applyFilters();
});
document.getElementById("filters-scrim").addEventListener("click", () => { setFiltersOpen(false); filtersBtn.focus(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !filtersPanel.hidden) { setFiltersOpen(false); filtersBtn.focus(); } });
document.addEventListener("user-location", e => { mapLoc = e.detail; });
fResults.addEventListener("click", e => {
  const btn = e.target.closest("button[data-id]");
  if (!btn) return;
  const w = ALL.find(x => x.id === btn.dataset.id);
  if (w) { fResults.innerHTML = ""; fName.blur(); focusWater(w); history.replaceState(null, "", "#map"); }
});

// ---------- List view (and the left column on wide screens) ----------
export const HEAT_LABEL = { hot: icon("flame", { size: 14 }) + " Biting", recent: "ODWC report", sourced: "Sourced", none: "Mapped only" };
export function renderMapList(shown) {
  if (fListBtn.getAttribute("aria-pressed") !== "true") return;
  const rank = { hot: 0, recent: 1, sourced: 2, none: 3 };
  const rows = shown.slice().sort((a, b) => rank[a.heat] - rank[b.heat] ||
    (mapLoc ? distanceMi(mapLoc, a) - distanceMi(mapLoc, b) : a.name.localeCompare(b.name))).slice(0, 150);
  mapList.innerHTML = `<ul class="rows">${rows.map(w => `<li class="row"><button type="button" data-id="${escapeHtml(w.id)}">${escapeHtml(w.name)}</button>
    <span class="heat-chip h-${w.heat}">${HEAT_LABEL[w.heat]}</span>${mapLoc ? `<span class="dist">${Math.round(distanceMi(mapLoc, w))} mi</span>` : ""}
    <div class="row-detail">${escapeHtml(w.type)} · ${escapeHtml(w.county)}</div></li>`).join("")}</ul>
    ${shown.length > rows.length ? `<p class="tiny muted">Showing ${rows.length} of ${shown.length.toLocaleString()}. Search or filter to narrow it down.</p>` : ""}`;
}
fListBtn.addEventListener("click", () => {
  const on = fListBtn.getAttribute("aria-pressed") !== "true";
  fListBtn.setAttribute("aria-pressed", String(on));
  document.body.classList.toggle("map-list-open", on);
  fListBtn.innerHTML = icon(on ? "map" : "list");
  fListBtn.setAttribute("aria-label", on ? "Show the map" : "Show as a list");
  if (on) renderMapList(ALL.filter(matches)); else setTimeout(() => map.invalidateSize(), 50);
});
mapList.addEventListener("click", e => {
  const b = e.target.closest("button[data-id]"); if (!b) return;
  const w = ALL.find(x => x.id === b.dataset.id); if (!w) return;
  if (window.innerWidth < 700 && fListBtn.getAttribute("aria-pressed") === "true") fListBtn.click();
  focusWater(w); history.replaceState(null, "", "#map");
});
fLegendBtn.addEventListener("click", () => {
  const legend = document.getElementById("map-legend");
  legend.hidden = !legend.hidden; fLegendBtn.setAttribute("aria-expanded", String(!legend.hidden));
});

// Leaflet needs a size refresh when its tab becomes visible; the first time, fit Oklahoma
document.addEventListener("view-shown", async e => {
  if (e.detail !== "map") return;
  ensureWaters();
  // Wait until the tab is really visible and laid out, then size the map and frame Oklahoma
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  map.invalidateSize();
  if (!mapFitted || !userMoved) mapFitted = fitOklahoma() || mapFitted;
  if (window.pendingMapFocus) {
    await ensureWaters();
    const w = ALL.find(x => x.id === window.pendingMapFocus);
    window.pendingMapFocus = null;
    if (w) { userMoved = true; map.setView([w.lat, w.lng], 12); }
  }
});
// If the map's box changes size before the person has moved it (phone toolbars
// settling, rotation, the overlay wrapping), frame Oklahoma again.
if ("ResizeObserver" in window) {
  let t = null;
  new ResizeObserver(() => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (document.body.dataset.view !== "map") return;
      map.invalidateSize({ pan: false });
      if (!userMoved && !window.pendingMapFocus) fitOklahoma();
    }, 120);
  }).observe(document.getElementById("map"));
}
// Curated and ODWC pins are ready at once; imported waters load when the map is first opened
ALL = [...WATERS.filter(w => w.lat).map(fromCurated), ...(typeof ODWC_LISTED !== "undefined" ? ODWC_LISTED : []).map(fromOdwc)];

// Keep the list below the search box and chips, however tall the wrapped chips get
export const overlayEl = document.querySelector(".map-overlay");
if (overlayEl && "ResizeObserver" in window) {
  new ResizeObserver(() => document.documentElement.style.setProperty("--overlay-h", overlayEl.offsetHeight + "px")).observe(overlayEl);
}
