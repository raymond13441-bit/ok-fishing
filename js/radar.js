// ---------------------------------------------------------------
// radar.js : map styles (streets, satellite, topo) and the Oklahoma
// weather layer (looped NWS radar for the past hour + active NWS alerts).
//
// Sources (all free, no key):
// - Satellite and topo tiles: USGS The National Map (public domain).
//   https://www.usgs.gov/faqs/what-are-terms-uselicensing-map-services-and-data-national-map
// - Radar: NWS MRMS base reflectivity image service (NOAA). One image per frame,
//   cut to Oklahoma's box, then clipped to the state outline (data/ok-state.json, US Census).
// - Alerts: api.weather.gov/alerts/active?area=OK
// Radar shows what already fell. It is not a forecast.
// ---------------------------------------------------------------
import { icon } from "./icons.js";
import { $, esc } from "./data-utils.js";
import { map, streetsLayer } from "./map.js";

(() => {
  const USGS = "https://basemap.nationalmap.gov/arcgis/rest/services";
  const USGS_ATTR = 'Base map: <a href="https://www.usgs.gov/faqs/what-are-terms-uselicensing-map-services-and-data-national-map" target="_blank" rel="noopener">USGS The National Map</a>';
  const RADAR = "https://mapservices.weather.noaa.gov/eventdriven/rest/services/radar/radar_base_reflectivity_time/ImageServer";
  const ALERTS = "https://api.weather.gov/alerts/active?area=OK";
  const RADAR_BOX = L.latLngBounds([33.55, -103.1], [37.1, -94.35]); // Oklahoma plus a small margin
  const LOOP_MINUTES = 60, MAX_FRAMES = 10, FRAME_MS = 650, HOLD_MS = 1800, REFRESH_MS = 5 * 60 * 1000;
  const $ = id => document.getElementById(id);

  // ---------- Map styles ----------
  const bases = {
    streets: streetsLayer,
    satellite: L.tileLayer(`${USGS}/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 18, maxNativeZoom: 16, attribution: USGS_ATTR }),
    topo: L.tileLayer(`${USGS}/USGSTopo/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 18, maxNativeZoom: 16, attribution: USGS_ATTR })
  };
  let base = "streets";
  function setBase(name) {
    if (!bases[name]) return;
    // Always record the style on <body> (even for the starting "streets"),
    // so the dark-mode map rule in styles.css can match.
    document.body.dataset.basemap = name;
    if (name === base) return;
    map.removeLayer(bases[base]);
    bases[name].addTo(map).bringToBack();
    base = name;
    document.body.dataset.basemap = name;
    try { localStorage.setItem("okf-basemap", name); } catch (e) {}
    const r = document.querySelector(`input[name=basemap][value=${name}]`);
    if (r) r.checked = true;
  }
  document.querySelectorAll("input[name=basemap]").forEach(r => r.addEventListener("change", () => setBase(r.value)));
  setBase(localStorage.getItem("okf-basemap") || "streets");

  const layersBtn = $("layers-btn"), panel = $("layers-panel");
  layersBtn.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    layersBtn.setAttribute("aria-expanded", String(!panel.hidden));
  });

  // ---------- Radar ----------
  map.createPane("radar");
  map.getPane("radar").style.zIndex = 390; // above tiles, below pins
  map.getPane("radar").style.pointerEvents = "none";
  const alertsLayer = L.geoJSON(null, {
    style: f => ({ color: alertColor(f.properties), weight: 2, fillOpacity: 0.12 }),
    onEachFeature: (f, l) => l.bindPopup(alertHtml(f.properties, true))
  });

  let frames = [];       // [{ time, overlay }]
  let idx = 0, timer = null, playing = true, on = false, refreshTimer = null, clipPath = null;
  const bar = $("radar-bar"), slider = $("radar-slider"), timeEl = $("radar-time"), playBtn = $("radar-play");
  const alertsBtn = $("radar-alerts-btn"), alertsBox = $("radar-alerts"), check = $("radar-on");

  const fmtTime = ms => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const minsAgo = ms => Math.max(0, Math.round((Date.now() - ms) / 60000));

  // The state outline, as a CSS clip-path in percent of the radar image (so rain stops at the border)
  async function loadClip() {
    if (clipPath !== null) return clipPath;
    clipPath = "";
    try {
      const gj = await (await fetch("data/ok-state.json")).json();
      const P = ll => L.CRS.EPSG3857.project(L.latLng(ll[1], ll[0]));
      const nw = L.CRS.EPSG3857.project(RADAR_BOX.getNorthWest()), se = L.CRS.EPSG3857.project(RADAR_BOX.getSouthEast());
      const g = (gj.features ? gj.features[0].geometry : gj.geometry || gj);
      const polys = g.type === "MultiPolygon" ? g.coordinates : [g.coordinates];
      // Oklahoma is one piece; use the largest outer ring
      const ring = polys.map(p => p[0]).sort((a, b) => b.length - a.length)[0];
      const pts = ring.map(ll => { const p = P(ll); return `${((p.x - nw.x) / (se.x - nw.x) * 100).toFixed(2)}% ${((nw.y - p.y) / (nw.y - se.y) * 100).toFixed(2)}%`; });
      clipPath = `polygon(${pts.join(",")})`;
    } catch (e) { clipPath = ""; } // no outline yet: show the whole box
    return clipPath;
  }

  function imageUrl(f) {
    const nw = L.CRS.EPSG3857.project(RADAR_BOX.getNorthWest()), se = L.CRS.EPSG3857.project(RADAR_BOX.getSouthEast());
    const w = 1000, h = Math.round(w * (nw.y - se.y) / (se.x - nw.x));
    const q = new URLSearchParams({
      bbox: [nw.x, se.y, se.x, nw.y].map(v => v.toFixed(0)).join(","), bboxSR: 3857, imageSR: 3857,
      size: `${w},${h}`, format: "png", f: "image",
      mosaicRule: JSON.stringify({ mosaicMethod: "esriMosaicLockRaster", lockRasterIds: [f.oid] })
    });
    return `${RADAR}/exportImage?${q}`;
  }

  async function loadFrames() {
    const since = Date.now() - LOOP_MINUTES * 60000;
    const q = new URLSearchParams({
      where: "idp_subset='CONUS'", outFields: "objectid,idp_validtime", returnGeometry: "false",
      orderByFields: "idp_validtime DESC", resultRecordCount: String(MAX_FRAMES * 2), f: "json"
    });
    const res = await fetch(`${RADAR}/query?${q}`);
    if (!res.ok) throw new Error("radar list " + res.status);
    const js = await res.json();
    if (js.error) throw new Error(js.error.message || "radar list error");
    let list = (js.features || []).map(f => ({ oid: f.attributes.objectid, time: f.attributes.idp_validtime }))
      .filter(f => f.time >= since).sort((a, b) => a.time - b.time);
    if (!list.length) list = (js.features || []).slice(0, 1).map(f => ({ oid: f.attributes.objectid, time: f.attributes.idp_validtime }));
    list = list.slice(-MAX_FRAMES);
    const clip = await loadClip();
    // Keep frames we already have; add new ones
    const old = new Map(frames.map(f => [f.oid, f]));
    const next = [];
    for (const f of list) {
      if (old.has(f.oid)) { next.push(old.get(f.oid)); old.delete(f.oid); continue; }
      const overlay = L.imageOverlay(imageUrl(f), RADAR_BOX, { pane: "radar", opacity: 0, interactive: false, alt: "", className: "radar-img" });
      overlay.addTo(map);
      const img = overlay.getElement();
      if (clip) img.style.clipPath = clip;
      img.addEventListener("error", () => { f.bad = true; });
      next.push({ ...f, overlay });
    }
    old.forEach(f => map.removeLayer(f.overlay));
    frames = next;
    slider.max = String(Math.max(0, frames.length - 1));
    if (!frames.length) throw new Error("no radar frames");
  }

  function show(i) {
    if (!frames.length) return;
    idx = (i + frames.length) % frames.length;
    frames.forEach((f, k) => f.overlay.setOpacity(k === idx && !f.bad ? 0.72 : 0));
    slider.value = String(idx);
    const f = frames[idx];
    const ago = minsAgo(f.time);
    timeEl.textContent = `${fmtTime(f.time)} · ${ago ? ago + " min ago" : "now"}${f.bad ? " (frame missing)" : ""}`;
  }
  function tick() {
    show(idx + 1);
    timer = setTimeout(tick, idx === frames.length - 1 ? HOLD_MS : FRAME_MS);
  }
  function play(yes) {
    playing = yes;
    clearTimeout(timer);
    playBtn.innerHTML = icon(yes ? "pause" : "play");
    playBtn.setAttribute("aria-label", yes ? "Pause radar loop" : "Play radar loop");
    if (yes && frames.length > 1) timer = setTimeout(tick, FRAME_MS);
  }
  playBtn.addEventListener("click", () => play(!playing));
  slider.addEventListener("input", () => { play(false); show(Number(slider.value)); });

  // ---------- Alerts ----------
  const SEV = { Extreme: "#7a0177", Severe: "#c0262d", Moderate: "#e07a12", Minor: "#d4b000" };
  function alertColor(p) { return /Tornado/.test(p.event) ? "#c0262d" : SEV[p.severity] || "#6b7a80"; }
  function alertHtml(p, short) {
    const until = p.ends || p.expires;
    const head = `<strong>${esc(p.event)}</strong>${until ? ` until ${esc(new Date(until).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }))}` : ""}`;
    if (short) return `${head}<br><small>${esc(p.areaDesc || "")}</small><br><small>Source: National Weather Service</small>`;
    return `<details class="alert-item" style="--ac:${alertColor(p)}"><summary>${head}<br><small>${esc(p.areaDesc || "")}</small></summary>
      <p>${esc(p.description || "").replace(/\n\n/g, "<br><br>")}</p>${p.instruction ? `<p><strong>What to do:</strong> ${esc(p.instruction)}</p>` : ""}</details>`;
  }
  async function loadAlerts() {
    try {
      const res = await fetch(ALERTS, { headers: { Accept: "application/geo+json" } });
      if (!res.ok) throw new Error(res.status);
      const gj = await res.json();
      const feats = (gj.features || []).filter(f => f.properties && f.properties.status !== "Test");
      alertsLayer.clearLayers();
      alertsLayer.addData({ type: "FeatureCollection", features: feats.filter(f => f.geometry) });
      alertsBtn.hidden = false;
      alertsBtn.innerHTML = feats.length ? `${icon("alert", { size: 16 })} ${feats.length} NWS alert${feats.length > 1 ? "s" : ""}` : "No NWS alerts";
      alertsBtn.classList.toggle("has-alerts", feats.length > 0);
      alertsBox.innerHTML = feats.length
        ? feats.map(f => alertHtml(f.properties)).join("") + `<small class="src">${icon("info", { size: 14 })} Source: National Weather Service, active alerts for Oklahoma</small>`
        : `<p>No active National Weather Service alerts for Oklahoma right now.</p>`;
    } catch (e) {
      alertsBtn.hidden = false;
      alertsBtn.textContent = "Alerts unavailable";
      alertsBox.innerHTML = `<p>Couldn't load NWS alerts. Check <a href="https://www.weather.gov/oun/" target="_blank" rel="noopener">NWS Norman</a> or <a href="https://www.weather.gov/tsa/" target="_blank" rel="noopener">NWS Tulsa</a>.</p>`;
    }
  }
  alertsBtn.addEventListener("click", () => {
    alertsBox.hidden = !alertsBox.hidden;
    alertsBtn.setAttribute("aria-expanded", String(!alertsBox.hidden));
  });

  // ---------- On / off ----------
  async function refresh() {
    try {
      await loadFrames();
      show(frames.length - 1);
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      play(playing && !reduce);
    } catch (e) {
      timeEl.innerHTML = `Radar unavailable right now. <a href="https://radar.weather.gov/" target="_blank" rel="noopener">NWS radar</a>`;
    }
  }
  async function start() {
    if (on) return;
    on = true; check.checked = true; bar.hidden = false;
    document.body.classList.add("radar-on");
    timeEl.textContent = "Loading radar…";
    alertsLayer.addTo(map);
    // Show the whole state so incoming weather is visible
    if (map.getZoom() > 7) map.fitBounds(RADAR_BOX);
    await Promise.all([refresh(), loadAlerts()]);
    refreshTimer = setInterval(() => { if (!document.hidden) { refresh(); loadAlerts(); } }, REFRESH_MS);
  }
  function stop() {
    on = false; check.checked = false; bar.hidden = true; alertsBox.hidden = true;
    document.body.classList.remove("radar-on");
    clearTimeout(timer); clearInterval(refreshTimer);
    frames.forEach(f => map.removeLayer(f.overlay)); frames = [];
    map.removeLayer(alertsLayer);
    if (location.hash === "#map/radar") history.replaceState(null, "", "#map");
  }
  check.addEventListener("change", () => (check.checked ? start() : stop()));
  $("radar-close").addEventListener("click", stop);
  document.addEventListener("radar-request", () => { panel.hidden = true; start(); });
  // Pause the loop while the map is off screen
  document.addEventListener("view-shown", e => { if (on && e.detail !== "map") play(false); });
})();
