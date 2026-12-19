import { icon } from "./icons.js";
import { state } from "./state.js";
import { $, esc, srcLine } from "./data-utils.js";

// ---------- Live weather: National Weather Service (free, open data) ----------
// Restored: this helper went missing in an earlier update, so live weather never loaded.

export async function fetchJson(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/geo+json" } });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
export const wxInflight = {};
export function getForecast(w) {
  const key = `okf-wx-${w.lat.toFixed(2)},${w.lng.toFixed(2)}`;
  const cached = JSON.parse(sessionStorage.getItem(key) || "null");
  if (cached && Date.now() - cached.t < 30 * 60000) return Promise.resolve(cached.periods);
  if (wxInflight[key]) return wxInflight[key];
  return (wxInflight[key] = (async () => {
    const pt = await fetchJson(`https://api.weather.gov/points/${w.lat.toFixed(4)},${w.lng.toFixed(4)}`);
    const fc = await fetchJson(pt.properties.forecastHourly);
    const periods = fc.properties.periods.slice(0, 8).map(p => ({ start: p.startTime, temp: p.temperature, unit: p.temperatureUnit, wind: p.windSpeed, dir: p.windDirection, sky: p.shortForecast }));
    sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), periods }));
    return periods;
  })().finally(() => { delete wxInflight[key]; }));
}
export async function loadConditions(w) {
  const box = $("conditions");
  if (!box || !w.lat) return;
  const nwsPage = `https://forecast.weather.gov/MapClick.php?lat=${w.lat}&lon=${w.lng}`;
  const nwsLink = `<a href="${nwsPage}" target="_blank" rel="noopener">Full NWS forecast ${icon("external", { size: 14 })}</a>`;
  const tile = (v, label) => `<div class="metric"><b>${v}</b><span>${label}</span></div>`;
  box.innerHTML = `<p class="strip-head"><span class="badge badge-verified">Live</span> Weather and wind</p>
    <div class="metrics is-loading">${tile("…", "Temp")}${tile("…", "Wind")}${tile("…", "Sky")}</div>`;
  try {
    const periods = await getForecast(w);
    if (!state.currentWater || state.currentWater.id !== w.id) return;
    const now = periods[0];
    box.innerHTML = `<p class="strip-head"><span class="badge badge-verified">Live</span> Weather and wind <span class="strip-link">${nwsLink}</span></p>
      <div class="metrics">${tile(`${now.temp}°${esc(now.unit)}`, "Temp")}${tile(`${esc(now.dir)} ${esc(now.wind)}`, "Wind")}${tile(esc(now.sky), "Sky")}</div>
      <div class="wx-hours" aria-label="Next hours">${periods.slice(1).map(p => `<span><b>${new Date(p.start).toLocaleTimeString("en-US", { hour: "numeric" })}</b>${p.temp}° · ${esc(p.dir)} ${esc(p.wind)}</span>`).join("")}</div>
      ${srcLine(`<a class="srclink" href="${nwsPage}" target="_blank" rel="noopener">National Weather Service</a> hourly forecast for this pin`)}`;
  } catch (e) {
    box.innerHTML = `<p class="strip-head">Weather and wind</p><p class="small strip-fail">Live weather didn't load${navigator.onLine ? "" : " (you're offline)"}. ${nwsLink}</p>`;
  }
}
