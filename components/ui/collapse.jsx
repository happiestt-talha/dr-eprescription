"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

const SETTLE_MS = 200 // just over --motion-base

/**
 * Opens and closes a message by height, with a fade. `value` is the message
 * ("" = closed) and `children(value)` renders it. The last message stays while
 * it closes, then children get "". Overflow is only hidden while moving, so
 * focus rings aren't cut off. Closed, it takes no space, margins included.
 */
export function Collapse({ value, children, className }) {
  const open = Boolean(value)
  const [kept, setKept] = useState(value)
  const [settled, setSettled] = useState(open)
  if (open && kept !== value) setKept(value)

  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(open)
      if (!open) setKept("")
    }, SETTLE_MS)
    return () => clearTimeout(timer)
  }, [open])

  return (
    <div
      data-slot="collapse"
      className={cn(
        "grid transition-[grid-template-rows,opacity,margin] duration-(--motion-base) ease-standard",
        open ? "grid-rows-[1fr] opacity-100" : "mb-0! grid-rows-[0fr] opacity-0",
        className
      )}>
      <div className={cn("min-h-0 min-w-0", !(open && settled) && "overflow-hidden")}>{children(open ? value : kept)}</div>
    </div>
  )
}
