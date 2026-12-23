import Link from "next/link"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { LinkPendingContent } from "@/components/ui/link-pending"

/**
 * A button that navigates inside the app: Button's look (`variant`, `size`),
 * a real link, and a spinner while the next page is on its way. For downloads
 * and new tabs use Button with a plain <a>.
 */
export function LinkButton({ href, className, children, ...props }) {
  return (
    <Button nativeButton={false} render={<Link href={href} />} className={cn("relative", className)} {...props}>
      <LinkPendingContent>{children}</LinkPendingContent>
    </Button>
  )
}
