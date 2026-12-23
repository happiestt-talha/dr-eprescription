"use client"

import * as React from "react"
import { Wifi, WifiOff } from "lucide-react"
import { useOnline } from "@/lib/use-online"

const BACK_MS = 3000

/** Says when the device loses its connection, and briefly when it returns. Mounted once, in components/providers.js. */
export function OfflineBanner() {
  const online = useOnline()
  const [last, setLast] = React.useState(online)
  const [back, setBack] = React.useState(false)
  if (online !== last) {
    setLast(online)
    setBack(online)
  }
  React.useEffect(() => {
    if (!back) return
    const timer = setTimeout(() => setBack(false), BACK_MS)
    return () => clearTimeout(timer)
  }, [back])

  return (
    // Always present, so screen readers announce the text when it appears.
    // Under the header on phones, where globals.css makes room for it; above the
    // prescription save bar elsewhere. Dialogs cover it.
    <div
      role="status"
      data-offline={online ? undefined : ""}
      className="pointer-events-none fixed inset-x-4 top-[calc(var(--phone-header)+0.5rem)] z-40 flex justify-center md:top-auto md:bottom-20 print:hidden">
      {online && !back ? null : (
        <p className="flex animate-in items-center gap-2 rounded-lg border bg-popover px-3.5 py-2 text-sm text-popover-foreground shadow-md duration-(--motion-base) fade-in-0">
          {!online ? (
            <>
              <WifiOff className="size-4 shrink-0 text-warning-strong" aria-hidden="true" />
              <span>
                <span className="font-medium">You&apos;re offline.</span> <span data-offline-detail>This page may be out of date, and changes can&apos;t be saved.</span>
              </span>
            </>
          ) : (
            <>
              <Wifi className="size-4 shrink-0 text-success-strong" aria-hidden="true" />
              <span className="font-medium">Back online</span>
            </>
          )}
        </p>
      )}
    </div>
  )
}
