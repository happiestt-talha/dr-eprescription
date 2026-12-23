"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

const EVERY_MS = 2 * 60 * 1000
const STALE_ON_RETURN_MS = 30 * 1000
const CHECK_MS = 15 * 1000
// Never change the page under an open dialog, menu or list of options.
const BUSY = '[data-slot="dialog-content"], [data-slot="alert-dialog-content"], [data-slot="sheet-content"], [role="listbox"], [role="menu"]'
// A closed dropdown can stay in the page, hidden, so only visible ones count.
const isBusy = () => [...document.querySelectorAll(BUSY)].some((el) => el.getClientRects().length > 0)

/** A failed refresh would replace the page with the browser's error page, so try something small first. */
async function reachable() {
  try {
    return (await fetch("/icon.svg", { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(10000) })).ok
  } catch {
    return false
  }
}

/**
 * Keeps a "today" page current: reloads its data every two minutes and on
 * returning to the tab. What people typed or chose on the page stays.
 */
export function AutoRefresh() {
  const router = useRouter()
  React.useEffect(() => {
    let last = Date.now()
    let stopped = false
    let checking = false
    const refreshIfOlderThan = async (age) => {
      if (checking || Date.now() - last < age || document.hidden || !navigator.onLine || isBusy()) return
      checking = true
      const ok = await reachable()
      checking = false
      if (!ok || stopped || document.hidden || isBusy()) return
      last = Date.now()
      React.startTransition(() => router.refresh())
    }
    // Checks often, so a refresh held back by a dialog happens soon after it closes.
    const timer = setInterval(() => refreshIfOlderThan(EVERY_MS), CHECK_MS)
    const onReturn = () => refreshIfOlderThan(STALE_ON_RETURN_MS)
    document.addEventListener("visibilitychange", onReturn)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener("visibilitychange", onReturn)
    }
  }, [router])
  return null
}
