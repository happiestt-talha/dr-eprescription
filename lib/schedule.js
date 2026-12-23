// Pure helpers behind the dashboards (lib/dashboard.js): who is next, and
// counting per clinic day. No database, so they can be tested in plain node.

import { startOfClinicDay } from "@/lib/datetime";

export const OPEN_STATUSES = ["pending", "confirmed"];

/**
 * How many of `dates` fall on each of the last `days` clinic days, oldest
 * first and ending today: [{ start, count }]. Other dates are ignored.
 */
export function countByDay(dates, days, now = new Date()) {
  const starts = Array.from({ length: days + 1 }, (_, i) => startOfClinicDay(now, i - days + 1));
  const out = starts.slice(0, days).map((start) => ({ start, count: 0 }));
  for (const date of dates) {
    for (let i = days - 1; i >= 0; i--) {
      if (date >= starts[i]) {
        if (date < starts[i + 1]) out[i].count += 1;
        break;
      }
    }
  }
  return out;
}

/**
 * Today's appointments (in time order) with what the doctor can do next.
 * `prescriptions` are the doctor's own from today. A patient counts as seen
 * once one is finalised, whatever reception has marked. Adds:
 * - `state`: "closed" (completed or cancelled), "seen", "draft" or "open"
 * - `prescriptionId`: what "seen" and "draft" link to
 * - `next`: the first one still to be seen; `late`: still to be seen, time passed
 */
export function planDay(appointments, prescriptions, now = new Date()) {
  const byPatient = new Map();
  for (const rx of prescriptions) {
    const known = byPatient.get(rx.patientId);
    if (!known || (known.status === "draft" && rx.status === "finalized")) byPatient.set(rx.patientId, rx);
  }
  let nextTaken = false;
  return appointments.map((a) => {
    const rx = byPatient.get(a.patientId);
    const state = !OPEN_STATUSES.includes(a.status) ? "closed" : rx?.status === "finalized" ? "seen" : rx ? "draft" : "open";
    const waiting = state === "open" || state === "draft";
    const next = waiting && !nextTaken;
    if (next) nextTaken = true;
    return { ...a, state, next, late: waiting && a.scheduledAt < now, prescriptionId: state === "seen" || state === "draft" ? rx.id : null };
  });
}
