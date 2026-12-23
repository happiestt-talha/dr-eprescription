"use client"

import { useRef, useState } from "react"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { toastSuccess } from "@/components/ui/toast"

/**
 * Delete with a confirmation step. `action()` runs the server action and
 * returns its result: errors show in the dialog, success closes it and toasts
 * `successMessage`. Render it once beside the list, not in each row, so it
 * outlives the deleted row; `listRef` (an element with tabIndex -1) then takes
 * the focus the row's button had.
 */
export function ConfirmDeleteDialog({ open, onOpenChange, name, note, action, successMessage, listRef, verb = "Delete" }) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")
  const deleted = useRef(false)

  function change(next) {
    if (deleting) return
    setError("")
    onOpenChange(next)
  }

  async function confirm() {
    setDeleting(true)
    setError("")
    deleted.current = false
    try {
      const res = await action()
      if (res?.error) {
        setError(res.error)
        return
      }
      deleted.current = true
      onOpenChange(false)
      toastSuccess(successMessage)
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.")
    } finally {
      setDeleting(false)
    }
  }

  function finalFocus() {
    if (!deleted.current) return true
    deleted.current = false
    // Focused by hand: returning the list would focus its search box instead,
    // which opens the keyboard on phones.
    setTimeout(() => listRef?.current?.focus({ preventScroll: true }))
    return false
  }

  return (
    <AlertDialog open={open} onOpenChange={change}>
      <AlertDialogContent finalFocus={finalFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{verb} {name}?</AlertDialogTitle>
          <AlertDialogDescription>{note}</AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <AlertDialogCancel disabled={deleting} className="min-h-[44px] w-full sm:w-auto">
            Cancel
          </AlertDialogCancel>
          <Button
            onClick={confirm}
            loading={deleting}
            className="min-h-[44px] w-full bg-destructive text-white dark:text-background hover:bg-destructive/90 sm:w-auto">
            {verb}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
