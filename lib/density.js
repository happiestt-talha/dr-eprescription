// Compact lists: a choice kept in this browser only (no account setting).
// The value lives on <html data-density>, set before the first paint by the
// script below (app/layout.js) and read by the rules in app/globals.css.

const KEY = "medscript-density";
const listeners = new Set();

export const DENSITY_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="compact")document.documentElement.dataset.density="compact"}catch{}`;

export const isCompact = () => document.documentElement.dataset.density === "compact";

export function setCompact(compact) {
  if (compact) document.documentElement.dataset.density = "compact";
  else delete document.documentElement.dataset.density;
  try {
    if (compact) localStorage.setItem(KEY, "compact");
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the choice still holds until the page is reloaded.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeDensity(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
