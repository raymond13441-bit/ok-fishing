import { getLog, getPlan, setLog, setPlan } from "../state.js";
import { $, callBtn, esc, lakeLinks, sourceLink, srcLine } from "../data-utils.js";

// ---------- Trip: lake picker, rentals, guides ----------
// Lake names for the picker: every water a rental or guide lists (tidied names)

export function tripLakes() {
  const names = new Map();
  BOAT_RENTALS.forEach(r => names.set(r.lake.replace(/ \(.*\)$/, ""), r.waterIds[0] || null));
  GUIDES.forEach(g => g.waters.forEach(x => { if (!names.has(x.name) || x.id) names.set(x.name, x.id || names.get(x.name) || null); }));
  return [...names.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}
export function rentalsGuidesHtml(lake, kind = "all") {
  const pick = lake ? lake.toLowerCase() : "";
  const rentals = BOAT_RENTALS.filter(r => !pick || r.lake.toLowerCase().startsWith(pick));
  const guides = GUIDES.filter(g => !pick || g.waters.some(x => x.name.toLowerCase() === pick));
  const onMap = id => id ? `<a class="btn btn-small btn-ghost-dark" href="#map" data-focus-map="${id}">On map</a>` : "";
  const rentalCards = rentals.map(r => `
    <article class="info-card">
      <h3>${r.business}</h3>
      <p class="meta">${r.lake} · ${r.town}</p>
      <p class="chips">${r.rentals.map(x => `<span class="chip">${x}</span>`).join("")}</p>
      <p class="btn-row">${callBtn(r.phone)} ${onMap(r.waterIds[0])}</p>
      ${srcLine(`<a class="srclink" href="${r.url}" target="_blank" rel="noopener">TravelOK listing</a>, checked ${RENTALS_CHECKED}`)}
    </article>`).join("");
  const guideCards = guides.map(g => `
    <article class="info-card">
      <h3>${g.business}</h3>
      <p class="small">Guides: ${lakeLinks(g.waters)}</p>
      <p class="btn-row">${callBtn(g.phone)}</p>
      ${srcLine(`${sourceLink("odwcGuides")}, checked ${GUIDES_CHECKED}`)}
    </article>`).join("");
  const showR = kind !== "guides", showG = kind !== "rentals";
  return `
    ${showR ? `<h2 class="row-title"><span class="badge badge-verified">Verified</span> Rent a boat <span class="count">${rentals.length}</span></h2>
    ${rentals.length ? `<div class="info-grid">${rentalCards}</div>` : `<p class="muted small">No checked rentals for this lake yet.</p>`}` : ""}
    ${showG ? `<h2 class="row-title"><span class="badge badge-report">ODWC list</span> Licensed guides <span class="count">${guides.length}</span></h2>
    ${guides.length ? `<div class="info-grid">${guideCards}</div>` : `<p class="muted small">None of the guides we copied list this lake.</p>`}
    ${srcLine(`Guides from ${sourceLink("odwcGuides")}, checked ${GUIDES_CHECKED}. Lake names tidied; ODWC's list has more guides.`)}` : ""}`;
}
export let tripKind = "all";
export function renderTrip() {
  const lake = $("trip-lake").value, pick = lake.toLowerCase();
  $("kc-rentals").textContent = `(${BOAT_RENTALS.filter(r => !pick || r.lake.toLowerCase().startsWith(pick)).length})`;
  $("kc-guides").textContent = `(${GUIDES.filter(g => !pick || g.waters.some(x => x.name.toLowerCase() === pick)).length})`;
  $("rentals-guides-list").innerHTML = rentalsGuidesHtml(lake, tripKind);
}
tripLakes().forEach(([name]) => $("trip-lake").add(new Option(name, name)));
$("trip-lake").addEventListener("change", renderTrip);
document.querySelector(".kind-pills").addEventListener("click", e => {
  const b = e.target.closest("[data-kind]"); if (!b) return;
  tripKind = b.dataset.kind;
  document.querySelectorAll(".kind-pills [data-kind]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  renderTrip();
});
// Segmented tabs: Trip tools (default) | Rentals & guides. #trip/rentals opens the second.
export function showTripTab(name) {
  const dir = name === "rentals";
  $("trip-tools").hidden = dir; $("trip-dir").hidden = !dir;
  $("tab-tools").setAttribute("aria-selected", String(!dir)); $("tab-dir").setAttribute("aria-selected", String(dir));
  $("tab-tools").tabIndex = dir ? -1 : 0; $("tab-dir").tabIndex = dir ? 0 : -1;
}
$("tab-tools").addEventListener("click", () => { showTripTab("tools"); history.replaceState(null, "", "#trip"); });
$("tab-dir").addEventListener("click", () => { showTripTab("rentals"); history.replaceState(null, "", "#trip/rentals"); });
document.querySelector(".seg").addEventListener("keydown", e => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const next = $("tab-tools").getAttribute("aria-selected") === "true" ? $("tab-dir") : $("tab-tools");
  next.click(); next.focus();
});
document.addEventListener("click", e => {
  const a = e.target.closest("[data-focus-map]");
  if (a) window.pendingMapFocus = a.dataset.focusMap;
});

// ---------- Share my trip (text message + calendar check-in reminder) ----------
export function planFromForm() {
  const v = Object.fromEntries(new FormData($("float-plan")));
  if (!v.where || !v.back) return null;
  const [h, m] = v.back.split(":").map(Number);
  const back = new Date(); back.setHours(h, m, 0, 0);
  if (back < new Date(Date.now() - 3600e3)) back.setDate(back.getDate() + 1); // after midnight
  return { where: v.where, boat: v.boat, back: back.toISOString() };
}
export const timeText = iso => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
export const sms = msg => { location.href = `sms:?&body=${encodeURIComponent(msg)}`; };
$("float-plan").addEventListener("submit", e => {
  e.preventDefault();
  const plan = planFromForm(); if (!plan) return;
  setPlan(plan);
  $("fp-late").hidden = false;
  sms(`Fishing trip: I'm at ${plan.where}. I plan to be back by ${timeText(plan.back)}.${plan.boat ? " " + plan.boat + "." : ""} If you don't hear from me by then, please check on me.`);
});
$("fp-reminder").addEventListener("click", () => {
  const plan = planFromForm();
  if (!plan) { $("float-plan").reportValidity(); return; }
  const t = d => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//OK Fishing//Trip//EN", "BEGIN:VEVENT",
    `UID:${Date.now()}@okfishing`, `DTSTAMP:${t(Date.now())}`, `DTSTART:${t(plan.back)}`, `DTEND:${t(new Date(plan.back).getTime() + 15 * 60000)}`,
    `SUMMARY:Check in: back from fishing at ${plan.where.replace(/[,;]/g, " ")}`,
    "BEGIN:VALARM", "TRIGGER:-PT0M", "ACTION:DISPLAY", "DESCRIPTION:Text your contact that you're back safe", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "fishing-check-in.ics"; a.click();
});
$("fp-late").addEventListener("click", e => {
  const b = e.target.closest("button[data-late]"); if (!b) return;
  const plan = getPlan(); if (!plan) return;
  const add = Number(b.dataset.late);
  if (!add) { setPlan(null); $("fp-late").hidden = true; return sms(`Back safe from ${plan.where}.`); }
  plan.back = new Date(new Date(plan.back).getTime() + add * 60000).toISOString();
  setPlan(plan);
  sms(`Running late at ${plan.where}. New time to be back: ${timeText(plan.back)}.`);
});
if (getPlan()) $("fp-late").hidden = false;

// ---------- My catch log (stored only on this phone) ----------
export function renderLog() {
  const log = getLog();
  $("log-list").innerHTML = log.length ? `
    <ul class="rows log-rows">${log.map((c, i) => `<li class="row"><strong>${esc(c.species)}</strong>${c.length ? ` · ${esc(c.length)} in` : ""} · ${esc(c.water)}
      <span class="dist">${esc(c.date)}</span><div class="row-detail">${[c.bait && "Bait: " + esc(c.bait), c.notes && esc(c.notes)].filter(Boolean).join(" · ")}
      <button class="c-link" type="button" data-del="${i}">Delete</button></div></li>`).join("")}</ul>
    <p class="btn-row"><button class="btn btn-small btn-ghost-dark" type="button" id="log-export">Export CSV</button>
    <span class="tiny muted">${log.length} catch${log.length === 1 ? "" : "es"}, saved on this phone only.</span></p>`
    : `<p class="small muted">No catches logged yet.</p>`;
}
$("catch-log").addEventListener("submit", e => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target));
  setLog([v, ...getLog()]);
  e.target.reset(); e.target.date.valueAsDate = new Date();
  renderLog();
});
$("log-list").addEventListener("click", e => {
  const del = e.target.closest("[data-del]");
  if (del) { const log = getLog(); log.splice(Number(del.dataset.del), 1); setLog(log); return renderLog(); }
  if (e.target.id === "log-export") {
    const cols = ["date", "water", "species", "bait", "length", "notes"];
    const csv = [cols.join(","), ...getLog().map(c => cols.map(k => `"${String(c[k] || "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "my-catch-log.csv"; a.click();
  }
});
$("catch-log").date.valueAsDate = new Date();
$("water-names").innerHTML = WATERS.map(w => `<option value="${esc(w.name)}">`).join("");
$("species-names").innerHTML = ["Largemouth bass", "Channel catfish", "Blue catfish", "Flathead catfish", "Crappie", "White bass", "Hybrid striped bass", "Striped bass", "Rainbow trout", "Bluegill", "Paddlefish", "Gar"].map(x => `<option value="${x}">`).join("");

