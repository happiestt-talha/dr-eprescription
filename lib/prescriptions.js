import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { ActionError } from "@/lib/action-errors";
import { nextPrescriptionCode, withUniqueRetry } from "@/lib/codes";
import { createReader, jsonRows } from "@/lib/validate";
import { LIMITS, MAX_ROWS, UNFINISHED_ROW, isUuid } from "@/lib/rules";

// Reading and writing prescriptions, shared by the server actions
// (lib/actions/prescriptions.js) and the autosave route
// (app/api/prescriptions/[id]/draft). Server only.

export const TX = { maxWait: 10000, timeout: 30000 };

const DRAFT_ACTIONS = ["saved_draft_prescription", "updated_draft_prescription"];

/**
 * Validate and coerce everything the prescription form sends, reporting every
 * problem at once. Row errors are keyed by the row's position in the form,
 * e.g. "medicines.2.dosage", so the exact cell is highlighted.
 *
 * `source` is FormData, or a plain object from autosave. A row with details
 * but no medicine or test chosen can't be stored: a manual save asks for it,
 * while autosave leaves the row out (its status line says so). `autosave`
 * always reads as a draft, whatever was sent.
 */
export async function readPrescription(source, { autosave = false } = {}) {
  const r = createReader(source);
  const intent = !autosave && r.raw("intent") === "finalized" ? "finalized" : "draft";
  const symptoms = r.text("symptoms", { label: "Symptoms", max: LIMITS.clinical, multiline: true });
  const diagnosis = r.text("diagnosis", { label: "Diagnosis", max: LIMITS.clinical, multiline: true });
  const advice = r.text("advice", { label: "Advice", max: LIMITS.clinical, multiline: true });

  const vitals = {
    heightCm: r.measure("heightCm", { measure: "heightCm" }),
    weightKg: r.measure("weightKg", { measure: "weightKg" }),
    bloodPressure: r.bloodPressure("bloodPressure"),
    temperatureF: r.measure("temperatureF", { measure: "temperatureF" }),
    pulseRate: r.measure("pulseRate", { measure: "pulseRate" }),
    spo2: r.measure("spo2", { measure: "spo2" }),
  };
  const hasVitals = Object.values(vitals).some((v) => v !== null);

  // Fully empty rows are ignored; partly filled ones must be completed to finalize.
  const medicineRows = jsonRows(source, "medicinesData", {
    label: "Medicines",
    maxRows: MAX_ROWS.medicines,
    fields: ["medicineId", "dosage", "frequency", "duration", "instructions"],
    maxLen: { medicineId: 36, dosage: LIMITS.rowText, frequency: LIMITS.rowText, duration: LIMITS.rowText, instructions: LIMITS.rowNote },
    reader: r,
    prefix: "medicines",
  })
    .map((row, index) => ({ ...row, index }))
    .filter((m) => m.medicineId || m.dosage || m.frequency || m.duration || m.instructions);
  const labTestRows = jsonRows(source, "labTestsData", {
    label: "Lab tests",
    maxRows: MAX_ROWS.labTests,
    fields: ["labTestId", "instructions"],
    maxLen: { labTestId: 36, instructions: LIMITS.rowNote },
    reader: r,
    prefix: "labTests",
  })
    .map((row, index) => ({ ...row, index }))
    .filter((t) => t.labTestId || t.instructions);

  for (const m of medicineRows) if (m.medicineId && !isUuid(m.medicineId)) r.fail(`medicines.${m.index}.medicineId`, "Pick the medicine again");
  for (const t of labTestRows) if (t.labTestId && !isUuid(t.labTestId)) r.fail(`labTests.${t.index}.labTestId`, "Pick the test again");

  if (intent === "finalized") {
    if (!diagnosis && !r.has("diagnosis")) r.fail("diagnosis", "A diagnosis is required to finalise");
    for (const m of medicineRows) {
      if (!m.medicineId) r.fail(`medicines.${m.index}.medicineId`, "Choose a medicine");
      if (!m.dosage) r.fail(`medicines.${m.index}.dosage`, "Dosage is required");
      if (!m.frequency) r.fail(`medicines.${m.index}.frequency`, "Frequency is required");
    }
    for (const t of labTestRows) if (!t.labTestId) r.fail(`labTests.${t.index}.labTestId`, "Choose a test");
  } else if (!autosave) {
    for (const m of medicineRows) if (!m.medicineId) r.fail(`medicines.${m.index}.medicineId`, UNFINISHED_ROW.medicine);
    for (const t of labTestRows) if (!t.labTestId) r.fail(`labTests.${t.index}.labTestId`, UNFINISHED_ROW.labTest);
  }
  r.done();

  const input = {
    intent,
    fields: { symptoms, diagnosis, advice },
    vitals: hasVitals ? vitals : null,
    medicines: medicineRows
      .filter((m) => m.medicineId)
      .map((m) => ({
        medicineId: m.medicineId,
        dosage: m.dosage,
        frequency: m.frequency,
        duration: m.duration,
        instructions: m.instructions || null,
      })),
    labTests: labTestRows
      .filter((t) => t.labTestId)
      .map((t) => ({ labTestId: t.labTestId, instructions: t.instructions || null })),
  };
  // Autosave checks the catalogue itself, only when the rows changed.
  if (!autosave) await checkCatalogue(prisma, input);
  return input;
}

/** Every chosen medicine and test must still exist. */
async function checkCatalogue(db, { medicines = [], labTests = [] }) {
  const medicineIds = [...new Set(medicines.map((m) => m.medicineId))];
  const labTestIds = [...new Set(labTests.map((t) => t.labTestId))];
  const [knownMeds, knownTests] = await Promise.all([
    medicineIds.length ? db.medicine.count({ where: { id: { in: medicineIds } } }) : 0,
    labTestIds.length ? db.labTest.count({ where: { id: { in: labTestIds } } }) : 0,
  ]);
  if (knownMeds !== medicineIds.length) throw new ActionError("A selected medicine no longer exists. Please pick it again.");
  if (knownTests !== labTestIds.length) throw new ActionError("A selected lab test no longer exists. Please pick it again.");
}

export async function writeChildren(tx, prescriptionId, { vitals, medicines, labTests }) {
  if (vitals) await tx.vitals.create({ data: { prescriptionId, ...vitals } });
  if (medicines.length) {
    await tx.prescriptionMedicine.createMany({ data: medicines.map((m) => ({ ...m, prescriptionId })) });
  }
  if (labTests.length) {
    await tx.prescriptionLabTest.createMany({ data: labTests.map((t) => ({ ...t, prescriptionId })) });
  }
}

/** What draftVersion() needs from a stored prescription. */
export const DRAFT_CONTENT_SELECT = {
  symptoms: true,
  diagnosis: true,
  advice: true,
  vitals: { select: { heightCm: true, weightKg: true, bloodPressure: true, temperatureF: true, pulseRate: true, spo2: true } },
  medicines: { select: { medicineId: true, dosage: true, frequency: true, duration: true, instructions: true } },
  labTests: { select: { labTestId: true, instructions: true } },
};

const number = (v) => (v === null || v === undefined ? null : Number(v));

// One canonical form for stored rows and for form input, so they compare
// equal. Rows are sorted because the database doesn't keep their order.
function canonical({ vitals, medicines, labTests, ...rest }) {
  const f = rest.fields ?? rest;
  const v = vitals && [
    number(vitals.heightCm),
    number(vitals.weightKg),
    vitals.bloodPressure || null,
    number(vitals.temperatureF),
    number(vitals.pulseRate),
    number(vitals.spo2),
  ];
  return {
    fields: JSON.stringify([f.symptoms || null, f.diagnosis || null, f.advice || null]),
    vitals: JSON.stringify(v && v.some((x) => x !== null) ? v : null),
    medicines: JSON.stringify(medicines.map((m) => JSON.stringify([m.medicineId, m.dosage || "", m.frequency || "", m.duration || "", m.instructions || ""])).sort()),
    labTests: JSON.stringify(labTests.map((t) => JSON.stringify([t.labTestId, t.instructions || ""])).sort()),
  };
}

/**
 * A fingerprint of a draft's content. An autosave says which version it
 * started from, so one tab can't overwrite what another has saved since.
 */
export function draftVersion(content) {
  const { fields, vitals, medicines, labTests } = canonical(content);
  return createHash("sha256").update([fields, vitals, medicines, labTests].join("\n")).digest("hex").slice(0, 32);
}

const MAX_SENT = 10; // as in lib/draft-saver.js
const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

/** Versions of saves the browser sent earlier but got no answer for. */
export async function versionsOf(sent) {
  if (!Array.isArray(sent)) return [];
  const versions = await Promise.all(
    sent.slice(0, MAX_SENT).filter(isObject).map((data) => readPrescription(data, { autosave: true }).then(draftVersion, () => null))
  );
  return versions.filter(Boolean);
}

/**
 * The versions a manual save may build on: what the form last saw, and what it
 * sent without an answer. From the form's "known" field (saver.known()).
 */
export async function knownVersions(formData) {
  let known;
  try {
    known = JSON.parse(String(formData.get("known") ?? ""));
  } catch {
    known = null;
  }
  const base = typeof known?.base === "string" ? [known.base] : [];
  return [...base, ...(await versionsOf(known?.sent))];
}

/** Thrown when an autosave must stop: "changed", "finalized", "discarded" or "account". */
export class DraftConflict extends Error {
  constructor(reason) {
    super(`Draft conflict: ${reason}`);
    this.reason = reason;
  }
}

/**
 * Everything autosave needs to know, in one query: every trip to the database
 * is slow, and this runs every few seconds. `audited`: does this doctor's
 * editing session (30 minutes) already have an entry?
 *
 * The caller must lock the row first, in a separate statement. A single
 * "SELECT … FOR UPDATE" that waited for another save would return the new
 * prescription row with the old medicines.
 */
async function readForAutosave(tx, id, userId) {
  const [rx] = await tx.$queryRaw`
    SELECT p."doctorId", p."patientId", p.status::text AS status, p.symptoms, p.diagnosis, p.advice,
      (SELECT row_to_json(v) FROM vitals v WHERE v."prescriptionId" = p.id) AS vitals,
      (SELECT coalesce(json_agg(m), '[]') FROM prescription_medicines m WHERE m."prescriptionId" = p.id) AS medicines,
      (SELECT coalesce(json_agg(t), '[]') FROM prescription_lab_tests t WHERE t."prescriptionId" = p.id) AS "labTests",
      EXISTS (
        SELECT 1 FROM audit_logs a
        WHERE a."userId" = ${userId} AND a."entityType" = 'prescription' AND a."entityId" = p.id
          AND a.action = ANY(${DRAFT_ACTIONS})
          AND a."createdAt" >= (now() AT TIME ZONE 'utc') - interval '30 minutes'
      ) AS audited
    FROM prescriptions p WHERE p.id = ${id}`;
  return rx ?? null;
}

/**
 * Autosave: stores the draft exactly as `input`, or throws DraftConflict.
 * It never sets a status and never touches a finalised prescription.
 *
 * `base` is the version the browser last saw (null: never saved). `sent` are
 * versions the browser sent without hearing back; finding one of those stored
 * means our own save arrived and only its reply was lost.
 */
export async function autosaveDraft({ id, doctorId, userId, patientId, input, base, sent = [] }) {
  const version = draftVersion(input);
  const run = () =>
    prisma.$transaction(async (tx) => {
      // Lock the row, so a save and a finalise can't interleave.
      await tx.$queryRaw`SELECT 1 FROM prescriptions WHERE id = ${id} FOR UPDATE`;
      const rx = await readForAutosave(tx, id, userId);

      let action = "updated_draft_prescription";
      let details = { autosave: true };
      if (!rx) {
        if (base) throw new DraftConflict("discarded");
        const patient = await tx.patient.findUnique({ where: { id: patientId }, select: { id: true } });
        if (!patient) throw new ActionError("Patient not found");
        await checkCatalogue(tx, input);
        const prescriptionCode = await nextPrescriptionCode(tx);
        await tx.prescription.create({ data: { id, prescriptionCode, patientId, doctorId, ...input.fields, status: "draft" } });
        await writeChildren(tx, id, input);
        action = "saved_draft_prescription";
        details = { patientId, prescriptionCode, autosave: true };
      } else {
        if (rx.doctorId !== doctorId || rx.patientId !== patientId) throw new ActionError("Prescription not found");
        if (rx.status !== "draft") throw new DraftConflict("finalized");
        const stored = draftVersion(rx);
        if (stored === version) return;
        if (stored !== base && !sent.includes(stored)) throw new DraftConflict("changed");

        const before = canonical(rx);
        const after = canonical(input);
        if (before.fields !== after.fields) {
          const { count } = await tx.prescription.updateMany({ where: { id, doctorId, status: "draft" }, data: input.fields });
          if (count === 0) throw new DraftConflict("finalized");
        }
        const changed = {
          vitals: before.vitals !== after.vitals,
          medicines: before.medicines !== after.medicines,
          labTests: before.labTests !== after.labTests,
        };
        await checkCatalogue(tx, { medicines: changed.medicines ? input.medicines : [], labTests: changed.labTests ? input.labTests : [] });
        if (changed.vitals) await tx.vitals.deleteMany({ where: { prescriptionId: id } });
        if (changed.medicines) await tx.prescriptionMedicine.deleteMany({ where: { prescriptionId: id } });
        if (changed.labTests) await tx.prescriptionLabTest.deleteMany({ where: { prescriptionId: id } });
        await writeChildren(tx, id, {
          vitals: changed.vitals ? input.vitals : null,
          medicines: changed.medicines ? input.medicines : [],
          labTests: changed.labTests ? input.labTests : [],
        });
      }

      // One entry per editing session, not one every few seconds.
      if (!rx?.audited) await tx.auditLog.create({ data: { userId, action, entityType: "prescription", entityId: id, details } });
    }, TX);

  // Two first saves of the same draft can race: the loser runs again and finds it.
  await withUniqueRetry(() => withUniqueRetry(run, "prescriptionCode"), "id");
  return version;
}
