"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, FilePen, FileText, Trash2 } from "lucide-react";
import { discardDraft } from "@/lib/actions/prescriptions";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { LinkButton } from "@/components/ui/link-button";
import { DataList } from "@/components/ui/data-list";
import { Highlight } from "@/components/ui/highlight";
import { StatusBadge } from "@/components/ui/status-badge";

const DISCARD_NOTE = "Everything entered in this draft is deleted permanently.";

/** The signed-in doctor's draft prescriptions. */
export function DraftsList({ rows, server, initial }) {
  const listRef = useRef(null);
  // Kept while the dialog closes, so its text doesn't change on the way out.
  const [discarding, setDiscarding] = useState({ open: false, row: null });
  const columns = [
    {
      key: "patientName",
      header: "Patient",
      sort: {},
      mobile: "title",
      cell: (rx) => (
        <Link href={`/doctor/prescriptions/${rx.id}/edit`} data-row-open className="font-semibold text-foreground hover:underline">
          <Highlight text={rx.patientName} />
        </Link>
      ),
    },
    { key: "patientCode", header: "Patient code", sort: {}, mobile: "subtitle", cell: (rx) => <span className="font-mono text-xs text-muted-foreground"><Highlight text={rx.patientCode} /></span> },
    { key: "started", header: "Started", sort: { by: "startedSort", type: "date" }, className: "whitespace-nowrap" },
    { key: "diagnosis", header: "Diagnosis", sort: {}, cell: (rx) => <Highlight text={rx.diagnosis || "—"} /> },
    { key: "status", header: "Status", mobile: "badge", cell: () => <StatusBadge status="draft" /> },
  ];
  return (
    <div ref={listRef} tabIndex={-1} className="outline-none">
      <DataList
        rows={rows}
        initial={initial}
        server={server}
        columns={columns}
        noun="drafts"
        searchPlaceholder="Search patient, ID, code or diagnosis"
        empty={{ icon: FilePen, title: "No drafts in progress", text: "Prescriptions you save as drafts appear here." }}
        actions={(rx) => (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDiscarding({ open: true, row: rx })}
              aria-label={`Discard draft for ${rx.patientName}`}
              className="h-9 gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive">
              <Trash2 className="size-3.5" aria-hidden="true" /> Discard
            </Button>
            <LinkButton href={`/doctor/prescriptions/${rx.id}/edit`} size="sm" className="h-9 gap-1 text-xs">
              Resume <ArrowRight className="size-3.5" aria-hidden="true" />
            </LinkButton>
          </>
        )}
      />
      <ConfirmDeleteDialog
        open={discarding.open}
        onOpenChange={(open) => setDiscarding((d) => ({ ...d, open }))}
        verb="Discard"
        name={discarding.row ? `the draft for ${discarding.row.patientName}` : "this draft"}
        note={DISCARD_NOTE}
        action={() => discardDraft(discarding.row.id)}
        successMessage="Draft discarded"
        listRef={listRef}
      />
    </div>
  );
}

const STATUS_FILTER = { key: "status", label: "Statuses", options: [{ value: "finalized", label: "Finalised" }, { value: "draft", label: "Draft" }] };
const OWNER_FILTER = { key: "owner", label: "Doctors", options: [{ value: "mine", label: "My prescriptions" }, { value: "others", label: "Other doctors" }] };

/**
 * A patient's prescription history. `viewer`:
 * - "doctor": own (any status) + others' finalised; links only to own ones
 * - "receptionist": finalised only, no diagnosis column, no links
 * - "patient": finalised only, links to the patient's own prescription pages
 */
export function HistoryList({ rows, server, viewer, initial }) {
  const showDiagnosis = viewer !== "receptionist";
  const href = (rx) =>
    viewer === "patient" ? `/patient/prescriptions/${rx.id}` : viewer === "doctor" && rx.mine ? (rx.status === "draft" ? `/doctor/prescriptions/${rx.id}/edit` : `/doctor/prescriptions/${rx.id}`) : null;
  const columns = [
    {
      key: "date",
      header: "Visit date",
      sort: { by: "dateSort", type: "date" },
      mobile: "title",
      className: "whitespace-nowrap font-medium",
      cell: (rx) => {
        const to = href(rx);
        return to ? (
          <Link href={to} data-row-open className="hover:underline">
            <Highlight text={rx.date} />
          </Link>
        ) : (
          <Highlight text={rx.date} />
        );
      },
    },
    { key: "prescriptionCode", header: "Code", sort: {}, mobile: "subtitle", cell: (rx) => <span className="font-mono text-xs"><Highlight text={rx.prescriptionCode || "—"} /></span> },
    { key: "doctorName", header: "Doctor", sort: {} },
    ...(showDiagnosis ? [{ key: "diagnosis", header: "Diagnosis", sort: {}, cell: (rx) => <Highlight text={rx.diagnosis || "—"} /> }] : []),
    ...(viewer === "doctor" ? [{ key: "status", header: "Status", sort: { by: "statusSort", type: "group" }, mobile: "badge", cell: (rx) => <StatusBadge status={rx.status} /> }] : []),
  ];
  const filters = viewer === "doctor" ? [OWNER_FILTER, STATUS_FILTER] : [];
  const hasLinks = viewer !== "receptionist";
  return (
    <DataList
      rows={rows}
      initial={initial}
      server={server}
      columns={columns}
      filters={filters}
      noun="prescriptions"
      defaultPageSize={10}
      searchPlaceholder={showDiagnosis ? `Search code, doctor${server ? "" : ", date"} or diagnosis` : server ? "Search code or doctor" : "Search code, doctor or date"}
      empty={{
        icon: FileText,
        title: viewer === "patient" ? "No prescriptions on record" : "No prescriptions yet for this patient",
        text: viewer === "patient" ? "Your doctor's prescriptions appear here once they're issued." : undefined,
      }}
      actions={
        hasLinks
          ? (rx) => {
              const to = href(rx);
              return to ? (
                <LinkButton href={to} variant="ghost" size="sm" className="h-9 text-xs font-medium text-primary hover:bg-primary/10 hover:text-primary">
                  {rx.status === "draft" ? "Edit draft" : "View"}
                </LinkButton>
              ) : (
                <span className="self-center text-xs text-muted-foreground">Other doctor</span>
              );
            }
          : undefined
      }
    />
  );
}
