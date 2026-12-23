"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth-guards";
import { nextPrescriptionCode, withUniqueRetry } from "@/lib/codes";
import { ActionError, safely } from "@/lib/action-errors";
import { DRAFT_CONTENT_SELECT, TX, draftVersion, knownVersions, readPrescription, writeChildren } from "@/lib/prescriptions";
import { verifyPath } from "@/lib/verify";
import { id } from "@/lib/validate";
import { revalidatePath } from "next/cache";

/**
 * The signed-in doctor. The role check and the profile lookup run together
 * (each round trip is slow); nothing is returned unless the role check
 * passes, because Promise.all rejects first.
 */
async function requireDoctor() {
  const userId = (await auth())?.user?.id;
  const [session, doctor] = await Promise.all([
    requireRole("doctor"),
    userId ? prisma.doctor.findUnique({ where: { userId } }) : null,
  ]);
  if (!doctor) throw new ActionError("Your doctor profile isn't set up. Please contact an administrator.");
  return { session, doctor };
}

/** On a shared computer, another doctor may have signed in since the form was opened. */
function requireSameDoctor(formData, doctor) {
  if (formData.get("doctorId") !== doctor.id) {
    throw new ActionError("Not saved: a different doctor is signed in now. In another tab, sign in as the doctor named on this page, then try again.");
  }
}

/**
 * `draftId` (optional) is the id autosave uses for this form. If a save with
 * it already arrived, that draft is updated instead of creating a second one.
 */
export async function createPrescription(formData) {
  return safely(async () => {
    const { session, doctor } = await requireDoctor();
    requireSameDoctor(formData, doctor);
    const patientId = id(formData.get("patientId"), "Patient");
    const draftId = formData.get("draftId") ? id(formData.get("draftId"), "Prescription") : undefined;
    const [input, patient, existing] = await Promise.all([
      readPrescription(formData),
      prisma.patient.findUnique({ where: { id: patientId }, select: { id: true } }),
      draftId ? prisma.prescription.findUnique({ where: { id: draftId }, select: { id: true } }) : null,
    ]);
    if (!patient) throw new ActionError("Patient not found");
    // updatePrescription repeats the ownership and draft checks.
    if (existing) return updatePrescription(draftId, formData);

    let prescription;
    try {
      prescription = await withUniqueRetry(
        () =>
          prisma.$transaction(async (tx) => {
            const prescriptionCode = await nextPrescriptionCode(tx);
            const finalized = input.intent === "finalized";
            const rx = await tx.prescription.create({
              data: {
                ...(draftId ? { id: draftId } : {}),
                prescriptionCode,
                patientId,
                doctorId: doctor.id,
                ...input.fields,
                status: input.intent,
                ...(finalized ? { qrCodeUrl: verifyPath(prescriptionCode) } : {}),
              },
            });
            if (finalized) {
              await tx.prescription.update({ where: { id: rx.id }, data: { pdfUrl: `/api/prescriptions/${rx.id}/pdf` } });
            }
            await writeChildren(tx, rx.id, input);
            await tx.auditLog.create({
              data: {
                userId: session.user.id,
                action: finalized ? "finalized_prescription" : "saved_draft_prescription",
                entityType: "prescription",
                entityId: rx.id,
                details: { patientId, prescriptionCode },
              },
            });
            return rx;
          }, TX),
        "prescriptionCode"
      );
    } catch (err) {
      // A slow first autosave created the draft after the lookup above.
      if (draftId && err?.code === "P2002" && (await prisma.prescription.count({ where: { id: draftId } }))) {
        return updatePrescription(draftId, formData);
      }
      throw err;
    }

    revalidatePath(`/doctor/patients/${patientId}`);
    revalidatePath(`/doctor/prescriptions/${prescription.id}`);
    revalidatePath("/doctor/drafts");
    return { success: true, prescriptionId: prescription.id };
  });
}

/**
 * Refuses to save over content this form has never seen (another tab or
 * device saved it). A draft save may insist by sending the version it was
 * refused for as `replace`; finalising may not, because it can't be undone.
 */
export async function updatePrescription(prescriptionId, formData) {
  return safely(async () => {
    const { session, doctor } = await requireDoctor();
    requireSameDoctor(formData, doctor);
    const rx = await prisma.prescription.findUnique({ where: { id: id(prescriptionId, "Prescription") } });
    if (!rx || rx.doctorId !== doctor.id) throw new ActionError("Prescription not found");
    if (rx.status === "finalized") {
      throw new ActionError("Finalised prescriptions can't be edited");
    }

    const [input, known] = await Promise.all([readPrescription(formData), knownVersions(formData)]);
    const finalized = input.intent === "finalized";

    await prisma.$transaction(async (tx) => {
      // Lock the row first, then read: see readForAutosave in lib/prescriptions.js.
      await tx.$queryRaw`SELECT 1 FROM prescriptions WHERE id = ${rx.id} FOR UPDATE`;
      const stored = await tx.prescription.findUnique({ where: { id: rx.id }, select: { status: true, ...DRAFT_CONTENT_SELECT } });
      if (stored?.status === "draft") {
        const version = draftVersion(stored);
        const insisted = !finalized && formData.get("replace") === version;
        if (!insisted && ![draftVersion(input), ...known].includes(version)) {
          throw new ActionError(
            finalized
              ? "Not finalised: this draft was changed in another tab or device. Open the latest version and finalise it there."
              : "Not saved: this draft was changed in another tab or device. To replace those changes with what's on this page, press Save draft again.",
            { conflict: "changed", version }
          );
        }
      }

      // Re-check inside the transaction: another tab may have finalized it meanwhile.
      const { count } = await tx.prescription.updateMany({
        where: { id: rx.id, doctorId: doctor.id, status: "draft" },
        data: {
          ...input.fields,
          status: input.intent,
          ...(finalized
            ? {
                // The prescription is issued when it's finalized, not when the draft was started.
                visitDate: new Date(),
                qrCodeUrl: verifyPath(rx.prescriptionCode),
                pdfUrl: `/api/prescriptions/${rx.id}/pdf`,
              }
            : {}),
        },
      });
      if (count === 0) throw new ActionError("This prescription was finalised in another tab or session and can no longer be edited");

      // Simplest correct approach for an edit: clear and recreate the child
      // rows rather than diffing them.
      await tx.vitals.deleteMany({ where: { prescriptionId: rx.id } });
      await tx.prescriptionMedicine.deleteMany({ where: { prescriptionId: rx.id } });
      await tx.prescriptionLabTest.deleteMany({ where: { prescriptionId: rx.id } });
      await writeChildren(tx, rx.id, input);

      await tx.auditLog.create({
        data: {
          userId: session.user.id,
          action: finalized ? "finalized_prescription" : "updated_draft_prescription",
          entityType: "prescription",
          entityId: rx.id,
        },
      });
    }, TX);

    revalidatePath(`/doctor/prescriptions/${rx.id}`);
    revalidatePath("/doctor/drafts");
    return { success: true, prescriptionId: rx.id };
  });
}

/**
 * Permanently deletes one of the doctor's own drafts. A finalised
 * prescription can't be deleted. `leaving`: the caller goes to another page,
 * so the current one (the draft itself) isn't refreshed into a "not found".
 */
export async function discardDraft(prescriptionId, { leaving = false } = {}) {
  return safely(async () => {
    const { session, doctor } = await requireDoctor();
    const rxId = id(prescriptionId, "Prescription");
    const patientId = await prisma.$transaction(async (tx) => {
      // Lock the row, so it can't be finalised between the check and the delete.
      await tx.$queryRaw`SELECT 1 FROM prescriptions WHERE id = ${rxId} FOR UPDATE`;
      const rx = await tx.prescription.findUnique({
        where: { id: rxId },
        select: { doctorId: true, status: true, patientId: true, prescriptionCode: true },
      });
      if (!rx || rx.doctorId !== doctor.id) throw new ActionError("This draft no longer exists");
      if (rx.status !== "draft") throw new ActionError("Finalised prescriptions can't be deleted");

      await tx.vitals.deleteMany({ where: { prescriptionId: rxId } });
      await tx.prescriptionMedicine.deleteMany({ where: { prescriptionId: rxId } });
      await tx.prescriptionLabTest.deleteMany({ where: { prescriptionId: rxId } });
      const { count } = await tx.prescription.deleteMany({ where: { id: rxId, doctorId: doctor.id, status: "draft" } });
      if (count === 0) throw new ActionError("This draft no longer exists");
      await tx.auditLog.create({
        data: {
          userId: session.user.id,
          action: "discarded_draft_prescription",
          entityType: "prescription",
          entityId: rxId,
          details: { patientId: rx.patientId, prescriptionCode: rx.prescriptionCode },
        },
      });
      return rx.patientId;
    }, TX);

    if (!leaving) {
      revalidatePath("/doctor/drafts");
      revalidatePath(`/doctor/patients/${patientId}`);
    }
    return { success: true };
  });
}
