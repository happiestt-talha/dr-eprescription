import { TriangleAlert } from "lucide-react";
import { allergyStatus } from "@/lib/allergies";
import { cn } from "@/lib/utils";

/**
 * The patient's recorded allergies, where a doctor prescribes. It only shows
 * what was recorded: nothing in the app compares medicines with allergies, so
 * don't word it as a check.
 */
export function AllergyNotice({ allergies, className }) {
  const status = allergyStatus(allergies);
  if (status !== "present") {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>
        {status === "none" ? "No known allergies." : "No allergies recorded. Ask the patient."}
      </p>
    );
  }
  return (
    <div role="note" aria-label="Allergies" className={cn("rounded-lg border border-l-4 border-l-warning bg-warning/8 px-4 py-3", className)}>
      <p className="flex items-center gap-1.5 text-sm font-medium text-warning-strong">
        <TriangleAlert className="size-4 shrink-0" aria-hidden="true" /> Allergies
      </p>
      <p className="mt-0.5 text-sm font-medium whitespace-pre-line text-foreground [overflow-wrap:anywhere]">{allergies}</p>
    </div>
  );
}
