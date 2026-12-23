import { cn } from "@/lib/utils"

/**
 * A tick that draws itself once when it appears. Complete from the start with
 * reduced motion and in print. `circle` adds the ring (lucide's circle-check).
 */
export function AnimatedCheck({ circle = false, strokeWidth = 2, className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-4 shrink-0", className)}>
      {circle ? <circle cx="12" cy="12" r="10" /> : null}
      <path
        d={circle ? "m8.5 12.5 2.5 2.5 5-5.5" : "m4 12 5 5L20 6"}
        pathLength="1"
        strokeDasharray="1"
        className="animate-check motion-reduce:animate-none print:animate-none"
      />
    </svg>
  )
}
