"use client";

import { useMemo, useRef, useState } from "react";
import { createLabTest, updateLabTest, deleteLabTest } from "@/lib/actions/lab-tests";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form-layout";
import { Form, FormStatus, SubmitButton } from "@/components/ui/form";
import { TextInput } from "@/components/ui/form-inputs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { useFormDialog } from "@/components/ui/use-form-dialog";
import { toastSuccess } from "@/components/ui/toast";
import { Plus, Pencil, Trash2, FlaskConical } from "lucide-react";
import { DataList } from "@/components/ui/data-list";
import { Highlight } from "@/components/ui/highlight";
import { StatusBadge } from "@/components/ui/status-badge";

export function LabTestsTable({ labTests, server, initial }) {
  const dialog = useFormDialog();
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState({ open: false, row: null });
  const listRef = useRef(null);

  function openAdd() {
    setEditing(null);
    dialog.onOpenChange(true);
  }

  function openEdit(labTest) {
    setEditing(labTest);
    dialog.onOpenChange(true);
  }

  // Validation and errors live in the dialog's <Form>; reopening starts clean.
  async function handleSubmit(formData) {
    const res = await dialog.save(() => (editing ? updateLabTest(editing.id, formData) : createLabTest(formData)));
    if (!res?.error) toastSuccess(editing ? "Changes saved" : "Lab test added");
    return res;
  }

  const columns = [
    {
      key: "name",
      header: "Test",
      sort: {},
      mobile: "title",
      cell: (t) => (
        <span className="flex items-center gap-1.5 font-semibold text-foreground">
          <FlaskConical className="size-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
          <Highlight text={t.name} />
        </span>
      ),
    },
    { key: "category", header: "Category", sort: {}, mobile: "badge", cell: (t) => (t.category ? <StatusBadge tone="neutral"><Highlight text={t.category} /></StatusBadge> : "—") },
    { key: "normalRange", header: "Normal range", cell: (t) => <Highlight text={t.normalRange || "—"} /> },
  ];
  // Category filter from the categories actually in use.
  const categoryFilter = useMemo(() => {
    const cats = [...new Set(labTests.map((t) => t.category).filter(Boolean))].sort();
    return cats.length ? [{ key: "category", label: "Categories", options: cats.map((c) => ({ value: c, label: c })) }] : [];
  }, [labTests]);

  return (
    <div ref={listRef} tabIndex={-1} className="space-y-4 outline-none">
      <DataList
        rows={labTests}
        initial={initial}
        server={server}
        columns={columns}
        filters={categoryFilter}
        noun="lab tests"
        searchPlaceholder="Search test name, category or range"
        empty={{ icon: FlaskConical, title: "No lab tests yet", text: "Add the tests doctors can order on a prescription." }}
        toolbar={
          <Button onClick={openAdd} className="min-h-[44px] w-full shadow-xs sm:w-auto md:min-h-9">
            <Plus className="mr-2 h-4 w-4" strokeWidth={1.75} />
            Add lab test
          </Button>
        }
        actions={(row) => (
          <>
            <Button data-row-open variant="ghost" size="sm" onClick={() => openEdit(row)} aria-label={`Edit ${row.name}`} className="h-9 gap-1.5 text-xs">
              <Pencil className="size-3.5" aria-hidden="true" /> Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRemoving({ open: true, row })}
              aria-label={`Delete ${row.name}`}
              className="h-9 gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive">
              <Trash2 className="size-3.5" aria-hidden="true" /> Delete
            </Button>
          </>
        )}
      />

      <Dialog open={dialog.open} onOpenChange={dialog.onOpenChange}>
        <DialogContent closeDisabled={dialog.saving}>
          <Form key={editing?.id ?? "new"} apiRef={dialog.formApi} onSubmit={handleSubmit} keepPendingOnSuccess={false} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold">{editing ? "Edit lab test" : "Add lab test"}</DialogTitle>
            </DialogHeader>

            <div className="grid grid-cols-1 gap-4">
              <Field label="Test name" htmlFor="name" required>
                <TextInput id="name" name="name" label="Test name" maxLength={120} defaultValue={editing?.name || ""} required placeholder="e.g. Complete Blood Count (CBC)" className="h-11 md:h-10" />
              </Field>
              <Field label="Category" htmlFor="category">
                <TextInput id="category" name="category" maxLength={60} placeholder="e.g. Haematology" defaultValue={editing?.category || ""} className="h-11 md:h-10" />
              </Field>
              <Field label="Normal reference range" htmlFor="normalRange">
                <TextInput id="normalRange" name="normalRange" maxLength={120} placeholder="e.g. 4.5–11.0 x10⁹/L" defaultValue={editing?.normalRange || ""} className="h-11 md:h-10" />
              </Field>
            </div>

            <FormStatus variant="dialog" />

            <DialogFooter className="flex-col-reverse sm:flex-row gap-2 pt-2">
              <Button type="button" variant="outline" disabled={dialog.saving} onClick={() => dialog.onOpenChange(false)} className="h-11 w-full px-5 sm:w-auto">
                Cancel
              </Button>
              <SubmitButton pendingText="Saving…" className="h-11 w-full px-6 sm:w-auto">
                {editing ? "Save changes" : "Add lab test"}
              </SubmitButton>
            </DialogFooter>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={removing.open}
        onOpenChange={(open) => setRemoving((r) => ({ ...r, open }))}
        name={removing.row?.name}
        note="This can't be undone. Tests already used in a prescription can't be deleted."
        action={() => deleteLabTest(removing.row.id)}
        successMessage="Lab test deleted"
        listRef={listRef}
      />
    </div>
  );
}
