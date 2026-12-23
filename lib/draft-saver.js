// Browser-side autosave for one prescription form. Plain JS (no React), so
// its state survives renders; components/prescriptions/draft-autosave.js
// connects it to the form and shows the status.
//
// - Saves DELAY after the last change (at most MAX_WAIT after the first), one
//   request at a time, and only when the content differs from what's stored.
// - The browser picks the draft's id, so a retry after a lost reply updates
//   the same draft instead of creating a second one.
// - Every save names the version it started from. If the server says the draft
//   changed, was finalised or was discarded elsewhere, autosave stops for good.

const DELAY = 3000;
const MAX_WAIT = 15000;
const TIMEOUT = 30000;
const RETRY = [5000, 10000, 20000, 30000];
// How many unanswered saves to name: the oldest and the latest ones.
const MAX_SENT = 10;
// Browsers refuse keepalive requests over 64 KB in total.
const KEEPALIVE_LIMIT = 60000;

// The version last autosaved for each draft in this tab. After Back, the
// router may show an older copy of the edit page; this tells (see isStale).
const savedVersions = new Map();

/** The version this tab last autosaved for a draft, if any. */
export const autosavedVersion = (id) => savedVersions.get(id);

export const editPath = (id) => `/doctor/prescriptions/${id}/edit`;

/** crypto.randomUUID needs HTTPS or localhost; this also works over a LAN address. */
function newId() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const IDLE = { kind: "idle" };

export function createDraftSaver({ id: initialId = null, patientId, doctorId, version = null, onCreated }) {
  let id = initialId;
  let exists = Boolean(initialId);
  let base = version;
  let read = null; // () => { key, data, invalid, unfinished }, set by connect()
  let savedKey = null; // content known to be stored
  let sent = []; // content sent without a reply yet: [{ key, data }], no repeats
  let connected = false; // is the form on screen?
  let manual = null; // a manual save in progress: { now, done, end }
  let flight = null;
  let seq = 0;
  let timer = null;
  let firstChange = 0;
  let failures = 0;
  let mode = "on"; // on | paused | stopped (conflict) | finished
  let savedAt = "";
  let status = IDLE;
  const listeners = new Set();

  function report(next) {
    if (JSON.stringify(next) === JSON.stringify(status)) return;
    status = next;
    listeners.forEach((fn) => fn());
  }

  /** The status when nothing is running and nothing went wrong. */
  function settled(now) {
    if (now.unfinished) return { kind: savedAt ? "saved" : "unfinished", savedAt, unfinished: now.unfinished };
    return savedAt ? { kind: "saved", savedAt, unfinished: 0 } : IDLE;
  }

  const upToDate = (now) => now.key === savedKey && !sent.length;

  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(save, delay);
  }

  /** Something may have changed. Cheap enough for every keystroke. */
  function poke() {
    if (mode !== "on" || !read) return;
    if (!firstChange) firstChange = Date.now();
    schedule(Math.max(0, Math.min(DELAY, firstChange + MAX_WAIT - Date.now())));
  }

  /**
   * Saves now if there is anything to save. True when everything that can be
   * stored is stored. `closing` doesn't wait for a running save, because the
   * page may be gone before it ends.
   */
  async function save({ closing = false } = {}) {
    if (mode === "paused" && !closing) {
      // Save draft or Finalise is running: its outcome decides.
      await manual.done;
      return mode === "finished" || save();
    }
    if (mode !== "on" || !read) return false;
    clearTimeout(timer);
    firstChange = 0;
    if (flight && !closing) {
      await flight;
      return save();
    }
    const now = read();
    if (upToDate(now)) {
      report(settled(now));
      return true;
    }
    if (now.invalid) {
      report({ kind: "invalid", count: now.invalid });
      return false;
    }
    const mine = ++seq;
    const request = send(now, mine, closing);
    flight = request;
    try {
      return await request;
    } finally {
      if (flight === request) flight = null;
    }
  }

  /** Notes content the server may have stored. True if it wasn't noted yet. */
  function remember({ key, data }) {
    if (sent.some((s) => s.key === key)) return false;
    sent.push({ key, data });
    if (sent.length > MAX_SENT) sent.splice(1, 1);
    return true;
  }

  async function send(now, mine, closing) {
    id ??= newId();
    const body = JSON.stringify({ patientId, doctorId, base, sent: sent.map((s) => s.data), data: now.data });
    const first = remember(now);
    if (mode === "on") report({ kind: "saving" });

    let res;
    let json = {};
    try {
      res = await fetch(`/api/prescriptions/${id}/draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: closing && new Blob([body]).size < KEEPALIVE_LIMIT,
        signal: AbortSignal.timeout(TIMEOUT),
      });
      json = await res.json();
    } catch {
      res = null;
    }
    // A newer save (made while the tab was closing) has taken over.
    if (mine !== seq || mode === "finished") return false;

    if (res?.ok) {
      base = json.version;
      savedVersions.set(id, base);
      savedKey = now.key;
      sent = [];
      failures = 0;
      savedAt = json.savedAt;
      if (!exists) {
        exists = true;
        // Not after leaving: another page is showing by then.
        if (connected) onCreated?.(id);
      }
      report(settled(read()));
      return true;
    }

    // Refused: not stored, unless an earlier try with the same content was.
    if (first && res && res.status < 500) sent = sent.filter((s) => s.key !== now.key);

    if (res?.status === 409) {
      if (mode === "on") mode = "stopped";
      report({ kind: "conflict", reason: json.conflict, id });
    } else if (res?.status === 403) {
      report({ kind: "signedOut" });
    } else if (res && res.status < 500) {
      report({ kind: "rejected", message: json.error || "" });
    } else {
      report({ kind: navigator.onLine === false ? "offline" : "failed" });
      if (mode === "on") schedule(RETRY[Math.min(failures++, RETRY.length - 1)]);
    }
    return false;
  }

  const dirty = () => {
    if (mode === "finished" || !read) return false;
    if (mode === "paused") return true;
    const now = read();
    return !upToDate(now) || now.unfinished > 0;
  };

  const retry = () => {
    if (["offline", "failed", "signedOut"].includes(status.kind)) save();
  };

  return {
    /**
     * Starts watching. `readForm` returns the current content; the first call
     * is the baseline, so opening a form never saves anything.
     */
    connect(readForm) {
      read = readForm;
      connected = true;
      savedKey ??= readForm().key;

      const hidden = () => {
        if (document.visibilityState === "hidden") save({ closing: true });
        else retry();
      };
      const leaving = () => save({ closing: true });
      document.addEventListener("visibilitychange", hidden);
      window.addEventListener("pagehide", leaving);
      window.addEventListener("online", retry);
      window.addEventListener("focus", retry);
      return () => {
        connected = false;
        document.removeEventListener("visibilitychange", hidden);
        window.removeEventListener("pagehide", leaving);
        window.removeEventListener("online", retry);
        window.removeEventListener("focus", retry);
        // Gone without asking (browser Back): keep what can be kept.
        save({ closing: true });
        clearTimeout(timer);
      };
    },
    poke,
    save,
    dirty,
    /** Unsaved work that closing the tab would lose, because it can't be saved right now. */
    stuck: () => dirty() && (["invalid", "offline", "failed", "signedOut", "rejected", "conflict"].includes(status.kind) || read().invalid > 0 || read().unfinished > 0),
    /** Before a manual save: lets a running autosave end (not forever), then holds further ones. */
    async pause() {
      clearTimeout(timer);
      if (mode === "on") {
        mode = "paused";
        manual = { now: read?.() };
        manual.done = new Promise((end) => (manual.end = end));
      }
      if (flight) await Promise.race([flight, new Promise((done) => setTimeout(done, 8000))]);
    },
    /** The manual save failed: carry on. `lost`: no answer came, so it may have been stored. */
    resume({ lost = false } = {}) {
      if (mode !== "paused") return;
      mode = "on";
      if (lost && manual.now) remember(manual.now);
      manual.end();
      const now = read?.();
      if (now) report(settled(now));
      poke();
    },
    /** Saved, finalised or discarded: nothing left to protect. */
    finish() {
      clearTimeout(timer);
      mode = "finished";
      manual?.end();
      if (id) savedVersions.delete(id);
      report(IDLE);
    },
    /** For a manual save: the content this form knows about, so it can't overwrite anything newer. */
    known: () => ({ base, sent: sent.map((s) => s.data) }),
    id: () => (id ??= newId()),
    exists: () => exists,
    /** Is the page showing older content than this tab saved (after Back)? */
    isStale() {
      if (!initialId) return !exists && !window.location.pathname.endsWith("/new");
      return savedVersions.has(initialId) && savedVersions.get(initialId) !== version && base === version;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    status: () => status,
  };
}
