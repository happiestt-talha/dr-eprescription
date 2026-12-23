"use client";

import { useState, useTransition } from "react";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { toastSuccess } from "@/components/ui/toast";
import { toggleDoctorActive } from "@/lib/actions/doctors";
import { useServerValue } from "@/lib/use-server-value";

export function DoctorStatusToggle({ doctorId, doctorName, isActive }) {
  const [active, setActive] = useServerValue(isActive);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleChange(checked) {
    setActive(checked);
    setError("");
    startTransition(async () => {
      try {
        const res = await toggleDoctorActive(doctorId, checked);
        if (res?.error) {
          setActive(!checked);
          setError(res.error);
          return;
        }
        toastSuccess(checked ? "Doctor activated" : "Doctor deactivated");
      } catch {
        // Roll back the optimistic switch, as the other inline controls do.
        setActive(!checked);
        setError("Couldn't reach the server. Check your connection and try again.");
      }
    });
  }

  return (
    // Near misses on the switch mustn't open the doctor (data-row-ignore).
    <div data-row-ignore data-row-toggle className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-1">
      <span className="relative flex">
        <Switch
          checked={active}
          disabled={isPending}
          onCheckedChange={handleChange}
          aria-label={`${active ? "Deactivate" : "Activate"} ${doctorName ? `Dr. ${doctorName}` : "doctor"}`}
        />
        {isPending ? <Spinner label="Updating" className="absolute top-1/2 left-full -mt-1.5 ml-1.5 size-3 text-muted-foreground" /> : null}
      </span>
      {error && (
        <p role="alert" className="text-xs text-destructive max-w-40 text-center">
          {error}
        </p>
      )}
    </div>
  );
}
