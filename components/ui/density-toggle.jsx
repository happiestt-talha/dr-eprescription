"use client"

import * as React from "react"
import { Rows3, Rows4 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { isCompact, setCompact, subscribeDensity } from "@/lib/density"

/** Switches every list on this device between normal and compact rows (tables only, not phone cards). */
export function DensityToggle({ className }) {
  const compact = React.useSyncExternalStore(subscribeDensity, isCompact, () => false)
  const Icon = compact ? Rows4 : Rows3
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Compact rows"
      aria-pressed={compact}
      title={compact ? "Switch to normal rows" : "Switch to compact rows"}
      onClick={() => setCompact(!compact)}
      className={cn("hidden size-9 shrink-0 text-muted-foreground md:inline-flex", compact && "bg-muted text-foreground", className)}>
      <Icon className="size-4" aria-hidden="true" />
    </Button>
  )
}
