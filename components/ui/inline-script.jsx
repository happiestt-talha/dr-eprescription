"use client"

/**
 * Runs before the first paint on a full page load. The type differs in the
 * browser because React doesn't run scripts it renders there, and warns.
 * See node_modules/next/dist/docs/app/guides/preventing-flash-before-hydration.md
 */
export function InlineScript({ html }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
