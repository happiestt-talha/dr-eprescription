"use client"

import { useLinkStatus } from "next/link"
import { cn } from "@/lib/utils"
import { Spinner } from "@/components/ui/spinner"

// Feedback for a clicked <Link> while the next page isn't ready yet. Both must
// be rendered inside the Link. They wait --motion-fast, so navigations that
// are already prefetched never flash a spinner.
const FADE = "transition-opacity duration-(--motion-fast)"
const LATE = "delay-(--motion-fast)"

/** Small fixed-size spinner for the end of a row or nav item. */
export function LinkPending({ className }) {
  const { pending } = useLinkStatus()
  return (
    <span aria-hidden="true" className={cn("size-3.5 shrink-0", FADE, pending ? cn("opacity-100", LATE) : "opacity-0", className)}>
      {pending ? <Spinner className="size-3.5" /> : null}
    </span>
  )
}

/**
 * Swaps a link's content for a centred spinner without changing its size.
 * The Link itself needs `relative`.
 */
export function LinkPendingContent({ children, className }) {
  const { pending } = useLinkStatus()
  return (
    <>
      <span className={cn("inline-flex min-w-0 items-center justify-center gap-[inherit]", FADE, pending && cn("opacity-0", LATE), className)}>{children}</span>
      {pending ? (
        <span className="absolute inset-0 flex animate-skeleton items-center justify-center">
          <Spinner />
        </span>
      ) : null}
    </>
  )
}
