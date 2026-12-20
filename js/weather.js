// ---------------------------------------------------------------
// js/weather.js : the "Conditions" grid on a lake card.
//
// Two kinds of data, always labeled apart:
//   LIVE  - National Weather Service hourly forecast for the lake's pin
//           (air temp, wind speed and direction, sky). Fetched now, cached 30 min.
//   ODWC  - water temp, level + trend and clarity, copied from the latest ODWC
//           fishing report in data.js. These are NOT live readings: each one
//           shows the report's date and links to it.
// A value that is missing is left out. Nothing is guessed or filled in.
// ---------------------------------------------------------------
import { icon } from "./icons.js";
import { state } from "./state.js";
import { $, agoText, daysAgo, esc, latestReport, niceDate, parseConditions, sourceLink, srcLine } from "./data-utils.js";

export async function fetchJson(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/geo+json" } });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

// ---------- NWS hourly forecast (24 hours kept so the strip is worth swiping) ----------
export const wxInflight = {};
export function getForecast(w) {
  const key = `okf-wx2-${w.lat.toFixed(2)},${w.lng.toFixed(2)}`;
  let cached = null;
  try { cached = JSON.parse(sessionStorage.getItem(key) || "null"); } catch {}
  if (cached && Date.now() - cached.t < 30 * 60000) return Promise.resolve(cached.periods);
  if (wxInflight[key]) return wxInflight[key];
  return (wxInflight[key] = (async () => {
    const pt = await fetchJson(`https://api.weather.gov/points/${w.lat.toFixed(4)},${w.lng.toFixed(4)}`);
    const fc = await fetchJson(pt.properties.forecastHourly);
    const now = Date.now();
    const periods = fc.properties.periods
      .filter(p => new Date(p.endTime || p.startTime).getTime() > now)  // drop hours already past
      .slice(0, 24)
      .map(p => ({
        start: p.startTime, temp: p.temperature, unit: p.temperatureUnit,
        wind: p.windSpeed, dir: p.windDirection, sky: p.shortForecast, day: p.isDaytime,
        // Gusts only when NWS gives them in mph text (often it doesn't); never estimated
        gust: typeof p.windGust === "string" && /mph/i.test(p.windGust) ? p.windGust : null
      }));
    try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), periods })); } catch {}
    return periods;
  })().finally(() => { delete wxInflight[key]; }));
}

// ---------- Wind direction: NWS gives where the wind comes FROM ----------
const DIRS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
const WORDS = { N: "north", NNE: "north-northeast", NE: "northeast", ENE: "east-northeast", E: "east", ESE: "east-southeast", SE: "southeast",
  SSE: "south-southeast", S: "south", SSW: "south-southwest", SW: "southwest", WSW: "west-southwest", W: "west", WNW: "west-northwest", NW: "northwest", NNW: "north-northwest" };
export const dirDegrees = d => { const i = DIRS.indexOf(String(d || "").toUpperCase()); return i < 0 ? null : i * 22.5; };
export const dirWords = d => WORDS[String(d || "").toUpperCase()] || "";
// "10 mph" or "5 to 10 mph" -> the larger number, for the big value
const mph = s => { const n = String(s || "").match(/\d+/g); return n ? Math.max(...n.map(Number)) : null; };

// 56px dial. The arrow points where the wind is blowing TO (from-direction + 180).
export function compassSvg(dir) {
  const deg = dirDegrees(dir);
  const arrow = deg === null ? "" :
    `<g transform="rotate(${deg + 180} 28 28)"><path d="M28 12 L34 30 L28 26 L22 30 Z" fill="currentColor"/><path d="M28 26 V44" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></g>`;
  return `<svg class="compass" viewBox="0 0 56 56" width="56" height="56" aria-hidden="true" focusable="false">
    <circle cx="28" cy="28" r="25" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="2"/>
    <path d="M28 3.5v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <text x="28" y="17" text-anchor="middle" font-size="8" font-weight="700" fill="currentColor" fill-opacity=".7">N</text>
    ${arrow}</svg>`;
}
// Tiny rotated arrow for the hourly strip
const miniArrow = dir => {
  const deg = dirDegrees(dir);
  return deg === null ? "" : `<span class="wind-arrow" style="transform:rotate(${deg + 180}deg)">${icon("arrowUp", { size: 12 })}</span>`;
};

// ---------- Weather icon picked from the NWS words (a picture of their text, not new data) ----------
export function skyIcon(text, day = true) {
  const t = String(text || "");
  let name = null;
  if (/thunder|t-storm/i.test(t)) name = "storm";
  else if (/snow|sleet|flurr|ice|freezing/i.test(t)) name = "snow";
  else if (/rain|shower|drizzle/i.test(t)) name = "rain";
  else if (/fog|haze|smoke|mist/i.test(t)) name = "fog";
  else if (/partly|mostly sunny|mostly clear/i.test(t)) name = day ? "partlyCloudy" : "partlyCloudyNight";
  else if (/cloudy|overcast/i.test(t)) name = "cloud";
  else if (/sunny|clear|fair/i.test(t)) name = day ? "sun" : "moon";
  return name ? icon(name, { size: 22, cls: "sky-ico" }) : "";
}

const hourLabel = iso => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric" });

// ---------- Tiles ----------
const tile = (cls, tag, label, ico, value, sub, aria) =>
  `<div class="ctile ${cls}"${aria ? ` role="group" aria-label="${esc(aria)}"` : ""}>
    <p class="tile-label"><span class="tile-tag tag-${tag.toLowerCase()}">${tag}</span>${ico}${label}</p>
    <div class="tile-value">${value}</div>
    ${sub ? `<p class="tile-sub">${sub}</p>` : ""}
  </div>`;

// ODWC report tiles: shown right away (no network needed) and kept if live weather fails
export function odwcTiles(w) {
  const r = w.curated ? latestReport(w) : null;
  if (!r) return { html: "", src: "" };
  const c = parseConditions(r.conditions);
  const tiles = [
    c.temp && tile("t-odwc", "ODWC", "Water", icon("thermometer", { size: 14 }), esc(c.temp), "water temp"),
    c.level && tile("t-odwc", "ODWC", "Level", icon("droplet", { size: 14 }),
      `${esc(c.level)}${c.trend ? ` <span class="trend">${c.trend}</span>` : ""}`, c.trendWord || (c.level === "Normal" ? "normal pool" : "vs normal")),
    c.clarity && tile("t-odwc", "ODWC", "Clarity", icon("droplet", { size: 14 }), esc(c.clarity), "water clarity")
  ].filter(Boolean);
  if (!tiles.length) return { html: "", src: "" };
  return {
    html: tiles.map(t => t.replace('class="ctile', `class="ctile span-${6 / tiles.length}`)).join(""),
    src: srcLine(`${sourceLink(r.source)} · report of ${niceDate(r.date)} (${agoText(daysAgo(r.date))}), not a live reading`)
  };
}

function skeletonTiles(n) {
  return Array.from({ length: n }, () => `<div class="ctile span-3 skeleton" aria-hidden="true"><p class="tile-label">&nbsp;</p><div class="tile-value">&nbsp;</div><p class="tile-sub">&nbsp;</p></div>`).join("");
}

export async function loadConditions(w) {
  const box = $("conditions");
  if (!box || !w.lat) return;
  const nwsPage = `https://forecast.weather.gov/MapClick.php?lat=${w.lat}&lon=${w.lng}`;
  const nwsLink = `<a class="strip-link" href="${nwsPage}" target="_blank" rel="noopener">Full NWS forecast ${icon("external", { size: 14 })}</a>`;
  const odwc = odwcTiles(w);
  const head = `<div class="cond-head"><h3>Conditions</h3>${nwsLink}</div>`;
  box.setAttribute("aria-busy", "true");
  box.innerHTML = `${head}<div class="bento">${skeletonTiles(2)}${odwc.html}</div>
    <div class="hours skeleton-row" aria-hidden="true">${'<span class="hour skeleton"></span>'.repeat(6)}</div>${odwc.src}`;
  try {
    const periods = await getForecast(w);
    if (!state.currentWater || state.currentWater.id !== w.id) return;
    const now = periods[0];
    if (!now) throw new Error("no periods");
    const speed = mph(now.wind);
    const words = dirWords(now.dir);
    const calm = speed === 0;
    const windAria = calm ? "Wind calm" : `Wind ${words ? "from the " + words + " " : ""}at ${now.wind}`;
    const gust = now.gust ? `, gusts ${esc(String(now.gust).replace(/\s*mph/i, ""))} mph` : "";
    const windTile = tile("span-3 t-wind", "Live", "Wind", icon("wind", { size: 14 }),
      `<span class="wind-row">${!calm && dirDegrees(now.dir) !== null ? compassSvg(now.dir) : ""}<span><span class="wind-num"><b>${speed ?? "—"}</b><small>mph</small></span>${!calm && dirDegrees(now.dir) !== null ? `<span class="wind-dir">${esc(now.dir)}</span>` : ""}</span></span>`,
      calm ? "calm" : (words ? `from the ${words}${gust}` : `${esc(now.wind)}${gust}`), windAria);
    const airTile = tile("span-3 t-air", "Live", "Air", icon("thermometer", { size: 14 }),
      `<span class="air-row"><b>${now.temp}°</b>${skyIcon(now.sky, now.day !== false)}</span>`, esc(now.sky));
    const hours = periods.slice(1, 24).map(p => `<li class="hour">
        <time datetime="${p.start}">${hourLabel(p.start)}</time>
        <span class="hour-ico">${skyIcon(p.sky, p.day !== false)}</span>
        <b>${p.temp}°</b>
        <small>${miniArrow(p.dir)}${esc(p.dir)} ${mph(p.wind) ?? ""}</small>
      </li>`).join("");
    box.innerHTML = `${head}
      <div class="bento">${windTile}${airTile}${odwc.html}</div>
      <ol class="hours" tabindex="0" aria-label="Next hours, National Weather Service. Scroll sideways for more">${hours}</ol>
      ${srcLine(`<span class="badge badge-verified">Verified</span> Live: <a class="srclink" href="${nwsPage}" target="_blank" rel="noopener">National Weather Service</a> hourly forecast for this pin`)}
      ${odwc.src}`;
  } catch (e) {
    if (!state.currentWater || state.currentWater.id !== w.id) return;
    box.innerHTML = `${head}
      <p class="wx-fail">${icon(navigator.onLine ? "cloud" : "offline", { size: 18 })} Live weather didn't load${navigator.onLine ? "" : " (you're offline)"}. ${nwsLink}</p>
      ${odwc.html ? `<div class="bento">${odwc.html}</div>${odwc.src}` : ""}`;
  } finally {
    box.removeAttribute("aria-busy");
    document.dispatchEvent(new CustomEvent("conditions-rendered"));
  }
}
