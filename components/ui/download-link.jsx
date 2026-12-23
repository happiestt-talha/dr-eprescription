"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/**
 * A link that opens a generated file in a new tab. It says "Opening…" for a
 * moment to confirm the click; the new tab shows the real progress.
 */
export function DownloadLink({ href, icon, children, className }) {
  const [opening, setOpening] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={() => {
        clearTimeout(timer.current)
        setOpening(true)
        timer.current = setTimeout(() => setOpening(false), 2000)
      }}>
      {icon}
      {/* Both labels share one cell, so the width never changes. */}
      <span className="inline-grid justify-items-center">
        <span className={cn("col-start-1 row-start-1", opening && "invisible")}>{children}</span>
        <span className={cn("col-start-1 row-start-1", !opening && "invisible")}>Opening…</span>
      </span>
    </a>
  )
}
