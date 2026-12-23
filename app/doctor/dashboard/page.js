import Link from "next/link";
import { Plus, UserPlus } from "lucide-react";
import { ScheduleTimeline } from "@/components/dashboard/schedule-timeline";
import { AsyncPanel, startLoading } from "@/components/ui/async-panel";
import { AutoRefresh } from "@/components/ui/auto-refresh";
import { LinkButton } from "@/components/ui/link-button";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { PanelSkeleton, ScheduleSkeleton } from "@/components/ui/page-skeletons";
import { Panel, PanelEmpty } from "@/components/ui/panel";
import { getCurrentDoctor } from "@/lib/auth-guards";
import { doctorDrafts, doctorRecent, doctorSchedule } from "@/lib/dashboard";

export default async function DoctorDashboard() {
  const doctor = await getCurrentDoctor();
  if (!doctor) return null; // layout shows the "profile not set up" message
  const schedule = startLoading(doctorSchedule(doctor.id));
  const drafts = startLoading(doctorDrafts(doctor.id));
  const recent = startLoading(doctorRecent(doctor.id));

  return (
    <PageShell>
      <AutoRefresh />
      <PageHeader
        title="Dashboard"
        description={`Dr. ${doctor.fullName} · ${doctor.specialization}`}
        actions={
          <>
            <LinkButton href="/doctor/patients/new" size="touch" variant="outline">
              <UserPlus strokeWidth={1.75} />
              Register patient
            </LinkButton>
            <LinkButton href="/doctor/patients" size="touch">
              <Plus strokeWidth={1.75} />
              New prescription
            </LinkButton>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <AsyncPanel promise={schedule} title="Today's appointments" fallback={<ScheduleSkeleton />}>
          {(day) => (
            <div className="min-w-0 space-y-3">
              <p className="text-sm text-muted-foreground tabular-nums">
                {day.appointments.length} {day.appointments.length === 1 ? "appointment" : "appointments"} today · {day.toSee} still to see · {day.finalisedToday} finalised today
              </p>
              <ScheduleTimeline schedule={day} />
            </div>
          )}
        </AsyncPanel>

        <div className="min-w-0 space-y-6">
          <AsyncPanel promise={drafts} title="Drafts" fallback={<PanelSkeleton title="Drafts" rows={2} />}>
            {({ drafts, count }) => (
              <Panel title="Drafts" href={count > 0 ? "/doctor/drafts" : undefined}>
                {drafts.length === 0 ? (
                  <PanelEmpty>No drafts waiting.</PanelEmpty>
                ) : (
                  <ul className="divide-y">
                    {drafts.map((rx) => (
                      <li key={rx.id}>
                        <Link href={`/doctor/prescriptions/${rx.id}/edit`} className="block px-4 py-3 transition-colors hover:bg-muted/40">
                          <span className="block truncate text-sm font-medium">{rx.patientName}</span>
                          <span className="block truncate text-xs text-muted-foreground tabular-nums">Started {rx.started}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            )}
          </AsyncPanel>

          <AsyncPanel promise={recent} title="Recent prescriptions" fallback={<PanelSkeleton title="Recent prescriptions" rows={3} />}>
            {({ recent, patientsSeen }) => (
              <Panel title="Recent prescriptions">
                {recent.length === 0 ? (
                  <PanelEmpty>No finalised prescriptions yet.</PanelEmpty>
                ) : (
                  <ul className="divide-y">
                    {recent.map((rx) => (
                      <li key={rx.id}>
                        <Link href={`/doctor/prescriptions/${rx.id}`} className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40">
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{rx.patientName}</span>
                            <span className="block truncate font-mono text-xs text-muted-foreground">{rx.code}</span>
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{rx.date}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {patientsSeen ? (
                  <p className="border-t px-4 py-2 text-xs text-muted-foreground tabular-nums">
                    {patientsSeen} {patientsSeen === 1 ? "patient" : "patients"} seen in total
                  </p>
                ) : null}
              </Panel>
            )}
          </AsyncPanel>
        </div>
      </div>
    </PageShell>
  );
}
