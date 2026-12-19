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
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5v.1M15 9.5v.1"/>'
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

  window.ICONS = P;
  window.icon = icon;
  window.hydrateIcons = hydrateIcons;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => hydrateIcons());
  else hydrateIcons();
})();
