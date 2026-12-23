import { LinkButton } from "@/components/ui/link-button";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { PatientsList } from "@/components/lists/patients-list";
import { Plus } from "lucide-react";
import { listStateFrom } from "@/lib/list-state";
import { patientRows } from "@/lib/lists";
import { getCurrentDoctor } from "@/lib/auth-guards";

export default async function DoctorPatientsPage({ searchParams }) {
  const params = await searchParams;
  // Every patient A–Z, searched and paged in the browser (server paging only
  // for very large clinics, see lib/lists.js).
  const initial = listStateFrom(params, ["gender"]);
  const [doctor, list] = await Promise.all([getCurrentDoctor(), patientRows({ q: initial.q, page: initial.page, sort: initial.sort })]);
  if (!doctor) return null; // layout shows the "No doctor profile" message

  return (
    <PageShell>
      <PageHeader
        title="Patients"
        description="Find a patient to see their history or start a prescription."
        actions={
          <LinkButton href="/doctor/patients/new" size="touch">
            <Plus strokeWidth={1.75} />
            Register patient
          </LinkButton>
        }
      />

      <PatientsList rows={list.rows} server={list.server} portal="doctor" basePath="/doctor/patients" initial={initial} />
    </PageShell>
  );
}