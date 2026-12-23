import { cn } from "@/lib/utils"

/**
 * One grey placeholder block; size it with `className`. Decorative, so it's
 * hidden from screen readers: the surrounding loading state announces itself.
 * It appears after a short delay, so quick loads never flash a skeleton.
 */
function Skeleton({ className, ...props }) {
  return (
    <span
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("relative block animate-skeleton overflow-hidden rounded-md bg-foreground/8 print:hidden", className)}
      {...props}>
      <span className="absolute inset-0 animate-skeleton-sheen bg-linear-to-r from-transparent via-background/60 to-transparent" />
    </span>
  )
}

export { Skeleton }
