import { LinkButton } from "@/components/ui/link-button";
import { Plus } from "lucide-react";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { DoctorsList } from "@/components/lists/doctors-list";
import { doctorRows } from "@/lib/lists";
import { listStateFrom } from "@/lib/list-state";

export default async function DoctorsPage({ searchParams }) {
  const params = await searchParams;
  const initial = listStateFrom(params, ["status"]);
  const { rows, server } = await doctorRows({ q: initial.q, page: initial.page, sort: initial.sort });

  return (
    <PageShell>
      <PageHeader
        title="Doctors"
        description="Doctor accounts, PMDC numbers and clinic details."
        actions={
          <LinkButton href="/admin/doctors/new" size="touch">
            <Plus strokeWidth={1.75} />
            Add doctor
          </LinkButton>
        }
      />
      <DoctorsList rows={rows} server={server} initial={initial} />
    </PageShell>
  );
}
