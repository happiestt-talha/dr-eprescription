import { ViewTransition } from "react"

/**
 * Animates a page in and out during navigation (CSS in app/globals.css).
 * A page that arrives as a skeleton rises gently; the content that replaces
 * it only fades, so a title that was already on screen doesn't move twice.
 * `default="none"`: typing, filtering and refreshing never trigger it.
 */
export function PageTransition({ skeleton = false, children }) {
  return (
    <ViewTransition enter={skeleton ? "page-enter" : "page-reveal"} exit="page-exit" default="none">
      {children}
    </ViewTransition>
  )
}
