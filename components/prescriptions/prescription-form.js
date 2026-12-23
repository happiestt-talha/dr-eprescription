"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { createPrescription, discardDraft, updatePrescription } from "@/lib/actions/prescriptions";
import { toastSuccess } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Field, FormActions, FormSection } from "@/components/ui/form-layout";
import { Form, FormStatus, useFormContext } from "@/components/ui/form";
import { DraftAutosave, DraftStatus, rowFilled, useDraftSaver } from "@/components/prescriptions/draft-autosave";
import { editPath } from "@/lib/draft-saver";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { AllergyNotice } from "@/components/patients/allergy-notice";
import { FinaliseSummary } from "@/components/prescriptions/finalise-summary";
import { LIMITS, MAX_ROWS, UNFINISHED_ROW } from "@/lib/rules";
import { Combobox } from "@/components/ui/combobox";
import { BloodPressureInput, MeasureInput, TextArea } from "@/components/ui/form-inputs";
import { bmi } from "@/lib/sanitize";
import { cn, scrollBehavior } from "@/lib/utils";
import { QuickChips, SuggestInput } from "@/components/ui/suggest-input";
import { ADVICE_CHIPS, FREQUENCIES, LAB_INSTRUCTIONS, MEDICINE_INSTRUCTIONS, suggestDosage, suggestDuration, suggestFrom } from "@/lib/clinical-vocab";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Trash2, Pill, FlaskConical, CheckCircle, Copy, History } from "lucide-react";

const FIELD = "h-11 md:h-10";

/** Amber note when weight and height together give an implausible BMI. */
function bmiWarning(heightCm, weightKg) {
  const value = bmi(heightCm, weightKg);
  return value !== null && (value < 12 || value > 60) ? `BMI ${value} looks unusual for this height. Please double-check.` : "";
}


const ROW_FIELDS = ["medicineId", "dosage", "frequency", "duration", "instructions"];
const sameRow = (a, b) => ROW_FIELDS.every((k) => String(a[k] ?? "").trim() === String(b[k] ?? "").trim());

/** For each row, the number of the earlier row with the same medicine (0: none). */
function repeatsOf(rows) {
  return rows.map((row, i) => (row.medicineId ? rows.findIndex((r) => r.medicineId === row.medicineId) : i)).map((first, i) => (first < i ? first + 1 : 0));
}

const NO_NOTE = { text: "" };

let rowId = 0;
const nextId = () => `row-${++rowId}`;

/**
 * Removes a row, then closes up the space it left. The row is out of the
 * form's data before anything moves, so it can't be saved meanwhile. Only the
 * margin beside the space is animated, by exactly what the section shrank.
 */
function removeRowSmoothly(e, remove) {
  const row = e.currentTarget.closest("[data-row]");
  const section = row.parentElement;
  const next = row.nextElementSibling;
  const before = section.offsetHeight;
  flushSync(remove);
  // The Remove button is gone; keep keyboard focus in the section.
  section.closest("fieldset")?.querySelector("[data-add-row]")?.focus({ preventScroll: true });

  const shrank = before - section.offsetHeight;
  if (shrank <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = next ?? section.lastElementChild;
  const side = next ? "marginTop" : "marginBottom";
  // Carry on from a gap that's still closing (several quick removals).
  const from = shrank + parseFloat(getComputedStyle(el)[side]);
  el.animate([{ [side]: `${from}px` }, { [side]: "0px" }], { duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" });
}

export function PrescriptionForm({ patient, medicines, labTests, doctorId, prescriptionId, version, initialData, last }) {
  const router = useRouter();
  const saver = useDraftSaver({ id: prescriptionId, version, patientId: patient.id, doctorId });

  // Searchable pickers filter these already-loaded lists in the browser.
  const medicineItems = useMemo(
    () =>
      medicines.map((m) => ({
        value: m.id,
        label: m.strength ? `${m.name} ${m.strength}` : m.name,
        detail: [m.genericName, m.dosageForm].filter(Boolean).join(" · "),
        keywords: m.manufacturer || "",
      })),
    [medicines]
  );
  // Dosage suggestions follow the chosen medicine's form (tablet, syrup, …).
  const dosageFormById = useMemo(() => new Map(medicines.map((m) => [m.id, m.dosageForm])), [medicines]);
  const labTestItems = useMemo(
    () => labTests.map((t) => ({ value: t.id, label: t.name, detail: t.category || "" })),
    [labTests]
  );

  const [medicineRows, setMedicineRows] = useState(
    () =>
      initialData?.medicines?.map((pm) => ({
        id: nextId(),
        medicineId: pm.medicineId,
        dosage: pm.dosage,
        frequency: pm.frequency,
        duration: pm.duration,
        instructions: pm.instructions || "",
      })) || []
  );
  const [labTestRows, setLabTestRows] = useState(
    () =>
      initialData?.labTests?.map((plt) => ({
        id: nextId(),
        labTestId: plt.labTestId,
        instructions: plt.instructions || "",
      })) || []
  );

  // Rows loaded with a draft don't animate; rows added here fade in.
  const [loadedIds] = useState(() => new Set([...medicineRows, ...labTestRows].map((r) => r.id)));
  const rowClass = (row, isLast) =>
    cn(!isLast && "border-b border-border/70 pb-5", !loadedIds.has(row.id) && "animate-in fade-in-0 duration-(--motion-base)");

  // What Repeat did, or why a row couldn't be added. Shown on row `row`, where
  // the person is looking, or under the section's buttons without one.
  const [rowsNote, setRowsNote] = useState(NO_NOTE);
  const tooMany = `A prescription can have at most ${MAX_ROWS.medicines} medicines.`;

  /** The row, not its field: focusing a field would open the keyboard on phones. */
  function showRow(id) {
    const row = document.getElementById(id);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
  }
  function addMedicineRow() {
    if (medicineRows.length >= MAX_ROWS.medicines) return setRowsNote({ text: tooMany });
    const id = nextId();
    flushSync(() => {
      setRowsNote(NO_NOTE);
      setMedicineRows((rows) => [...rows, { id, medicineId: "", dosage: "", frequency: "", duration: "", instructions: "" }]);
    });
    showRow(id);
  }
  /** An exact copy below the row, with the cursor in its dosage: that's what usually changes. */
  function duplicateMedicineRow(row) {
    if (medicineRows.length >= MAX_ROWS.medicines) return setRowsNote({ text: tooMany, row: row.id });
    const copy = { ...row, id: nextId() };
    flushSync(() => {
      setRowsNote(NO_NOTE);
      setMedicineRows((rows) => rows.flatMap((r) => (r.id === row.id ? [r, copy] : [r])));
    });
    const dosage = document.getElementById(`${copy.id}-dosage`);
    dosage?.focus();
    dosage?.select();
  }
  /** Adds the last prescription's medicines below what's there; exact copies are skipped. */
  function repeatLast() {
    const missing = last.medicines.filter((m) => !medicineRows.some((r) => sameRow(r, m)));
    const added = missing.slice(0, Math.max(0, MAX_ROWS.medicines - medicineRows.length)).map((m) => ({ id: nextId(), ...m }));
    if (!added.length) return setRowsNote({ text: missing.length ? tooMany : `The medicines from ${last.date} are already here.` });
    flushSync(() => {
      setRowsNote({
        row: added[0].id,
        text:
          `${added.length} ${added.length === 1 ? "medicine" : "medicines"} added from ${last.date}. Check each one before finalising.` +
          (added.length < missing.length ? ` ${missing.length - added.length} left out: ${tooMany.charAt(0).toLowerCase()}${tooMany.slice(1)}` : ""),
      });
      setMedicineRows((rows) => [...rows, ...added]);
    });
    showRow(added[0].id);
  }
  const repeats = repeatsOf(medicineRows);
  function updateMedicineRow(id, field, value) {
    setMedicineRows((rows) => rows.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  }
  function removeMedicineRow(id) {
    setMedicineRows((rows) => rows.filter((r) => r.id !== id));
  }

  function addLabTestRow() {
    if (labTestRows.length >= MAX_ROWS.labTests) return;
    const id = nextId();
    flushSync(() => setLabTestRows((rows) => [...rows, { id, labTestId: "", instructions: "" }]));
    showRow(id);
  }
  function updateLabTestRow(id, field, value) {
    setLabTestRows((rows) => rows.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  }
  function removeLabTestRow(id) {
    setLabTestRows((rows) => rows.filter((r) => r.id !== id));
  }

  const replacing = useRef(null);
  // While saving, the fields can't be changed: the save wouldn't include it.
  const [locked, setLocked] = useState(false);
  function unlock(focused) {
    // At once, so the first field with an error can take the focus.
    flushSync(() => setLocked(false));
    if (focused?.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true });
  }

  // Runs only after every field passed its inline check. `ctx.intent` is
  // "finalized" from the Finalise button; Enter in a field saves a draft.
  async function handleSubmit(formData, ctx) {
    formData.set("intent", ctx?.intent === "finalized" ? "finalized" : "draft");
    formData.set("patientId", patient.id);
    formData.set("doctorId", doctorId);
    // Save draft pressed again after "changed in another tab": replace that version.
    if (replacing.current) formData.set("replace", replacing.current);
    formData.set("medicinesData", JSON.stringify(medicineRows.map(({ id: _id, ...row }) => row)));
    formData.set("labTestsData", JSON.stringify(labTestRows.map(({ id: _id, ...row }) => row)));
    // The draft may exist without our knowing (a lost reply): the id tells.
    formData.set("draftId", saver.id());
    const focused = document.activeElement;
    setLocked(true);
    await saver.pause();
    formData.set("known", JSON.stringify(saver.known()));
    let res;
    try {
      res = saver.exists() ? await updatePrescription(saver.id(), formData) : await createPrescription(formData);
    } catch (err) {
      unlock(focused);
      saver.resume({ lost: true });
      throw err;
    }
    // Stays pending while navigating, so a second click can't create a duplicate.
    if (res?.error) {
      if (ctx?.intent !== "finalized") replacing.current = res.conflict === "changed" ? res.version : null;
      unlock(focused);
      saver.resume();
    } else {
      saver.finish();
      toastSuccess(ctx?.intent === "finalized" ? "Prescription finalised" : "Draft saved");
      router.push(`/doctor/prescriptions/${res.prescriptionId}`);
    }
    return res;
  }

  // Finalise-only requirements, checked inline before the confirmation opens
  // (the server applies the same ones in readPrescription).
  const finalising = (ctx) => ctx?.intent === "finalized";
  // A filled row needs its medicine or test, even in a draft: it can't be
  // stored without one. Autosave leaves such a row out and says so.
  const needsChoice = (row, value, ctx, finaliseText, draftText) =>
    ctx?.intent !== "autosave" && rowFilled(row) && !value ? (finalising(ctx) ? finaliseText : draftText) : "";

  const v = initialData?.vitals;
  const [heightCm, setHeightCm] = useState(String(v?.heightCm ?? ""));
  const [weightKg, setWeightKg] = useState(String(v?.weightKg ?? ""));

  const addButton = (onClick, label) => (
    <Button type="button" variant="outline" data-add-row="" onClick={onClick} className="h-10 shrink-0 gap-1.5 rounded-full px-4 text-sm">
      <Plus className="size-4" /> {label}
    </Button>
  );
  const rowNumber = (n) => (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary" aria-hidden="true">
      {n}
    </span>
  );
  const removeButton = (onClick, label) => (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      onClick={onClick}
      aria-label={label}
      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
      <Trash2 className="size-4" />
    </Button>
  );
  const emptyState = (Icon, text) => (
    <p className="col-span-full flex items-center gap-2 py-2 text-sm text-muted-foreground">
      <Icon className="size-4 text-muted-foreground/60" strokeWidth={1.75} aria-hidden="true" />
      {text}
    </p>
  );

  return (
    <Form onSubmit={handleSubmit}>
      <div className="contents" inert={locked}>
      <AllergyNotice allergies={patient.allergies} className="mb-6" />
      <FormSection title="Vitals" description="Measured at this visit. All optional." columns={6}>
        <Field label="Height" htmlFor="heightCm">
          <MeasureInput measure="heightCm" id="heightCm" name="heightCm" placeholder="175" defaultValue={heightCm} onValueChange={setHeightCm} className={FIELD} />
        </Field>
        <Field label="Weight" htmlFor="weightKg">
          <MeasureInput measure="weightKg" id="weightKg" name="weightKg" placeholder="70" defaultValue={weightKg} onValueChange={setWeightKg} extraWarn={(w) => bmiWarning(heightCm, w)} className={FIELD} />
        </Field>
        <Field label="Blood pressure" htmlFor="bloodPressure">
          <BloodPressureInput id="bloodPressure" name="bloodPressure" defaultValue={v?.bloodPressure ?? ""} className={FIELD} />
        </Field>
        <Field label="Temperature" htmlFor="temperatureF">
          <MeasureInput measure="temperatureF" id="temperatureF" name="temperatureF" placeholder="98.6" defaultValue={v?.temperatureF ?? ""} className={FIELD} />
        </Field>
        <Field label="Pulse" htmlFor="pulseRate">
          <MeasureInput measure="pulseRate" id="pulseRate" name="pulseRate" placeholder="72" defaultValue={v?.pulseRate ?? ""} className={FIELD} />
        </Field>
        <Field label="SpO₂" htmlFor="spo2">
          <MeasureInput measure="spo2" id="spo2" name="spo2" placeholder="98" defaultValue={v?.spo2 ?? ""} className={FIELD} />
        </Field>
      </FormSection>

      <FormSection title="Clinical notes" description="What the patient reports and your assessment." columns="pair">
        <Field label="Symptoms" htmlFor="symptoms">
          <TextArea id="symptoms" name="symptoms" label="Symptoms" maxLength={LIMITS.clinical} rows={3} placeholder="e.g. Fever and cough for 3 days, sore throat" defaultValue={initialData?.symptoms ?? ""} />
        </Field>
        <Field label="Diagnosis" htmlFor="diagnosis">
          <TextArea
            id="diagnosis"
            name="diagnosis"
            label="Diagnosis"
            validate={(value, ctx) => (finalising(ctx) && !String(value ?? "").trim() ? "A diagnosis is required to finalise" : "")}
            maxLength={LIMITS.clinical}
            rows={2} placeholder="e.g. Acute upper respiratory tract infection" defaultValue={initialData?.diagnosis ?? ""} />
        </Field>
      </FormSection>

      <FormSection
        title="Medicines"
        description={medicineRows.length ? `${medicineRows.length} prescribed` : "Add each medicine with its dose and duration."}
        columns={1}
        aside={
          <div className="flex flex-col items-end gap-2 lg:items-start">
            {addButton(addMedicineRow, "Add medicine")}
            {last && (
              <Button type="button" variant="ghost" onClick={repeatLast} aria-label={`Repeat medicines from ${last.date}`} className="h-10 gap-1.5 rounded-full px-4 text-sm">
                <History className="size-4" aria-hidden="true" /> Repeat {last.date}
              </Button>
            )}
            <span role="status" className="sr-only">{rowsNote.text}</span>
            {rowsNote.text && !rowsNote.row ? (
              <p aria-hidden="true" className="max-w-40 text-right text-sm text-muted-foreground lg:text-left">{rowsNote.text}</p>
            ) : null}
          </div>
        }>
        {medicineRows.length === 0 && emptyState(Pill, "No medicines added yet")}
        {medicineRows.map((row, index) => (
          <div key={row.id} id={row.id} data-row="" role="group" aria-label={`Medicine ${index + 1}`} tabIndex={-1} className={cn("outline-none", rowClass(row, index === medicineRows.length - 1))}>
            {rowsNote.row === row.id && (
              <p aria-hidden="true" className="mb-3 rounded-md bg-muted px-3 py-2 text-sm text-foreground">{rowsNote.text}</p>
            )}
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                {rowNumber(index + 1)}
                <span className="text-sm font-medium text-foreground">Medicine {index + 1}</span>
                {repeats[index] ? <span className="text-xs font-medium text-warning-strong">Same medicine as row {repeats[index]}</span> : null}
              </div>
              <div className="flex shrink-0 items-center">
                <Button type="button" variant="ghost" size="icon-lg" onClick={() => duplicateMedicineRow(row)} aria-label={`Duplicate medicine ${index + 1}`} title="Duplicate" className="text-muted-foreground hover:text-foreground">
                  <Copy className="size-4" />
                </Button>
                {removeButton((e) => removeRowSmoothly(e, () => removeMedicineRow(row.id)), `Remove medicine ${index + 1}`)}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
              <Field label="Medicine" htmlFor={`${row.id}-medicine`} name={`medicines.${index}.medicineId`} className="sm:col-span-6 xl:col-span-2">
                <Combobox
                  id={`${row.id}-medicine`}
                  name={`medicines.${index}.medicineId`}
                  validate={(value, ctx) => needsChoice(row, value, ctx, "Choose a medicine", UNFINISHED_ROW.medicine)}
                  items={medicineItems}
                  value={row.medicineId}
                  onValueChange={(v) => updateMedicineRow(row.id, "medicineId", v)}
                  placeholder="Search medicine by brand or generic name"
                  emptyText="No medicines match"
                />
              </Field>
              <Field label="Dosage" htmlFor={`${row.id}-dosage`} name={`medicines.${index}.dosage`} className="sm:col-span-2 xl:col-span-1">
                <SuggestInput id={`${row.id}-dosage`} name={`medicines.${index}.dosage`} validate={(value, ctx) => (finalising(ctx) && rowFilled(row) && !String(value ?? "").trim() ? "Dosage is required" : "")} placeholder="e.g. 1 tablet" value={row.dosage} onValueChange={(t) => updateMedicineRow(row.id, "dosage", t)} suggest={(q) => suggestDosage(q, dosageFormById.get(row.medicineId))} />
              </Field>
              <Field label="Frequency" htmlFor={`${row.id}-frequency`} name={`medicines.${index}.frequency`} className="sm:col-span-2 xl:col-span-1">
                <SuggestInput id={`${row.id}-frequency`} name={`medicines.${index}.frequency`} validate={(value, ctx) => (finalising(ctx) && rowFilled(row) && !String(value ?? "").trim() ? "Frequency is required" : "")} placeholder="e.g. bd, tds" value={row.frequency} onValueChange={(t) => updateMedicineRow(row.id, "frequency", t)} suggest={(q) => suggestFrom(FREQUENCIES, q)} />
              </Field>
              <Field label="Duration" htmlFor={`${row.id}-duration`} name={`medicines.${index}.duration`} className="sm:col-span-2 xl:col-span-1">
                <SuggestInput id={`${row.id}-duration`} name={`medicines.${index}.duration`} placeholder="e.g. 5d, 2w" value={row.duration} onValueChange={(t) => updateMedicineRow(row.id, "duration", t)} suggest={suggestDuration} />
              </Field>
              <Field label="Instructions" htmlFor={`${row.id}-notes`} name={`medicines.${index}.instructions`} className="sm:col-span-6 xl:col-span-1">
                <SuggestInput id={`${row.id}-notes`} name={`medicines.${index}.instructions`} maxLength={LIMITS.rowNote} placeholder="e.g. After meals" value={row.instructions} onValueChange={(t) => updateMedicineRow(row.id, "instructions", t)} suggest={(q) => suggestFrom(MEDICINE_INSTRUCTIONS, q)} />
              </Field>
            </div>
          </div>
        ))}
      </FormSection>

      <FormSection
        title="Lab tests"
        description={labTestRows.length >= MAX_ROWS.labTests ? `${labTestRows.length} ordered, the most a prescription can have.` : labTestRows.length ? `${labTestRows.length} ordered` : "Order investigations if needed."}
        columns={1}
        aside={addButton(addLabTestRow, "Add test")}>
        {labTestRows.length === 0 && emptyState(FlaskConical, "No lab tests ordered")}
        {labTestRows.map((row, index) => (
          <div key={row.id} id={row.id} data-row="" role="group" aria-label={`Lab test ${index + 1}`} tabIndex={-1} className={cn("flex items-start gap-3 outline-none", rowClass(row, index === labTestRows.length - 1))}>
            <div className="pt-8 md:pt-[2.15rem]">{rowNumber(index + 1)}</div>
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Test" htmlFor={`${row.id}-test`} name={`labTests.${index}.labTestId`}>
                <Combobox
                  id={`${row.id}-test`}
                  name={`labTests.${index}.labTestId`}
                  validate={(value, ctx) => needsChoice(row, value, ctx, "Choose a test", UNFINISHED_ROW.labTest)}
                  items={labTestItems}
                  value={row.labTestId}
                  onValueChange={(v) => updateLabTestRow(row.id, "labTestId", v)}
                  placeholder="Search test"
                  emptyText="No tests match"
                />
              </Field>
              <Field label="Instructions" htmlFor={`${row.id}-test-notes`} name={`labTests.${index}.instructions`}>
                <SuggestInput id={`${row.id}-test-notes`} name={`labTests.${index}.instructions`} maxLength={LIMITS.rowNote} placeholder="e.g. Fasting" value={row.instructions} onValueChange={(t) => updateLabTestRow(row.id, "instructions", t)} suggest={(q) => suggestFrom(LAB_INSTRUCTIONS, q)} />
              </Field>
            </div>
            <div className="pt-7">{removeButton((e) => removeRowSmoothly(e, () => removeLabTestRow(row.id)), `Remove lab test ${index + 1}`)}</div>
          </div>
        ))}
      </FormSection>

      <FormSection title="Advice & follow-up" description="Printed at the bottom of the prescription." columns={1}>
        <Field label="Advice" htmlFor="advice">
          <TextArea id="advice" name="advice" label="Advice" maxLength={LIMITS.clinical} rows={3} placeholder="e.g. Rest, plenty of fluids, follow up in 5 days" defaultValue={initialData?.advice ?? ""} />
          <QuickChips targetId="advice" chips={ADVICE_CHIPS} />
        </Field>
      </FormSection>

      </div>

      <DraftAutosave saver={saver} medicineRows={medicineRows} labTestRows={labTestRows} />
      <FormStatus
        action={(result) =>
          result?.conflict === "changed" ? (
            // A new tab, so nothing on this page is lost.
            <a href={editPath(saver.id())} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2 max-md:-my-3 max-md:py-3">
              Open the latest version
            </a>
          ) : null
        }
      />
      <PrescriptionActions
        saver={saver}
        summary={
          <FinaliseSummary
            patient={patient}
            medicines={medicineRows.filter(rowFilled).map((r) => ({ ...r, name: medicineItems.find((m) => m.value === r.medicineId)?.label }))}
            labTests={labTestRows.filter(rowFilled).map((r) => ({ ...r, name: labTestItems.find((t) => t.value === r.labTestId)?.label }))}
          />
        }
      />
    </Form>
  );
}

/**
 * Save draft / Finalise. Finalise first runs every inline check with the
 * finalise-only rules (diagnosis, complete medicine rows) and opens the
 * confirmation only when they pass, so problems are shown on the exact cells.
 */
function PrescriptionActions({ saver, summary }) {
  const router = useRouter();
  const form = useFormContext();
  const [discardOpen, setDiscardOpen] = useState(false);
  const stored = useSyncExternalStore(saver.subscribe, saver.exists, saver.exists);

  async function discard() {
    await saver.pause();
    let res;
    try {
      res = await discardDraft(saver.id(), { leaving: true });
    } catch (err) {
      saver.resume();
      throw err;
    }
    if (res?.error) saver.resume();
    else {
      saver.finish();
      router.push("/doctor/drafts");
    }
    return res;
  }

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [intent, setIntent] = useState("draft");
  const pending = form.pending;

  // Ctrl+S / Cmd+S: save the draft and stay here (the button goes to the draft's page).
  const { validate } = form;
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || (e.code !== "KeyS" && e.key?.toLowerCase() !== "s")) return;
      e.preventDefault(); // never the browser's "Save page"
      if (e.repeat || pending || document.querySelector("[role=dialog]:not([data-closed]):not([data-base-ui-toast]),[role=alertdialog]:not([data-closed])")) return;
      if (validate({ intent: "draft" })) saver.save();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [validate, pending, saver]);

  return (
    <>
      <span role="status" className="sr-only">{pending ? (intent === "draft" ? "Saving draft…" : "Finalising…") : ""}</span>
      {/* On phones: status on top, the two buttons side by side below it. */}
      <FormActions sticky="always" className="flex-row flex-wrap sm:flex-nowrap">
        {/* Fixed height, so nothing moves when Discard appears after the first save. */}
        <div className="flex min-h-11 w-full min-w-0 items-center justify-between gap-2 sm:mr-auto sm:w-auto">
          <DraftStatus saver={saver} />
          {stored && (
            <Button type="button" variant="ghost" disabled={pending} onClick={() => setDiscardOpen(true)} className="h-11 gap-1.5 px-3 text-destructive hover:bg-destructive/10 hover:text-destructive">
              <Trash2 className="size-4" aria-hidden="true" /> Discard
            </Button>
          )}
        </div>
        <Button type="submit" variant="outline" loading={pending && intent === "draft"} disabled={pending} onClick={() => setIntent("draft")} className="h-11 flex-1 px-5 sm:flex-none">
          Save draft
        </Button>
        <Button
          type="button"
          loading={pending && intent === "finalized"}
          disabled={pending}
          onClick={() => {
            if (form.validate({ intent: "finalized" })) setConfirmOpen(true);
          }}
          className="h-11 flex-[2] gap-2 px-4 sm:flex-none sm:px-6">
          <CheckCircle className="size-4" />
          Finalise prescription
        </Button>
      </FormActions>

      <ConfirmDeleteDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        verb="Discard"
        name="this draft"
        note="Everything entered in this draft is deleted permanently."
        action={discard}
        successMessage="Draft discarded"
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="flex flex-col overflow-hidden data-[size=default]:sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Finalise this prescription?</AlertDialogTitle>
            <AlertDialogDescription>
              Once finalised it can&apos;t be edited. It gets a verification QR code and becomes visible to the
              patient.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {summary}
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 md:min-h-9">Keep editing</AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11 md:min-h-9"
              onClick={() => {
                setConfirmOpen(false);
                setIntent("finalized");
                form.submit({ intent: "finalized" });
              }}>
              Finalise
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}