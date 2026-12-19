// ---------------------------------------------------------------
// js/state.js : shared app state, plus everything kept in this phone's
// localStorage (saved lakes, catch log, trip plan, theme choice).
// Nothing here is ever sent anywhere.
// ---------------------------------------------------------------

// Values several screens read and change. Kept in one object so every module sees the same copy.
export const state = {
  userLoc: null,       // { lat, lng } after "Near me"; stays on the device
  currentWater: null,  // the water whose lake card is open
  lastView: "today"    // the tab to return to when a lake card closes
};

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };

// ---------- Saved lakes ----------
const SAVED_KEY = "okf-saved";
export const getSaved = () => read(SAVED_KEY, []);
export const isSaved = id => getSaved().some(s => s.id === id);
export function toggleSaved(w) {
  const list = getSaved();
  write(SAVED_KEY, isSaved(w.id) ? list.filter(s => s.id !== w.id) : [...list, { id: w.id, name: w.name }]);
  document.dispatchEvent(new CustomEvent("saved-changed"));
}

// ---------- Catch log ----------
const LOG_KEY = "okf-log";
export const getLog = () => read(LOG_KEY, []);
export const setLog = log => write(LOG_KEY, log);

// ---------- Trip plan (float plan) ----------
const PLAN_KEY = "okf-trip";
export const getPlan = () => read(PLAN_KEY, null);
export const setPlan = plan => plan ? write(PLAN_KEY, plan) : localStorage.removeItem(PLAN_KEY);

// ---------- Theme choice: "light", "dark", or none (= match the phone) ----------
export const getThemePref = () => { try { const t = localStorage.getItem("okf-theme"); return t === "light" || t === "dark" ? t : "auto"; } catch { return "auto"; } };
export const setThemePref = pref => { try { pref === "auto" ? localStorage.removeItem("okf-theme") : localStorage.setItem("okf-theme", pref); } catch {} };
