// ---------------------------------------------------------------
// js/icons.js : one place for every UI icon (replaces emojis and odd
// Unicode symbols, which look different on every phone).
//
// Use in JavaScript:   icon("pin") + " Near me"
// Use in index.html:   <span data-icon="pin"></span>  (filled in on load)
//
// All icons are simple 24x24 line drawings drawn for this site:
// stroke="currentColor", so they take the color of the text around them.
// ---------------------------------------------------------------

(function () {
  const P = {
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
    map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
    radar: '<path d="M7 15a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 8a3.5 3.5 0 0 1 .5 7"/><path d="m9 18-1 2.5M13 18l-1 2.5M17 18l-1 2.5"/>',
    phone: '<path d="M5.2 4h3.3l1.6 4.4-2.1 1.5a11 11 0 0 0 6.1 6.1l1.5-2.1 4.4 1.6v3.3a1.6 1.6 0 0 1-1.7 1.6A16 16 0 0 1 3.6 5.7 1.6 1.6 0 0 1 5.2 4z"/>',
    message: '<path d="M4 5.5h16v10.5H9.5L4 20z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.7v.1"/>',
    layers: '<path d="m12 3.5 9 4.75-9 4.75-9-4.75z"/><path d="m3 12.5 9 4.75 9-4.75"/><path d="m3 16.5 9 4.75 9-4.75"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.9.7c0 1.7-2.5 2.3-2.5 3.8M12 17.2v.1"/>',
    flame: '<path d="M12 21c3.3 0 6-2.6 6-6 0-3.6-2.6-5.6-3.6-8.6-.6 2-1.6 3-2.6 3.5.1-2.6-1.4-4.8-2.8-6.4 0 3.3-3 6.1-3 10 0 4 2.7 7.5 6 7.5z"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    home: '<path d="M3.5 11.5 12 4l8.5 7.5"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
    fish: '<path d="M2.5 12c2.6-4.2 7.8-6.2 12.4-3L19 6v12l-4.1-3c-4.6 3.2-9.8 1.2-12.4-3z"/><path d="M7 11.4v.1"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    boat: '<path d="M3 15h18l-2.5 5h-13z"/><path d="M12 3v9M12 3l6 8.5h-6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14c2.7 0 4.5 2.2 4.5 5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    // Half-filled circle: "follow my phone's light/dark setting"
    auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    chevronLeft: '<path d="m15 5-7 7 7 7"/>',
    chevronRight: '<path d="m9 5 7 7-7 7"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    play: '<path d="M7.5 4.8v14.4L19 12z"/>',
    pause: '<path d="M8.5 5v14M15.5 5v14"/>',
    alert: '<path d="M12 3.8 2.8 19.8h18.4z"/><path d="M12 10v4.5M12 17.1v.1"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    share: '<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7.5h14V12"/>',
    directions: '<path d="m3.5 11 17-7.5-7.5 17-2-7.5z"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5v.1M15 9.5v.1"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    // Location arrow for the map's "find me" button
    locate: '<path d="M20.5 3.5 3.5 10.6l7.1 2.8 2.8 7.1z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    offline: '<path d="M2.5 8.8a14 14 0 0 1 4.7-2.9M10.6 5.1A14 14 0 0 1 21.5 8.8M5.6 12.3a9 9 0 0 1 3.9-2.1M14.6 10.4a9 9 0 0 1 3.8 1.9M8.8 15.6a4.5 4.5 0 0 1 6.4 0M12 19.5v.1M3 3l18 18"/>',
    trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    // Weather (a picture of the NWS forecast words, never new data)
    cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5a4.5 4.5 0 0 1-.5 9z"/>',
    partlyCloudy: '<path d="M8.5 3v1.5M3.2 5.2l1 1M2 10.5h1.5M12.8 5.2l-1 1"/><path d="M5.6 13a3.5 3.5 0 1 1 6-3.4"/><path d="M9.5 20.5a3.7 3.7 0 0 1-.4-7.4 5 5 0 0 1 9.6 1.2 3.1 3.1 0 0 1-.2 6.2z"/>',
    partlyCloudyNight: '<path d="M11.5 8.6A4 4 0 0 1 7 3.5a4.3 4.3 0 1 0 4.5 5.1z"/><path d="M9.5 20.5a3.7 3.7 0 0 1-.4-7.4 5 5 0 0 1 9.6 1.2 3.1 3.1 0 0 1-.2 6.2z"/>',
    rain: '<path d="M7 15.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 6.5a4.5 4.5 0 0 1-.5 9"/><path d="m8.5 18-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/>',
    storm: '<path d="M7 15.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 6.5a4.5 4.5 0 0 1-.5 9"/><path d="m12.5 13-2.5 4h4l-2.5 4"/>',
    snow: '<path d="M7 15.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 6.5a4.5 4.5 0 0 1-.5 9"/><path d="M8.5 18.5v.1M12 20v.1M15.5 18.5v.1M10 21.5v.1M14 21.5v.1"/>',
    fog: '<path d="M7 12.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 3.5a4.5 4.5 0 0 1-.5 9"/><path d="M4 16h16M6 19.5h12"/>',
    wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7"/>',
    thermometer: '<path d="M10 4.5a2 2 0 0 1 4 0v9.6a4 4 0 1 1-4 0z"/><path d="M12 10v7"/>',
    droplet: '<path d="M12 3.5s-6 6.3-6 10.5a6 6 0 0 0 12 0c0-4.2-6-10.5-6-10.5z"/>',
    // Small arrow pointing up (rotate it to show which way the wind blows)
    arrowUp: '<path d="M12 20V4M6 10l6-6 6 6"/>'
  };

  // icon("star", { fill: true, size: 18, cls: "extra-class" })
  function icon(name, opts) {
    const o = opts || {};
    const body = P[name];
    if (!body) return "";
    const size = o.size || 20;
    return `<svg class="ico ico-${name}${o.cls ? " " + o.cls : ""}" viewBox="0 0 24 24" width="${size}" height="${size}" ` +
      `fill="${o.fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" ` +
      `stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  }

  // Fill every <span data-icon="name"> in the page (or inside one element)
  function hydrateIcons(root) {
    (root || document).querySelectorAll("[data-icon]").forEach(el => {
      if (el.querySelector(":scope > svg.ico")) return;
      el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon, { fill: el.hasAttribute("data-icon-fill") }));
    });
  }


  // Fish silhouettes for the species field guide (filled, 64x32, head on the left).
  // Simple shapes drawn for this site. Light marks use white at half strength.
  const M = 'stroke="#fff" stroke-opacity=".5" stroke-width="1.2" fill="none" stroke-linecap="round"';
  const F = {
    catfish: '<path d="M6 17c3-5 10-8 20-8 9 0 16 2 22 5l8-6v18l-8-5c-6 3-13 5-22 5-10 0-17-3-20-9z"/><path d="M27 9.5l6-5 6 6z"/><path d="M8 18c-3 1-5 3-6 6M8.5 16.5c-3-1-5-1-7 .5" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/>',
    crappie: '<path d="M6 16c4-7 12-11 22-11 7 0 13 3 18 7l8-5v18l-8-5c-5 4-11 7-18 7-10 0-18-4-22-11z"/><path d="M22 6l11-5 11 8z"/><circle cx="12" cy="14" r="1.4" fill="#fff" fill-opacity=".7"/>',
    "white-bass": '<path d="M5 16c4-6 12-9 22-9 8 0 14 2 20 6l9-6v19l-9-6c-6 4-12 6-20 6-10 0-18-3-22-10z"/><path d="M21 8l6-5 6 5z"/><path d="M15 13h27M14 17h30M16 21h25" ' + M + '/>',
    striper: '<path d="M3 16c4-4 12-6 24-6 9 0 15 2 21 5l10-6v18l-10-6c-6 3-12 5-21 5-12 0-20-2-24-6z"/><path d="M22 10.5l6-5 6 5z"/><path d="M12 14h33M11 17h35M13 20h31" ' + M + '/>',
    trout: '<path d="M4 16c5-5 13-7 23-7 9 0 15 2 21 5l9-5v16l-9-5c-6 3-12 5-21 5-10 0-18-2-23-7z"/><path d="M25 9.5l5-4 5 4.5z"/><g fill="#fff" fill-opacity=".6"><circle cx="20" cy="13" r="1"/><circle cx="27" cy="15" r="1"/><circle cx="34" cy="13" r="1"/><circle cx="40" cy="16" r="1"/><circle cx="31" cy="19" r="1"/></g>',
    largemouth: '<path d="M4 15c4-6 12-9 23-9 8 0 15 2 20 6l9-6v19l-9-6c-5 4-12 7-20 7-11 0-19-3-23-9z"/><path d="M22 7l6-5 7 6z"/><path d="M4.5 15.5l9 1.5M16 15h30" ' + M + '/>',
    paddlefish: '<path d="M1 14.5c0-1 1-1.5 2-1.5h12c4-3 10-4.5 17-4.5 7 0 13 2 18 5l8-6v18l-8-5c-5 3-11 5-18 5-7 0-13-1.5-17-4.5H3c-1 0-2-.5-2-1.5z"/>',
    sunfish: '<path d="M8 16c3-8 10-12 18-12 7 0 12 3 16 8l9-6v20l-9-6c-4 5-9 8-16 8-8 0-15-4-18-12z"/><circle cx="17" cy="13.5" r="1.8" fill="#fff" fill-opacity=".6"/>',
    gar: '<path d="M1 16l12-1.5c4-2 12-3 22-3 7 0 12 1 16 3l9-4v11l-9-4c-4 2-9 3-16 3-10 0-18-1-22-3z"/>'
  };
  function fishArt(key, cls) {
    const body = F[key] || F.sunfish;
    return `<svg class="fish-art${cls ? " " + cls : ""}" viewBox="0 0 64 32" fill="currentColor" aria-hidden="true" focusable="false">${body}</svg>`;
  }
  window.fishArt = fishArt;

  window.ICONS = P;
  window.icon = icon;
  window.hydrateIcons = hydrateIcons;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => hydrateIcons());
  else hydrateIcons();
})();

// ES module exports (window.icon etc. stay for any classic script)
export const icon = window.icon;
export const fishArt = window.fishArt;
export const hydrateIcons = window.hydrateIcons;
