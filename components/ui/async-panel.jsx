import { Suspense } from "react"
import { unstable_rethrow } from "next/navigation"
import { RetryButton } from "@/components/ui/retry-button"

/**
 * A part of a page that loads on its own: `fallback` until `promise` arrives,
 * then `children(data)`. If it fails, only this part says so.
 * Start the promise in the page with `startLoading`, so panels load together.
 */
export function AsyncPanel({ promise, fallback, title, children }) {
  return (
    <Suspense fallback={fallback}>
      <Loaded promise={promise} title={title}>
        {children}
      </Loaded>
    </Suspense>
  )
}

async function Loaded({ promise, title, children }) {
  const result = await promise.then(
    (data) => ({ data }),
    (error) => ({ error })
  )
  if ("error" in result) {
    unstable_rethrow(result.error) // Next.js's own signals (redirects) aren't failures
    console.error(`Panel "${title}" failed:`, result.error)
    return (
      <section className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
        <p className="text-sm">
          <span className="font-semibold">{title}</span> <span className="text-muted-foreground">Couldn&apos;t load this.</span>
        </p>
        <RetryButton />
      </section>
    )
  }
  return children(result.data)
}

/** Keeps a failure from counting as unhandled before its panel is reached. */
export function startLoading(promise) {
  promise.catch(() => {})
  return promise
}
