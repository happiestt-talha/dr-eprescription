// The last patients opened from quick search. Kept in this browser tab only
// (sessionStorage), per user, and cleared on sign-out: clinic computers are shared.

const PREFIX = "medscript-recent:";
const MAX = 5;

const isPatient = (p) => Boolean(p) && typeof p.id === "string" && typeof p.name === "string";

export function recentPatients(userId) {
  try {
    const list = JSON.parse(sessionStorage.getItem(PREFIX + userId) ?? "[]");
    return Array.isArray(list) ? list.filter(isPatient).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function rememberPatient(userId, { id, name, code }) {
  try {
    const list = [{ id, name, code }, ...recentPatients(userId).filter((p) => p.id !== id)].slice(0, MAX);
    sessionStorage.setItem(PREFIX + userId, JSON.stringify(list));
  } catch {
    // Storage blocked: there's just no recent list.
  }
}

export function forgetRecentPatients() {
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(PREFIX)) sessionStorage.removeItem(key);
  } catch {
    // Nothing was stored.
  }
}
