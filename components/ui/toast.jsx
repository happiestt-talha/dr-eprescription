"use client"

import { Toast } from "@base-ui/react/toast"
import { X } from "lucide-react"
import { AnimatedCheck } from "@/components/ui/animated-check"
import { cn } from "@/lib/utils"

const manager = Toast.createToastManager()

/**
 * Confirms that something worked. Success only: errors stay next to the field,
 * dialog or control that failed. Works across page changes. Keep patient names
 * out of the message, since reception screens can be seen by others.
 */
export function toastSuccess(message) {
  manager.add({ title: message, type: "success", priority: "low" })
}

function ToastList() {
  const { toasts } = Toast.useToastManager()
  return toasts.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      swipeDirection={["up", "right"]}
      className={cn(
        "pointer-events-auto rounded-lg border bg-popover text-popover-foreground shadow-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        "translate-x-(--toast-swipe-movement-x) translate-y-(--toast-swipe-movement-y) transition-[opacity,translate] duration-(--motion-base) ease-enter",
        "data-starting-style:opacity-0 data-ending-style:opacity-0 data-limited:hidden",
        // Comes in from the edge it sits on: top on phones, bottom on desktop.
        "motion-safe:data-starting-style:-translate-y-2 motion-safe:md:data-starting-style:translate-y-2"
      )}>
      <Toast.Content className="flex items-center gap-2.5 py-1 pr-1 pl-3.5">
        <AnimatedCheck circle className="text-success-strong" />
        <Toast.Title className="min-w-0 flex-1 text-sm font-medium" />
        <Toast.Close
          aria-label="Dismiss"
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:size-9">
          <X className="size-4" aria-hidden="true" />
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ))
}

/** Mounted once, in components/providers.js. */
export function Toaster() {
  return (
    <Toast.Provider toastManager={manager} timeout={4000} limit={3}>
      <Toast.Portal>
        {/* On phones: under the header, clear of the bottom bar and the sticky Save buttons. */}
        <Toast.Viewport className="pointer-events-none fixed inset-x-4 top-[calc(var(--phone-header)+0.75rem)] z-[60] flex flex-col gap-2 outline-none md:inset-x-auto md:top-auto md:right-[calc(1.5rem+var(--safe-right))] md:bottom-[calc(1.5rem+var(--safe-bottom))] md:w-80 print:hidden">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}
