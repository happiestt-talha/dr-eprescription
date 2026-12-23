"use client"

import { useRef, useState } from "react"

/**
 * State for a dialog that holds a <Form>. It can't be closed while saving, so
 * a failed save is always seen. `save(run)` wraps the server action: it closes
 * the dialog on success and returns the result for the Form to show.
 *
 * Give the Form `apiRef={dialog.formApi}`: once something is typed, a stray
 * click outside no longer closes the dialog (Cancel, X and Escape still do).
 */
export function useFormDialog() {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const formApi = useRef(null)

  const onOpenChange = (next, details) => {
    if (saving) return
    if (!next && details?.reason === "outside-press" && formApi.current?.dirty()) return
    setOpen(next)
  }

  async function save(run) {
    setSaving(true)
    try {
      const res = await run()
      if (!res?.error) setOpen(false)
      return res
    } finally {
      setSaving(false)
    }
  }

  return { open, saving, onOpenChange, save, formApi }
}
