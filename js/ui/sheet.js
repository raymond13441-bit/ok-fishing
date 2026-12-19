import { icon } from "../icons.js";
import { isSaved, state, toggleSaved } from "../state.js";
import { $, distanceMi, esc, hotBadgeHtml, hotInfo, latestReport, mapsLink, reportAgeHtml } from "../data-utils.js";
import { accessHtml, fishItHtml, guideHtml, guidesHtml, highlightsHtml, levelHtml, locationHtml, olderReportsHtml, outlineSvg, photoHtml, rentalsHtml, saveLabel, stockingHtml } from "./blocks.js";
import { loadConditions } from "../weather.js";
import { ALL, ensureWaters } from "../map.js";
import { toast } from "./toast.js";

// ---------- Lake card bottom sheet ----------

export function findWater(id) {
  const curated = WATERS.find(w => w.id === id);
  if (curated) return { ...curated, curated: true, hot: hotInfo(curated) };
  if (typeof ALL !== "undefined") { const w = ALL.find(x => x.id === id); if (w) return w; }
  const o = (typeof ODWC_LISTED !== "undefined" ? ODWC_LISTED : []).find(x => x.id === id);
  return o ? { ...o, odwc: true } : null;
}
export function genericBodyHtml(w) {
  const size = w.acres ? `${Number(w.acres).toLocaleString()} acres (mapped area)` : w.miles ? `${w.miles} miles mapped in this county` : "";
  const accessNote = w.community
    ? `Suggested by a certified angler and approved by a site admin. Access type given: ${esc(w.access)}. <strong>Not checked by ODWC.</strong> Confirm before you go.`
    : w.odwc
    ? `Public access: <strong>listed by ODWC</strong>${w.program ? " as a " + esc(w.program) + " site" : ""}. Operator: ${esc(w.operator || "not listed")}.`
    : `Public access: <strong>not verified</strong>. Check ODWC, the lake operator or posted signs before fishing.`;
  const sourceLine = w.community
    ? `Source given by submitter: <a href="${esc(w.url)}" target="_blank" rel="noopener">${esc(w.url)}</a>`
    : w.odwc
    ? `Source: <a href="${esc(w.url)}" target="_blank" rel="noopener">ODWC Where to Fish</a> (checked ${esc(w.checked)})`
    : `Source: <a href="https://www.openstreetmap.org/${esc(w.osm)}" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL)`;
  return `
    ${size ? `<p>${size}</p>` : ""}
    ${w.odwc ? `<p>Species of interest: ${(w.species || []).map(esc).join(", ")}<br>Stocked: ${esc(w.stocked || "not listed")}</p>` : ""}
    ${w.aliases ? `<p class="meta">Also mapped as: ${w.aliases.map(esc).join(", ")}</p>` : ""}
    ${w.description ? `<p>${esc(w.description)}</p>` : ""}
    <p>${accessNote}</p>
    ${w.odwc || w.community ? "" : `<p class="muted">No stocking, reports or notes entered for this water yet.</p>`}
    <p><small>${sourceLine}</small></p>`;
}
// Lake card in "boat ramp" order: who/where -> actions -> live weather and wind ->
// how to fish it (latest ODWC report) -> everything else folded into three sections.
export function sheetSection(title, hint, html) {
  if (!html.trim()) return "";
  return `<details class="sheet-sec"><summary><span><strong>${title}</strong><small>${hint}</small></span>${icon("chevronRight", { size: 18 })}</summary>
    <div class="sheet-sec-body">${html}</div></details>`;
}
export function sheetHtml(w) {
  const place = [w.town, w.county ? `${esc(w.county)} County` : "", state.userLoc && w.lat ? `${Math.round(distanceMi(state.userLoc, w))} mi away` : ""].filter(Boolean).join(" · ");
  const saved = isSaved(w.id);
  const head = w.curated ? photoHtml(w, "sheet-photo") : `<figure class="sheet-photo art small-art" aria-hidden="true">${outlineSvg({})}</figure>`;
  const srcPill = w.curated ? `<span class="badge badge-report">ODWC-researched</span>`
    : w.odwc ? `<span class="badge badge-report">Listed by ODWC</span>`
    : w.community ? `<span class="badge badge-community">Anglers</span>`
    : `<span class="badge badge-guide">Mapped only</span>`;
  const hasReport = w.curated && latestReport(w);
  const zone4 = w.curated ? (hasReport ? fishItHtml(w) : highlightsHtml(w)) : "";
  const rest = w.curated ? [
    sheetSection("Overview and species", "About this water, seasons, stocking, tips",
      [w.description ? `<p class="card-desc">${w.description}</p>` : "", hasReport ? highlightsHtml(w) : "", stockingHtml(w), guideHtml(w)].join("")),
    sheetSection("Access and ramps", "Public access, ramps and bank sites, water level",
      [accessHtml(w), levelHtml(w), locationHtml(w)].join("")),
    sheetSection("Guides, rentals and history", "Licensed guides, boat rentals, older ODWC reports",
      [guidesHtml(w), rentalsHtml(w), olderReportsHtml(w)].join(""))
  ].join("") : genericBodyHtml(w);
  return `${head}
    <div class="sheet-inner">
      <p class="card-type"><span>${esc(w.type)}</span> ${srcPill}</p>
      <h2 id="sheet-title">${esc(w.name)}</h2>
      ${place ? `<p class="card-place">${place}</p>` : ""}
      ${w.curated ? hotBadgeHtml(w) + reportAgeHtml(w) : ""}
      <div class="sheet-actions">
        <a class="btn btn-primary" href="${mapsLink(w.lat, w.lng)}" target="_blank" rel="noopener">${icon("directions", { size: 18 })}Directions</a>
        <button class="btn btn-ghost-dark save-btn" type="button" aria-pressed="${saved}">${saveLabel(saved)}</button>
        <a class="btn btn-ghost-dark" href="#map" data-focus="${esc(w.id)}">${icon("map", { size: 18 })}On map</a>
      </div>
      <div id="conditions" class="conditions-strip" aria-live="polite"></div>
      ${zone4}
      <div class="sheet-secs">${rest}</div>
      <div id="community-slot"></div>
    </div>`;
}
// The control that opened the lake card gets focus back when it closes
let opener = null;
export function openLake(id) {
  const w = typeof id === "object" ? (id.curated ? findWater(id.id) : id) : findWater(id);
  if (!w) return false;
  if ($("lake-sheet").hidden) {
    const a = document.activeElement;
    opener = a && a !== document.body && !a.closest("#lake-sheet") ? a : null;
  }
  state.currentWater = w;
  $("sheet-body").innerHTML = sheetHtml(w);
  const sheet = $("lake-sheet");
  sheet.hidden = false; $("sheet-backdrop").hidden = false;
  sheet.classList.remove("full"); sheet.classList.add("half");
  $("sheet-body").scrollTop = 0;
  // Focus the card itself (not the close button), so screen readers announce
  // the lake name and no focus ring is drawn around the X.
  sheet.focus({ preventScroll: true });
  document.dispatchEvent(new CustomEvent("water-selected", { detail: { id: w.id, name: w.name } }));
  loadConditions(w);
  return true;
}
export function closeSheet() {
  const hadFocus = $("lake-sheet").contains(document.activeElement);
  $("lake-sheet").hidden = true; $("sheet-backdrop").hidden = true; state.currentWater = null;
  if (location.hash.startsWith("#lake/")) history.replaceState(null, "", "#" + (state.lastView || "today"));
  if (hadFocus && opener && document.contains(opener)) opener.focus({ preventScroll: true });
  opener = null;
}
// Save or unsave a lake, with a toast and Undo
function syncSaveButtons(w) {
  const on = isSaved(w.id);
  document.querySelectorAll("#lake-sheet .save-btn").forEach(b => {
    b.innerHTML = saveLabel(on); b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("just-saved", on);
  });
}
export function toggleSaveWithToast(w) {
  toggleSaved(w);
  const on = isSaved(w.id);
  if (state.currentWater && state.currentWater.id === w.id) syncSaveButtons(w);
  toast(on ? `Saved ${w.name}` : `Removed ${w.name} from saved`, {
    icon: "star",
    actionLabel: "Undo",
    onAction: () => { toggleSaved(w); if (state.currentWater && state.currentWater.id === w.id) syncSaveButtons(w); }
  });
}
$("lake-sheet").addEventListener("click", e => {
  if (e.target.closest(".sheet-close")) return closeSheet();
  if (e.target.closest(".sheet-handle")) { const s = $("lake-sheet"); s.classList.toggle("full"); s.classList.toggle("half"); return; }
  const save = e.target.closest(".save-btn");
  if (save && state.currentWater) toggleSaveWithToast(state.currentWater);
  const focus = e.target.closest("[data-focus]");
  if (focus) { window.pendingMapFocus = focus.dataset.focus; }
});
$("sheet-backdrop").addEventListener("click", closeSheet);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("lake-sheet").hidden) closeSheet(); });
// Swipe the handle: up = full, down = half, down again = close
(() => {
  let y0 = null;
  const handle = document.querySelector(".sheet-handle");
  handle.addEventListener("pointerdown", e => { y0 = e.clientY; });
  window.addEventListener("pointerup", e => {
    if (y0 === null) return;
    const dy = e.clientY - y0; y0 = null;
    const s = $("lake-sheet");
    if (dy < -40) { s.classList.add("full"); s.classList.remove("half"); }
    else if (dy > 40) { if (s.classList.contains("full")) { s.classList.remove("full"); s.classList.add("half"); } else closeSheet(); }
  });
})();

