"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Spinner } from "@/components/ui/spinner"

/**
 * Asks before unsaved work is lost. A form registers with useLeaveGuard();
 * in-app links are then caught by one listener, and code that navigates
 * (Cancel, sign out) goes through confirmLeave(). Closing or refreshing the
 * tab shows the browser's own question.
 *
 * Not covered: the browser's Back button, which Next.js can't block reliably.
 */
const guards = new Set()
let ask = null
// The person chose to leave: don't ask again on the way out (signing out
// loads a new page). Times out in case the navigation never happens.
let leavingUntil = 0

const activeGuard = () => (Date.now() < leavingUntil ? null : [...guards].find((g) => g.dirty()))

/** Runs `proceed` now, or after the person agrees to lose unsaved work. */
export function confirmLeave(proceed) {
  const guard = activeGuard()
  if (guard && ask) ask(guard, proceed)
  else proceed()
}

function onLinkClick(e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const link = e.target.closest?.("a[href]")
  if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return
  const url = new URL(link.href, window.location.href)
  if (!/^https?:$/.test(url.protocol)) return
  if (url.pathname === window.location.pathname && url.search === window.location.search) return
  if (!activeGuard()) return
  e.preventDefault()
  e.stopImmediatePropagation()
  confirmLeave(() => {
    leavingUntil = Date.now() + 10000
    // Click the real link, so it navigates and shows progress as usual.
    if (link.isConnected) link.click()
    else ask?.navigate(url)
  })
}

function onBeforeUnload(e) {
  const guard = activeGuard()
  if (guard && (guard.closeBlocked ? guard.closeBlocked() : true)) e.preventDefault()
}

/**
 * - `dirty()`: is there unsaved work?
 * - `save()` (optional, async): try to save first; true means nothing is lost
 *   and the person isn't asked.
 * - `closeBlocked()` (optional): should closing the tab ask? Default: when dirty.
 * - `describe()` (optional): what would be lost.
 * Pass null to register nothing.
 */
export function useLeaveGuard(guard) {
  const latest = React.useRef(guard)
  React.useEffect(() => {
    latest.current = guard
  })
  const enabled = Boolean(guard)
  React.useEffect(() => {
    if (!enabled) return
    leavingUntil = 0
    const entry = {
      dirty: () => Boolean(latest.current?.dirty()),
      save: () => latest.current?.save?.(),
      closeBlocked: () => (latest.current?.closeBlocked ? latest.current.closeBlocked() : true),
      describe: () => latest.current?.describe?.(),
    }
    guards.add(entry)
    if (guards.size === 1) {
      window.addEventListener("click", onLinkClick, true)
      window.addEventListener("beforeunload", onBeforeUnload)
    }
    return () => {
      guards.delete(entry)
      if (guards.size === 0) {
        window.removeEventListener("click", onLinkClick, true)
        window.removeEventListener("beforeunload", onBeforeUnload)
      }
    }
  }, [enabled])
}

/** The question itself. Rendered once, in components/providers.js. */
export function LeaveGuardDialog() {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [text, setText] = React.useState("")
  const proceedRef = React.useRef(null)
  const turn = React.useRef(0)
  const stayRef = React.useRef(null)

  React.useEffect(() => {
    ask = async (guard, proceed) => {
      const mine = ++turn.current
      proceedRef.current = proceed
      // Saving is usually quick: only show the dialog when it isn't.
      setSaving(true)
      const slow = setTimeout(() => {
        if (mine === turn.current) setOpen(true)
      }, 250)
      const saved = await Promise.resolve(guard.save()).catch(() => false)
      clearTimeout(slow)
      if (mine !== turn.current) return
      if (saved) {
        turn.current++
        setOpen(false)
        proceed()
        return
      }
      setText(guard.describe() || "What you've typed on this page will be lost.")
      setSaving(false)
      setOpen(true)
    }
    ask.navigate = (url) => router.push(`${url.pathname}${url.search}${url.hash}`)
    return () => {
      ask = null
    }
  }, [router])

  function stay(next) {
    if (next) return
    turn.current++
    setOpen(false)
  }

  function leave() {
    turn.current++
    leavingUntil = Date.now() + 10000
    setOpen(false)
    proceedRef.current?.()
  }

  return (
    <AlertDialog open={open} onOpenChange={stay}>
      {/* Enter must never throw work away by accident. */}
      <AlertDialogContent initialFocus={stayRef}>
        <AlertDialogHeader>
          <AlertDialogTitle>{saving ? "Saving your work…" : "Leave without saving?"}</AlertDialogTitle>
          <AlertDialogDescription>
            {saving ? (
              <span className="inline-flex items-center gap-2">
                <Spinner /> You&apos;ll go on as soon as it&apos;s saved.
              </span>
            ) : (
              text
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <AlertDialogAction variant="outline" onClick={leave} className="min-h-[44px] w-full sm:w-auto">
            Leave without saving
          </AlertDialogAction>
          <AlertDialogCancel ref={stayRef} variant="default" className="min-h-[44px] w-full sm:w-auto">
            Keep editing
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
