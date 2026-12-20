import { icon } from "../icons.js";
import { isSaved, state, toggleSaved } from "../state.js";
import { $, distanceMi, esc, hotBadgeHtml, hotInfo, latestReport, mapsLink, reportAgeHtml } from "../data-utils.js";
import { accessHtml, fishItHtml, guideHtml, guidesHtml, highlightsHtml, levelHtml, locationHtml, olderReportsHtml, outlineSvg, photoHtml, rentalsHtml, stockingHtml } from "./blocks.js";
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
  const head = w.curated ? photoHtml(w, "sheet-photo") : `<figure class="sheet-photo art small-art" aria-hidden="true">${outlineSvg({})}</figure>`;
  // Unverified mapped waters: the access warning comes before anything folded away
  const accessWarn = !w.curated && !w.odwc && !w.community
    ? `<p class="access-warn">${icon("alert", { size: 18 })}<span><strong>Public access: not verified.</strong> Check ODWC, the lake operator or posted signs before fishing.</span></p>` : "";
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
      ${w.curated ? `<div class="sheet-badges">${hotBadgeHtml(w)}${reportAgeHtml(w)}</div>` : ""}
      <div class="sheet-actions">
        <a class="btn btn-primary" href="${mapsLink(w.lat, w.lng)}" target="_blank" rel="noopener">${icon("directions", { size: 18 })}Directions</a>
        <a class="btn btn-ghost-dark" href="#map" data-focus="${esc(w.id)}">${icon("map", { size: 18 })}On map</a>
      </div>
      ${accessWarn}
      <div id="conditions" class="conditions" aria-live="polite"></div>
      ${zone4 ? `<hr class="zone-rule">${zone4}` : ""}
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
  const wasHidden = sheet.hidden;
  sheet.hidden = false; $("sheet-backdrop").hidden = false;
  $("sheet-body").scrollTop = 0;
  syncSaveButtons(w);
  sheet.querySelector(".sheet-save").classList.remove("just-saved");
  setDetent(openDetent || "half", { instant: !wasHidden, fromBelow: wasHidden });
  openDetent = null;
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
  const b = $("lake-sheet").querySelector(".sheet-save");
  b.innerHTML = icon("star", { fill: on, size: 20 });
  b.setAttribute("aria-pressed", String(on));
  b.setAttribute("aria-label", on ? `Saved. Remove ${w.name} from saved lakes` : `Save ${w.name}`);
  b.classList.toggle("just-saved", on);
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
  if (e.target.closest(".sheet-handle")) { cycleDetent(); return; }
  const save = e.target.closest(".sheet-save");
  if (save && state.currentWater) toggleSaveWithToast(state.currentWater);
  const focus = e.target.closest("[data-focus]");
  if (focus) { window.pendingMapFocus = focus.dataset.focus; }
});
$("sheet-backdrop").addEventListener("click", closeSheet);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("lake-sheet").hidden) closeSheet(); });
// ---------- Resting heights on phones: peek, half, full (Apple Maps style) ----------
// The card is one full-height panel moved down with transform (smoother than
// animating height). Drag the grabber, the photo, or (when not full) the card
// body. A quick flick moves one step; dragging down past "peek" closes it.
// Tap or press Enter on the grabber to step through the heights.
let openDetent = null;            // e.g. "peek" when a map pin opens the card
export const openLakeAt = (id, detent) => { openDetent = detent; return openLake(id); };
const sheetEl = $("lake-sheet"), bodyEl = $("sheet-body"), handleEl = sheetEl.querySelector(".sheet-handle");
const phone = matchMedia("(max-width: 699px)");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const ORDER = ["peek", "half", "full"];
const NEXT_LABEL = { peek: "Show more of the lake card", half: "Expand the lake card to full screen", full: "Shrink the lake card" };
export let detent = "half";
let currentY = 0;

const panelH = () => sheetEl.offsetHeight;
// How much of the card shows at each height (in px), measured from the card's own content
function visibleFor(name) {
  const vh = window.innerHeight, H = panelH();
  const bottomOf = sel => { const el = bodyEl.querySelector(sel); return el ? el.offsetTop + el.offsetHeight : null; };
  if (name === "full") return H;
  if (name === "peek") {
    const b = bottomOf(".sheet-actions");
    return Math.min(H, Math.max(vh * 0.3, Math.min(vh * 0.46, b ? b + 14 : vh * 0.38)));
  }
  // Half: tall enough to show the whole Conditions grid when it fits, about 72% otherwise
  const b = bottomOf(".conditions .bento") ?? bottomOf(".conditions");
  return Math.min(H, Math.max(vh * 0.6, Math.min(vh * 0.84, b ? b + 12 : vh * 0.72)));
}
const yFor = name => Math.max(0, panelH() - visibleFor(name));
// Height of the card that is on screen right now (phones), so the map can keep a pin above it
export const sheetVisibleHeight = () => sheetEl.hidden ? 0 : phone.matches ? visibleFor(detent) : sheetEl.offsetHeight;  // at its resting height

function applyY(y, animate) {
  currentY = y;
  sheetEl.classList.toggle("dragging", !animate);
  sheetEl.style.transform = `translateY(${Math.round(y)}px)`;
}
export function setDetent(name, { instant = false, fromBelow = false } = {}) {
  detent = name;
  sheetEl.dataset.detent = name;
  sheetEl.classList.toggle("full", name === "full");
  handleEl.setAttribute("aria-label", NEXT_LABEL[name]);
  if (!phone.matches) { sheetEl.style.transform = ""; return; }
  if (name !== "full") bodyEl.scrollTop = 0;
  if (fromBelow && !reduceMotion.matches) {
    applyY(panelH(), false);                       // start just off screen...
    void sheetEl.offsetHeight;
    requestAnimationFrame(() => applyY(yFor(name), true)); // ...and spring up
    return;
  }
  applyY(yFor(name), !instant && !reduceMotion.matches);
  document.dispatchEvent(new CustomEvent("sheet-detent", { detail: name }));
}
function cycleDetent() {
  if (!phone.matches) return;
  setDetent(ORDER[(ORDER.indexOf(detent) + 1) % ORDER.length]);
}
function closeAnimated() {
  if (reduceMotion.matches) return closeSheet();
  applyY(panelH(), true);
  setTimeout(closeSheet, 220);
}
// Re-measure "half" once live weather has filled in, and on rotation
document.addEventListener("conditions-rendered", () => { if (!sheetEl.hidden && phone.matches && detent !== "full") setDetent(detent); });
window.addEventListener("resize", () => { if (!sheetEl.hidden) setDetent(detent, { instant: true }); });
phone.addEventListener("change", () => { if (!sheetEl.hidden) setDetent(detent, { instant: true }); });
// Scrolling with a mouse wheel or trackpad while not full opens it fully
bodyEl.addEventListener("wheel", e => { if (phone.matches && detent !== "full" && e.deltaY > 0) { e.preventDefault(); setDetent("full"); } }, { passive: false });
// Tabbing to something hidden below the fold opens it fully
bodyEl.addEventListener("focusin", e => {
  if (!phone.matches || detent === "full") return;
  const r = e.target.getBoundingClientRect();
  if (r.bottom > window.innerHeight - 70) setDetent("full", { instant: true });
});

// Dragging
let drag = null;   // { y0, t0, lastY, lastT, v, moved, id }
function startDrag(y, id) { drag = { y0: y, start: currentY, lastY: y, lastT: performance.now(), v: 0, moved: false, id }; }
function moveDrag(y) {
  const now = performance.now(), dt = Math.max(1, now - drag.lastT);
  drag.v = 0.8 * ((y - drag.lastY) / dt) + 0.2 * drag.v;   // px per ms, smoothed
  drag.lastY = y; drag.lastT = now;
  const dy = y - drag.y0;
  if (!drag.moved && Math.abs(dy) < 6) return false;
  if (!drag.moved) { drag.moved = true; sheetEl.classList.add("dragging"); }
  applyY(Math.min(panelH(), Math.max(0, drag.start + dy)), false);   // follows the finger 1:1
  return true;
}
function endDrag() {
  if (!drag) return;
  const { moved, v } = drag; drag = null;
  if (!moved) return;
  const ys = ORDER.map(n => [n, yFor(n)]).sort((a, b) => a[1] - b[1]);   // full (0) first
  const peekY = yFor("peek");
  let target;
  if (v > 0.5) target = (ys.find(([, y]) => y > currentY + 1) || ["close"])[0];
  else if (v < -0.5) target = ([...ys].reverse().find(([, y]) => y < currentY - 1) || ["full"])[0];
  else if (currentY > peekY + (panelH() - peekY) * 0.35) target = "close";
  else target = ys.reduce((best, cur) => Math.abs(cur[1] - currentY) < Math.abs(best[1] - currentY) ? cur : best)[0];
  if (target === "close") return closeAnimated();
  setDetent(target);
}
// A drag must not also count as a tap on a link or button underneath
sheetEl.addEventListener("click", e => { if (sheetEl.dataset.justDragged) { e.preventDefault(); e.stopPropagation(); } }, true);
const markDragged = () => { sheetEl.dataset.justDragged = "1"; setTimeout(() => delete sheetEl.dataset.justDragged, 60); };

// Pointer: grabber, photo header, and the body while not full
sheetEl.addEventListener("pointerdown", e => {
  if (!phone.matches || e.button > 0) return;
  const onHeader = e.target.closest(".sheet-handle, .sheet-photo");
  const onBody = e.target.closest(".sheet-body") && detent !== "full" && !e.target.closest(".hours, input, select, textarea");
  if (!onHeader && !onBody) return;
  if (e.target.closest(".sheet-close, .sheet-save")) return;
  startDrag(e.clientY, e.pointerId);
});
sheetEl.addEventListener("pointermove", e => {
  if (!drag || drag.id !== e.pointerId) return;
  if (moveDrag(e.clientY) && !sheetEl.hasPointerCapture(e.pointerId)) { try { sheetEl.setPointerCapture(e.pointerId); } catch {} }
});
const pointerEnd = e => { if (drag && drag.id === e.pointerId) { if (drag.moved) markDragged(); endDrag(); } };
sheetEl.addEventListener("pointerup", pointerEnd);
sheetEl.addEventListener("pointercancel", e => { if (drag && drag.id === e.pointerId) { drag.moved ? endDrag() : (drag = null); } });

// Touch, full height only: pulling down when the body is already at its top
// moves the card down instead of bouncing the scroll.
let pull = null;
bodyEl.addEventListener("touchstart", e => {
  if (!phone.matches || detent !== "full" || e.touches.length !== 1) return;
  pull = { y: e.touches[0].clientY, active: false };
}, { passive: true });
bodyEl.addEventListener("touchmove", e => {
  if (!pull) return;
  const y = e.touches[0].clientY;
  if (!pull.active) {
    if (bodyEl.scrollTop > 0 || y - pull.y < 6) { if (y < pull.y) pull = null; return; }
    pull.active = true; startDrag(pull.y, "touch");
  }
  e.preventDefault();
  moveDrag(y);
}, { passive: false });
bodyEl.addEventListener("touchend", () => { if (pull && pull.active) { markDragged(); endDrag(); } pull = null; });
bodyEl.addEventListener("touchcancel", () => { if (pull && pull.active) endDrag(); pull = null; });
