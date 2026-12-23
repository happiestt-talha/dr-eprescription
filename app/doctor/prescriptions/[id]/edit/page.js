import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentDoctor } from "@/lib/auth-guards";
import { PrescriptionForm } from "@/components/prescriptions/prescription-form";
import { DRAFT_CONTENT_SELECT, draftVersion } from "@/lib/prescriptions";
import { serialize } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { FormPage } from "@/components/ui/form-layout";
import { formatAge } from "@/lib/datetime";
import { PATIENT_HEADER_SELECT, lastMedicines, prescriptionCatalogs } from "@/lib/lists";
import { isUuid } from "@/lib/rules";

export default async function EditPrescriptionPage({ params }) {
  const [{ id }, doctor] = await Promise.all([params, getCurrentDoctor()]);
  if (!doctor) return null; // layout shows the "profile not set up" message
  if (!isUuid(id)) notFound();

  // Scoped to the signed-in doctor: other doctors' prescriptions 404.
  // The draft and the pickers load together (one round trip).
  const [rx, { medicines, labTests }, last] = await Promise.all([
    prisma.prescription.findFirst({
      where: { id, doctorId: doctor.id },
      select: {
        id: true,
        status: true,
        prescriptionCode: true,
        patientId: true,
        ...DRAFT_CONTENT_SELECT,
        patient: { select: { ...PATIENT_HEADER_SELECT, allergies: true } },
        doctor: { select: { fullName: true } },
      },
    }),
    prescriptionCatalogs(),
    lastMedicines(doctor.id, { prescriptions: { some: { id, doctorId: doctor.id } } }),
  ]);

  if (!rx) notFound();
  if (rx.status === "finalized") redirect(`/doctor/prescriptions/${id}`);

  return (
    <FormPage>
      <Breadcrumbs
        segments={[
          { label: "Patients", href: "/doctor/patients" },
          { label: rx.patient.fullName, href: `/doctor/patients/${rx.patientId}` },
          { label: rx.prescriptionCode || "Edit draft" },
        ]}
      />
      <PageHeader
        title="Edit draft prescription"
        description={`${rx.patient.fullName} · ${rx.patient.patientCode} · ${formatAge(rx.patient)} · Dr. ${rx.doctor.fullName}`}
      />
      <PrescriptionForm
        patient={{ id: rx.patientId, name: rx.patient.fullName, code: rx.patient.patientCode, allergies: rx.patient.allergies }}
        medicines={medicines}
        labTests={labTests}
        last={last}
        prescriptionId={rx.id}
        doctorId={doctor.id}
        version={draftVersion(rx)}
        initialData={serialize({ symptoms: rx.symptoms, diagnosis: rx.diagnosis, advice: rx.advice, vitals: rx.vitals, medicines: rx.medicines, labTests: rx.labTests })}
      />
    </FormPage>
  );
}