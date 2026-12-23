"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

/** Loads the page's data again, keeping everything else on screen. */
export function RetryButton() {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  return (
    <Button variant="outline" size="sm" className="h-11 md:h-8" loading={pending} onClick={() => startTransition(() => router.refresh())}>
      Try again
    </Button>
  )
}
