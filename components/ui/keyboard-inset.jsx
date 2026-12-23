"use client"

import * as React from "react"

// Smaller differences are the browser's own bars sliding away.
const MIN_KEYBOARD_PX = 80

/**
 * While mounted, --keyboard-inset on <html> is the height the on-screen
 * keyboard covers. Phones don't move a sheet at the bottom of the screen out of
 * its way. Rendered inside dialogs, so it only runs while one is open.
 */
export function KeyboardInset() {
  React.useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    let last = 0
    function update() {
      const covered = viewport.scale > 1.01 ? 0 : Math.round(window.innerHeight - viewport.height - viewport.offsetTop)
      const inset = covered > MIN_KEYBOARD_PX ? covered : 0
      if (inset === last) return
      const opened = inset > last
      last = inset
      root.style.setProperty("--keyboard-inset", `${inset}px`)
      // The sheet just got shorter: keep the field being typed in on screen.
      if (opened) requestAnimationFrame(() => document.activeElement?.closest('[role="dialog"], [role="alertdialog"]') && document.activeElement.scrollIntoView({ block: "nearest" }))
    }
    update()
    viewport.addEventListener("resize", update)
    viewport.addEventListener("scroll", update)
    return () => {
      viewport.removeEventListener("resize", update)
      viewport.removeEventListener("scroll", update)
      root.style.removeProperty("--keyboard-inset")
    }
  }, [])
  return null
}
