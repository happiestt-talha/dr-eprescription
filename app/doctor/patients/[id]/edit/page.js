import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentDoctor } from "@/lib/auth-guards";
import { PatientForm } from "@/components/patients/patient-form";
import { serialize } from "@/lib/utils";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { FormPage } from "@/components/ui/form-layout";

export default async function EditPatientPage({ params }) {
  const { id } = await params;
  const [doctor, patient] = await Promise.all([getCurrentDoctor(), prisma.patient.findUnique({ where: { id } })]);
  if (!doctor) return null; // layout shows the "No doctor profile" message
  if (!patient) notFound();

  return (
    <FormPage
      title="Edit patient"
      description={`${patient.fullName} · ${patient.patientCode}`}
      top={
        <Breadcrumbs
          segments={[
            { label: "Patients", href: "/doctor/patients" },
            { label: patient.fullName, href: `/doctor/patients/${patient.id}` },
            { label: "Edit" },
          ]}
        />
      }>
      <PatientForm mode="edit" patientId={patient.id} initialValues={serialize(patient)} redirectBase="/doctor/patients" />
    </FormPage>
  );
}
