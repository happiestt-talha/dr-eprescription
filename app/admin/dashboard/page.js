import Link from "next/link";
import { connection } from "next/server";
import { BarChart3, Plus } from "lucide-react";
import { TrendStrip } from "@/components/dashboard/trend-bars";
import { AsyncPanel, startLoading } from "@/components/ui/async-panel";
import { LinkButton } from "@/components/ui/link-button";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { PanelSkeleton, SummaryLineSkeleton, TrendStripSkeleton } from "@/components/ui/page-skeletons";
import { Panel, PanelEmpty } from "@/components/ui/panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { clinicTotals, clinicTrends, newestDoctors, recentActivity, upcomingAppointments } from "@/lib/dashboard";

export default async function AdminDashboard() {
  await connection(); // always today's figures, never a copy made at build time
  const figures = startLoading(clinicTrends());
  const upcoming = startLoading(upcomingAppointments());
  const activity = startLoading(recentActivity());
  const doctors = startLoading(newestDoctors());
  // Last, so it doesn't compete with the panels for database connections.
  const totals = startLoading(Promise.allSettled([figures, upcoming, activity, doctors]).then(() => clinicTotals()));

  return (
    <PageShell>
      <PageHeader
        title="Dashboard"
        description="Today at the clinic"
        actions={
          <>
            <LinkButton href="/admin/reports" size="touch" variant="outline">
              <BarChart3 strokeWidth={1.75} />
              Generate report
            </LinkButton>
            <LinkButton href="/admin/doctors/new" size="touch">
              <Plus strokeWidth={1.75} />
              Add doctor
            </LinkButton>
          </>
        }
      />

      <AsyncPanel promise={figures} title="Figures" fallback={<TrendStripSkeleton />}>
        {(data) => <TrendStrip {...data} />}
      </AsyncPanel>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Admins can't open the receptionist portal (proxy.js), so no "View all" here. */}
        <AsyncPanel promise={upcoming} title="Upcoming appointments" fallback={<PanelSkeleton title="Upcoming appointments" />}>
          {(upcoming) => (
            <Panel title="Upcoming appointments">
              {upcoming.length === 0 ? (
                <PanelEmpty>Nothing pending.</PanelEmpty>
              ) : (
                <ul className="divide-y">
                  {upcoming.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{a.patientName}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          Dr. {a.doctorName} · <span className="tabular-nums">{a.when}</span>
                        </p>
                      </div>
                      <StatusBadge status={a.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
        </AsyncPanel>

        <AsyncPanel promise={activity} title="Recent activity" fallback={<PanelSkeleton title="Recent activity" rows={6} />}>
          {(activity) => (
            <Panel title="Recent activity" href="/admin/audit-logs">
              {activity.length === 0 ? (
                <PanelEmpty>No activity recorded yet.</PanelEmpty>
              ) : (
                <ul className="divide-y">
                  {activity.map((log) => (
                    <li key={log.id}>
                      <Link href="/admin/audit-logs" className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{log.who}</p>
                          <p className="truncate text-xs text-muted-foreground tabular-nums">{log.when}</p>
                        </div>
                        <StatusBadge tone={log.tone} className="max-w-[55%] truncate">{log.label}</StatusBadge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
        </AsyncPanel>

        <AsyncPanel promise={doctors} title="Doctors" fallback={<PanelSkeleton title="Doctors" />}>
          {(doctors) => (
            <Panel title="Doctors" href="/admin/doctors">
              {doctors.length === 0 ? (
                <PanelEmpty>No doctors added yet.</PanelEmpty>
              ) : (
                <ul className="divide-y">
                  {doctors.map((d) => (
                    <li key={d.id}>
                      <Link href={`/admin/doctors/${d.id}`} className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">Dr. {d.fullName}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {d.specialization} · added <span className="tabular-nums">{d.added}</span>
                          </p>
                        </div>
                        <StatusBadge status={d.active ? "active" : "inactive"} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
        </AsyncPanel>
      </div>

      <AsyncPanel promise={totals} title="Totals" fallback={<SummaryLineSkeleton />}>
        {(line) => <p className="text-xs text-muted-foreground tabular-nums">{line}</p>}
      </AsyncPanel>
    </PageShell>
  );
}
