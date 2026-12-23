import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * The app's one spinner. Decorative by default, for use beside text such as
 * "Saving…"; pass `label` when it stands alone, so it's announced.
 */
function Spinner({ label, className, ...props }) {
  return (
    <Loader2
      data-slot="spinner"
      className={cn("size-4 shrink-0 animate-spin", className)}
      {...(label ? { role: "status", "aria-label": label } : { "aria-hidden": true })}
      {...props}
    />
  )
}

export { Spinner }
