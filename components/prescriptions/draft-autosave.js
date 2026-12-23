"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlertCircle, Check, CloudOff } from "lucide-react";
import { useFormContext } from "@/components/ui/form";
import { useLeaveGuard } from "@/components/ui/leave-guard";
import { Spinner } from "@/components/ui/spinner";
import { IDLE, createDraftSaver, editPath } from "@/lib/draft-saver";
import { cn } from "@/lib/utils";

const FIELDS = ["heightCm", "weightKg", "bloodPressure", "temperatureF", "pulseRate", "spo2", "symptoms", "diagnosis", "advice"];

/** Has the row anything in it? (`id` is only the browser's row key.) */
export const rowFilled = (row) => Object.entries(row).some(([k, v]) => k !== "id" && v);

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function useDraftSaver(options) {
  const [saver] = useState(() =>
    createDraftSaver({
      ...options,
      // A refresh now resumes the draft. Doesn't reload or re-render the page.
      onCreated: (id) => window.history.replaceState(null, "", editPath(id)),
    })
  );
  return saver;
}

/** Feeds the form's content to the saver and guards against leaving. Renders nothing. */
export function DraftAutosave({ saver, medicineRows, labTestRows }) {
  const { inspect, element } = useFormContext();
  const rows = useRef({ medicineRows, labTestRows });
  useEffect(() => {
    rows.current = { medicineRows, labTestRows };
  });

  useEffect(() => {
    // Back can show an outdated copy of this page; load the current draft.
    if (saver.isStale()) {
      window.location.reload();
      return;
    }
    const form = element();
    const disconnect = saver.connect(() => {
      const { formData, invalid } = inspect(form, { intent: "autosave" });
      const store = (list, key) => JSON.stringify(list.filter((r) => r[key]).map(({ id: _id, ...row }) => row));
      const { medicineRows: meds, labTestRows: tests } = rows.current;
      const data = {
        ...Object.fromEntries(FIELDS.map((name) => [name, String(formData.get(name) ?? "")])),
        medicinesData: store(meds, "medicineId"),
        labTestsData: store(tests, "labTestId"),
      };
      const unfinished = meds.filter((r) => rowFilled(r) && !r.medicineId).length + tests.filter((r) => rowFilled(r) && !r.labTestId).length;
      return { key: JSON.stringify(data), data, invalid, unfinished };
    });
    form.addEventListener("input", saver.poke);
    return () => {
      form.removeEventListener("input", saver.poke);
      disconnect();
    };
  }, [saver, inspect, element]);

  // Rows are React state, not form inputs.
  useEffect(() => {
    saver.poke();
  }, [saver, medicineRows, labTestRows]);

  useLeaveGuard({
    dirty: saver.dirty,
    closeBlocked: saver.stuck,
    save: async () => {
      await saver.save();
      return !saver.dirty();
    },
    describe: () =>
      saver.status().unfinished
        ? "A row with no medicine or test chosen can't be saved. It will be lost if you leave."
        : "The latest changes to this draft couldn't be saved. They will be lost if you leave.",
  });

  return null;
}

const CONFLICTS = {
  changed: { text: "Autosave is off: this draft was changed in another tab or device. Save draft would replace those changes.", link: "Open the latest version", href: editPath },
  finalized: { text: "Not saved: this prescription was finalised elsewhere.", link: "Open it", href: (id) => `/doctor/prescriptions/${id}` },
  discarded: { text: "Not saved: this draft was discarded elsewhere." },
  account: { text: "Not saved: a different doctor is signed in now.", link: "Sign in again", href: () => "/login" },
};

function describe(status) {
  switch (status.kind) {
    case "saving":
      return { text: "Saving…", icon: "busy" };
    case "saved":
      return status.unfinished
        ? { text: `Saved ${status.savedAt}, except ${plural(status.unfinished, "unfinished row")}`, icon: "warn" }
        : { text: `Saved ${status.savedAt}`, icon: "done" };
    case "unfinished":
      return { text: `Not saved: ${plural(status.unfinished, "unfinished row")}`, icon: "warn" };
    case "invalid":
      return { text: `Not saved: fix ${plural(status.count, "field")}`, icon: "warn" };
    case "offline":
      return { text: "Offline. Will retry", icon: "offline" };
    case "failed":
      return { text: "Couldn't save. Will retry", icon: "offline" };
    case "signedOut":
      return { text: "Not saved.", icon: "warn", link: "Sign in again", href: "/login" };
    case "rejected":
      return { text: `Not saved: ${status.message || "something went wrong"}`, icon: "warn" };
    case "conflict": {
      const { text, link, href } = CONFLICTS[status.reason] ?? CONFLICTS.changed;
      return { text, icon: "warn", link, href: href?.(status.id) };
    }
    default:
      return null;
  }
}

/** "Saved 2:31 pm" beside the buttons. */
export function DraftStatus({ saver, className }) {
  const status = useSyncExternalStore(saver.subscribe, saver.status, () => IDLE);
  const shown = describe(status);
  return (
    <div className={cn("flex min-h-5 min-w-0 items-start gap-1.5 text-sm text-muted-foreground", className)}>
      {/* Announced politely, without a "Saving…" every few seconds. */}
      <span role="status" className="sr-only">{shown && status.kind !== "saving" ? shown.text : ""}</span>
      {shown ? (
        <>
          <span className="flex h-5 shrink-0 items-center" aria-hidden="true">
            {shown.icon === "busy" && <Spinner className="size-3.5" />}
            {shown.icon === "done" && <Check className="size-3.5 text-success-strong" />}
            {shown.icon === "warn" && <AlertCircle className="size-3.5 text-warning-strong" />}
            {shown.icon === "offline" && <CloudOff className="size-3.5 text-warning-strong" />}
          </span>
          <span className="min-w-0">
            <span aria-hidden="true">{shown.text}</span>
            {shown.link && (
              // A new tab, so nothing on this page is lost.
              <>
                {" "}
                <a href={shown.href} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-2">
                  {shown.link}
                </a>
              </>
            )}
          </span>
        </>
      ) : (
        <span>
          Saves automatically<span className="hidden sm:inline">. Ctrl+S saves now</span>
        </span>
      )}
    </div>
  );
}
