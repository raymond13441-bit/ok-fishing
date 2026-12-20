import { icon } from "./icons.js";
import { setThemePref, state } from "./state.js";
import { $ } from "./data-utils.js";
import { photoHtml } from "./ui/blocks.js";
import { ensureWaters } from "./map.js";
import "./radar.js";
import "./community.js";
import { renderBets, renderFreshness, renderHero, renderRail, renderSaved } from "./ui/today.js";
import { openLake } from "./ui/sheet.js";
import { renderSpeciesIndex, renderSpeciesPage } from "./ui/species.js";
import { renderLog, renderTrip, showTripTab } from "./ui/trip.js";

// ---------- Tabs and routing ----------

export const VIEWS = ["today", "map", "species", "trip", "community", "ponds"];
export const communityOn = () => !!(window.OKF_CONFIG && window.OKF_CONFIG.SUPABASE_URL);
export function showView(name) {
  state.lastView = name;
  document.querySelectorAll(".view").forEach(v => { v.hidden = v.dataset.view !== name; });
  document.querySelectorAll(".tabbar a").forEach(a => a.toggleAttribute("aria-current", a.dataset.tab === name));
  document.body.dataset.view = name;
  document.dispatchEvent(new CustomEvent("view-shown", { detail: name }));
}
export function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith("lake/")) {
    const id = h.slice(5);
    if (!document.querySelector(".view:not([hidden])")) showView("today");
    if (!openLake(id)) {
      // Imported waters load a moment later; try again once they're in.
      document.addEventListener("waters-loaded", () => openLake(id), { once: true });
      if (typeof ensureWaters === "function") ensureWaters();
    }
    return;
  }
  if (!$("lake-sheet").hidden) { $("lake-sheet").hidden = true; $("sheet-backdrop").hidden = true; }
  if (h.startsWith("species/")) {
    showView("species");
    const ok = renderSpeciesPage(h.slice(8));
    $("species-index").hidden = ok; $("species-page").hidden = !ok;
    window.scrollTo(0, 0);
    return;
  }
  if (h === "trip" || h === "trip/rentals") {
    showView("trip"); showTripTab(h === "trip/rentals" ? "rentals" : "tools"); window.scrollTo(0, 0);
    return;
  }
  if (h === "map/radar") {
    showView("map");
    document.dispatchEvent(new CustomEvent("radar-request"));
    return;
  }
  if (h === "species") { $("species-index").hidden = false; $("species-page").hidden = true; }
  // Old links like #kaw-lake open the lake card
  if (!VIEWS.includes(h) && h && WATERS.some(w => w.id === h)) { showView(state.lastView); openLake(h); return; }
  showView(VIEWS.includes(h) && (h !== "community" || communityOn()) ? h : "today");
  if (h !== "map") window.scrollTo(0, 0);
}

// ---------- Theme: match the phone (default), daylight, or pre-dawn dark ----------
// The choice is stored on this phone only ("okf-theme"). No choice = follow the phone.
export const darkQuery = matchMedia("(prefers-color-scheme: dark)");
export const THEME_NAMES = { auto: "match phone", light: "daylight", dark: "pre-dawn (dark)" };
export function applyTheme() {
  const root = document.documentElement;
  const pref = root.dataset.themePref || "auto";
  const dark = pref === "dark" || (pref === "auto" && darkQuery.matches);
  root.dataset.theme = dark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? "#0b1113" : "#f4f6f5";
  $("theme-toggle").querySelector(".theme-ico").innerHTML = icon(pref === "auto" ? "auto" : dark ? "moon" : "sun");
  $("theme-toggle").setAttribute("aria-label", `Theme: ${THEME_NAMES[pref]}. Change light or dark mode`);
  document.querySelectorAll("[data-theme-choice]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.themeChoice === pref)));
}
export function setThemeMenu(open) {
  $("theme-menu").hidden = !open;
  $("theme-toggle").setAttribute("aria-expanded", String(open));
}
$("theme-toggle").addEventListener("click", e => { e.stopPropagation(); setThemeMenu($("theme-menu").hidden); });
$("theme-menu").addEventListener("click", e => {
  const b = e.target.closest("[data-theme-choice]"); if (!b) return;
  const pref = b.dataset.themeChoice;
  setThemePref(pref);
  document.documentElement.dataset.themePref = pref;
  applyTheme(); setThemeMenu(false); $("theme-toggle").focus();
});
document.addEventListener("click", e => { if (!e.target.closest(".theme-wrap")) setThemeMenu(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("theme-menu").hidden) { setThemeMenu(false); $("theme-toggle").focus(); } });
// When the phone switches light/dark (e.g. at sunset), follow it unless you picked one
darkQuery.addEventListener("change", applyTheme);
applyTheme();

// ---------- About & trust sheet ----------
$("trust-btn").addEventListener("click", () => $("trust").showModal());
document.querySelectorAll("[data-open-trust]").forEach(b => b.addEventListener("click", () => $("trust").showModal()));
$("trust").addEventListener("click", e => { if (e.target === $("trust")) $("trust").close(); });

// ---------- Install prompt ----------
export let installEvent = null;
export const INSTALL_KEY = "okf-install-dismissed";
export const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
export function showInstall(html) {
  if (standalone() || localStorage.getItem(INSTALL_KEY)) return;
  $("install-card").innerHTML = `${html}<button class="icon-btn install-x" type="button" aria-label="Dismiss">${icon("x")}</button>`;
  $("install-card").hidden = false;
}
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault(); installEvent = e;
  showInstall(`<p><strong>Install the app.</strong> Opens full screen and works with weak signal at the lake.</p><button class="btn btn-small btn-primary" type="button" id="install-go">Install</button>`);
});
if (/iphone|ipad/i.test(navigator.userAgent) && !standalone())
  showInstall(`<p><strong>Add to your Home Screen:</strong> tap Share ${icon("share", { size: 16 })}, then "Add to Home Screen". It opens like an app and works with weak signal.</p>`);
$("install-card").addEventListener("click", async e => {
  if (e.target.closest(".install-x")) { localStorage.setItem(INSTALL_KEY, "1"); $("install-card").hidden = true; }
  if (e.target.id === "install-go" && installEvent) { installEvent.prompt(); await installEvent.userChoice; $("install-card").hidden = true; }
});

// ---------- Offline banner ----------
export const updateOnline = () => { $("offline-note").hidden = navigator.onLine; };
window.addEventListener("online", updateOnline); window.addEventListener("offline", updateOnline);

// ---------- Start ----------
renderFreshness();
renderHero();
renderBets();
renderRail();
renderSaved();
renderSpeciesIndex();
renderTrip();
renderLog();
if (communityOn()) document.querySelector('.tabbar a[data-tab="community"]').hidden = false;
document.addEventListener("outlines-loaded", () => {
  renderBets();
  if (state.currentWater && state.currentWater.curated && !state.currentWater.photo) {
    const head = document.querySelector("#sheet-body .sheet-photo"); if (head) head.outerHTML = photoHtml(state.currentWater, "sheet-photo");
  }
});
updateOnline();
window.addEventListener("hashchange", route);
// Every module above has loaded by now, so a direct link to #map or #map/radar works
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", route); else route();

