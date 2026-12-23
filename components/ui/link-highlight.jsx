"use client"

import { useEffect, useState } from "react"
import Link, { useLinkStatus } from "next/link"
import { cn } from "@/lib/utils"
import { LinkPendingContent } from "@/components/ui/link-pending"

/**
 * For a group of links with one sliding highlight. `target` is the clicked
 * link while its page loads, otherwise the active one, so the highlight moves
 * on click and goes back if the navigation is abandoned. Put
 * <ReportPending id report> inside each Link.
 */
export function useLinkHighlight(active) {
  const [pending, report] = useState(null)
  return { target: pending ?? active, report }
}

export function ReportPending({ id, report }) {
  const { pending } = useLinkStatus()
  useEffect(() => {
    if (!pending) return
    report(id)
    return () => report((current) => (current === id ? null : current))
  }, [pending, id, report])
  return null
}

/** The highlight behind a row of equal-width tabs (parent: a relative grid). */
export function TabHighlight({ index, count, className }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: `calc((100% - var(--tabs-inset) * 2) / ${count})`, translate: `${index * 100}% 0` }}
      className={cn("absolute inset-y-(--tabs-inset) left-(--tabs-inset) bg-card shadow-xs dark:bg-foreground/12 transition-[translate] duration-(--motion-base) ease-standard", className)}
    />
  )
}

/** Segmented switch made of links, so the view is in the URL. tabs: [{ label, href, active }] */
export function LinkTabs({ label, tabs }) {
  const { target, report } = useLinkHighlight(tabs.find((t) => t.active)?.href)
  return (
    <nav
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}
      className="relative inline-grid rounded-md bg-muted p-(--tabs-inset) [--tabs-inset:2px]">
      <TabHighlight index={Math.max(0, tabs.findIndex((t) => t.href === target))} count={tabs.length} className="rounded-[calc(var(--radius)-2px)]" />
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "relative flex min-h-11 md:min-h-9 items-center justify-center rounded-[calc(var(--radius)-2px)] px-3 text-sm font-medium transition-colors duration-(--motion-fast)",
            tab.href === target ? "text-foreground" : "text-muted-foreground hover:text-foreground"
          )}>
          <ReportPending id={tab.href} report={report} />
          <LinkPendingContent>{tab.label}</LinkPendingContent>
        </Link>
      ))}
    </nav>
  )
}
