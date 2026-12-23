"use client"

import { useEffect, useRef, useState } from "react"
import { Copy } from "lucide-react"
import { cn } from "@/lib/utils"
import { AnimatedCheck } from "@/components/ui/animated-check"
import { Button } from "@/components/ui/button"

/**
 * A value to hand over (username, temporary password) with a copy button.
 * `display` is what's shown when it differs from what's copied; `accent` makes
 * it large; `boxed` gives it its own border, for dialogs.
 */
export function CopyValue({ label, value, display, accent, boxed }) {
  const [state, setState] = useState("") // "" | copied | failed
  const copied = state === "copied"
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setState("copied")
    } catch {
      setState("failed")
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setState(""), 4000)
  }

  return (
    <div className={cn("flex items-center justify-between gap-3", boxed ? "rounded-xl border bg-muted/40 px-4 py-3" : "px-5 py-4 sm:px-6")}>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={cn("mt-1 font-mono [overflow-wrap:anywhere] text-foreground tabular-nums", accent ? "text-2xl font-medium tracking-wide" : "text-base")}>
          {display ?? value}
        </p>
        {/* Always present, so screen readers announce it. */}
        <p role="status" className={cn("text-xs text-destructive", state !== "failed" && "sr-only")}>
          {copied ? `${label} copied` : state === "failed" ? "Couldn't copy. Select the text instead." : ""}
        </p>
      </div>
      <Button type="button" variant="outline" size="icon-lg" aria-label={`Copy ${label.toLowerCase()}`} onClick={copy}>
        {copied ? <AnimatedCheck className="text-success-strong" /> : <Copy />}
      </Button>
    </div>
  )
}
