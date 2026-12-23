"use client"

import * as React from "react"
import { matchRanges } from "@/lib/list-state"

const HighlightContext = React.createContext("")

/** Gives every <Highlight> inside it the search text to mark. */
export const HighlightProvider = HighlightContext.Provider

/**
 * Text with the current search's matches marked. The words, their width and
 * what gets copied stay the same; outside a searched list it's plain text.
 */
export function Highlight({ text }) {
  const query = React.useContext(HighlightContext)
  if (!text || !query?.trim()) return text ?? null
  const ranges = matchRanges(text, query)
  if (!ranges.length) return text
  const out = []
  let at = 0
  for (const [start, end] of ranges) {
    if (start > at) out.push(text.slice(at, start))
    out.push(
      <mark key={start} className="rounded-[3px] bg-warning/35 text-inherit">
        {text.slice(start, end)}
      </mark>
    )
    at = end
  }
  if (at < text.length) out.push(text.slice(at))
  return out
}
