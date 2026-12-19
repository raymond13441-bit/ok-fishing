// ---------------------------------------------------------------
// js/ui/toast.js : a small message at the bottom of the screen that
// confirms what just happened ("Saved Lake Eufaula", "Catch deleted"),
// with an optional Undo button. One toast at a time.
//
//   toast("Saved Lake Eufaula", { icon: "star", actionLabel: "Undo", onAction: () => ... });
//
// Screen readers hear it too (role="status", aria-live="polite").
// ---------------------------------------------------------------
import { icon } from "../icons.js";

let el = null;
let timer = null;

function host() {
  if (el) return el;
  el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  el.setAttribute("aria-atomic", "true");
  document.body.appendChild(el);
  // Pause the timer while a finger or pointer is on it, so Undo stays reachable
  el.addEventListener("pointerenter", () => clearTimeout(timer));
  el.addEventListener("pointerleave", () => { if (el.classList.contains("show")) timer = setTimeout(hide, 1600); });
  return el;
}

function hide() {
  clearTimeout(timer);
  if (el) el.classList.remove("show");
}

export function toast(message, { icon: iconName, actionLabel, onAction, duration = 2600 } = {}) {
  const t = host();
  clearTimeout(timer);
  t.textContent = "";
  if (iconName) t.insertAdjacentHTML("beforeend", icon(iconName, { size: 18, fill: iconName === "star" }));
  const msg = document.createElement("span");
  msg.className = "toast-msg";
  msg.textContent = message;
  t.appendChild(msg);
  if (actionLabel && onAction) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "toast-action";
    b.textContent = actionLabel;
    b.addEventListener("click", () => { hide(); onAction(); });
    t.appendChild(b);
  }
  // Restart the entrance even if a toast is already showing
  t.classList.remove("show");
  void t.offsetWidth;
  t.classList.add("show");
  timer = setTimeout(hide, actionLabel ? Math.max(duration, 4000) : duration);
}

export const hideToast = hide;
