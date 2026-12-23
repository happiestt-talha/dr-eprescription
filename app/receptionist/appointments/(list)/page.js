import { LinkButton } from "@/components/ui/link-button";
import { LinkTabs } from "@/components/ui/link-highlight";
import { Plus, UserPlus } from "lucide-react";
import { firstParam } from "@/lib/utils";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { AppointmentsList } from "@/components/lists/appointments-list";
import { appointmentRows, doctorPickerItems } from "@/lib/lists";
import { TodaySummary } from "@/components/dashboard/today-summary";
import { AsyncPanel, startLoading } from "@/components/ui/async-panel";
import { AutoRefresh } from "@/components/ui/auto-refresh";
import { TodaySummarySkeleton } from "@/components/ui/page-skeletons";
import { receptionToday } from "@/lib/dashboard";
import { listStateFrom } from "@/lib/list-state";

export default async function AppointmentsPage({ searchParams }) {
  const params = await searchParams;
  const showPast = firstParam(params.view) === "past";

  const initial = listStateFrom(params, ["doctor", "status"]);

  const today = showPast ? null : startLoading(receptionToday());

  // Every appointment in the tab (no silent cap), lean rows; filters and
  // search run in the browser. Doctor items are built once and shared.
  const [list, doctorItems] = await Promise.all([appointmentRows({ past: showPast, q: initial.q, page: initial.page, sort: initial.sort }), doctorPickerItems()]);

  // Segmented switch (links, so the view is in the URL), styled like the sign-in Staff/Patient switch.
  const tabs = (
    <LinkTabs
      label="Appointment view"
      tabs={[
        { label: "Upcoming", href: "/receptionist/appointments", active: !showPast },
        { label: "Past", href: "/receptionist/appointments?view=past", active: showPast },
      ]}
    />
  );

  return (
    <PageShell>
      <AutoRefresh />
      <PageHeader
        title="Appointments"
        description="Upcoming and past bookings. Filter by doctor or status."
        actions={
          // Booking starts from a patient, so that button opens the patient list.
          <>
            <LinkButton href="/receptionist/patients/new" size="touch" variant="outline">
              <UserPlus strokeWidth={1.75} />
              Register patient
            </LinkButton>
            <LinkButton href="/receptionist/patients" size="touch">
              <Plus strokeWidth={1.75} />
              Book appointment
            </LinkButton>
          </>
        }
      />

      {today ? (
        <AsyncPanel promise={today} title="Today" fallback={<TodaySummarySkeleton />}>
          {(data) => <TodaySummary today={data} />}
        </AsyncPanel>
      ) : null}

      <AppointmentsList key={showPast ? "past" : "upcoming"} rows={list.rows} server={list.server} doctorItems={doctorItems} past={showPast} toolbar={tabs} initial={initial} />
    </PageShell>
  );
}
