import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader, PageShell } from "@/components/ui/page-header"
import { FormPage, FormSection } from "@/components/ui/form-layout"

// Loading outlines for loading.js files. They use the real page shells and the
// same row heights as the real content, so nothing jumps when it arrives.
// Pass the real title when it's fixed; leave it out when it's a record's name.

const range = (n) => Array.from({ length: n }, (_, i) => i)
// Varied widths, so placeholder rows read as text rather than a grid of bars.
const WIDTHS = ["w-3/4", "w-1/2", "w-2/3", "w-3/5", "w-4/5"]
const width = (i) => WIDTHS[i % WIDTHS.length]

function Loading({ children = "Loading page" }) {
  return (
    <p role="status" className="sr-only">
      {children}
    </p>
  )
}

/** Text placeholder that takes exactly one line of the surrounding text. */
function Line({ className }) {
  return (
    <span className="flex h-[1lh] items-center">
      <Skeleton className={cn("h-[0.75em] w-full", className)} />
    </span>
  )
}

const ButtonSkeleton = ({ className }) => <Skeleton className={cn("h-11 rounded-lg md:h-9", className)} />

function HeaderSkeleton({ title, description, actions = 0, className }) {
  return (
    <PageHeader
      className={className}
      title={title ?? <Line className="w-56 max-w-full" />}
      description={description ?? <Line className="w-72 max-w-full" />}
      actions={actions ? range(actions).map((i) => <ButtonSkeleton key={i} className="sm:min-w-36" />) : null}
    />
  )
}

const Crumbs = () => (
  <div className="mb-4 text-sm">
    <Line className="w-48" />
  </div>
)

/** Search row, table (cards on phones) and pager, matching DataList. */
export function ListSkeleton({ rows = 8, columns = 4, filters = 0, toolbar = false, actions = true, sortable = true }) {
  return (
    <div className="min-w-0">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:max-w-2xl">
          <div className="flex w-full items-center gap-2 sm:max-w-sm">
            <ButtonSkeleton className="w-full" />
            <Skeleton className="hidden size-9 shrink-0 rounded-lg md:block" />
          </div>
          {range(filters).map((i) => (
            <Skeleton key={i} className="h-11 w-full rounded-lg sm:w-44 md:h-9" />
          ))}
          {sortable ? <Skeleton className="h-11 w-full rounded-lg sm:w-44 md:h-9 md:hidden" /> : null}
        </div>
        {toolbar ? <ButtonSkeleton className="w-full sm:w-40" /> : null}
      </div>

      <div className="space-y-3 md:hidden">
        {range(Math.min(rows, 4)).map((i) => (
          <div key={i} className="space-y-3 rounded-lg border bg-card p-4">
            <div>
              <Line className={width(i)} />
              <div className="mt-0.5 text-xs">
                <Line className="w-1/3" />
              </div>
            </div>
            <div className="space-y-1.5 text-xs">
              <Line />
              <Line />
            </div>
            {actions ? (
              <div className="border-t pt-3">
                <Skeleton className="h-11 rounded-lg" />
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <div className="hidden overflow-hidden rounded-lg border bg-card text-sm md:block">
        <div className="h-10 border-b bg-muted/50" />
        {range(rows).map((i) => (
          <div key={i} data-skeleton-row={actions ? "actions" : "text"} className={cn("flex items-center gap-6 border-b px-4 last:border-b-0", actions ? "h-[57px]" : "h-[41px]")}>
            {range(columns).map((c) => (
              <div key={c} className="flex-1">
                <Line className={width(i + c)} />
              </div>
            ))}
            {actions ? <Skeleton className="h-11 w-28 rounded-lg" /> : null}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Any page that is a title and a list. `above` sits between the two. */
export function ListPageSkeleton({ title, description, action = false, above, className, ...list }) {
  return (
    <PageShell skeleton className={className}>
      <Loading />
      <HeaderSkeleton title={title} description={description} actions={Number(action)} />
      {above}
      <ListSkeleton {...list} />
    </PageShell>
  )
}

export function PanelSkeleton({ title, rows = 4 }) {
  return (
    <section className="min-w-0 rounded-lg border bg-card">
      <div className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      <div className="divide-y">
        {range(rows).map((i) => (
          <div key={i} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 flex-1 text-sm">
              <Line className={width(i)} />
              <div className="text-xs">
                <Line className="w-1/3" />
              </div>
            </div>
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    </section>
  )
}

/** One line of small text. */
export function SummaryLineSkeleton({ className = "max-w-lg" }) {
  return (
    <div className="text-xs">
      <Line className={className} />
    </div>
  )
}

/** The admin figures with their bars (components/dashboard/trend-bars.js). */
export function TrendStripSkeleton() {
  return (
    <div className="grid grid-cols-2 rounded-lg border bg-card lg:grid-cols-4 lg:divide-x">
      {["New patients today", "Prescriptions today", "Appointments today", "Awaiting confirmation"].map((label, i) => (
        <div key={label} className={cn("min-w-0 space-y-1 px-4 py-3", i % 2 === 0 && "border-r lg:border-r-0", i < 2 && "border-b lg:border-b-0")}>
          <p className="text-xs text-muted-foreground">{label}</p>
          <div className="text-2xl">
            <Line className="w-12" />
          </div>
          {i < 3 ? <Skeleton className="my-1 h-[3.75rem] max-w-48" /> : null}
          <div className="text-xs">
            <Line className="w-4/5" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** The doctor's day: one line of counts and the timeline. */
export function ScheduleSkeleton() {
  return (
    <div className="min-w-0 space-y-3">
      <div className="text-sm">
        <Line className="max-w-sm" />
      </div>
      <PanelSkeleton title="Today's appointments" rows={5} />
    </div>
  )
}

/** Reception's day at a glance (components/dashboard/today-summary.js). */
export function TodaySummarySkeleton() {
  return (
    <div className="grid grid-cols-3 rounded-lg border bg-card lg:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.5fr)]">
      {["Appointments today", "Still to come", "Awaiting confirmation", "Next"].map((label, i) => (
        <div
          key={label}
          className={cn("flex min-w-0 flex-col justify-between gap-1 px-3 py-3 sm:px-4", i > 0 && i < 3 && "border-l", i === 3 && "col-span-3 border-t lg:col-span-1 lg:border-t-0 lg:border-l")}>
          <p className="text-xs text-muted-foreground">{label}</p>
          <div className={i < 3 ? "text-2xl" : "text-sm"}>
            <Line className={i < 3 ? "w-10" : "w-2/3"} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function AdminDashboardSkeleton() {
  return (
    <PageShell skeleton>
      <Loading />
      <HeaderSkeleton title="Dashboard" description="Today at the clinic" actions={2} />
      <TrendStripSkeleton />
      <div className="grid gap-6 lg:grid-cols-2">
        <PanelSkeleton title="Upcoming appointments" />
        <PanelSkeleton title="Recent activity" rows={6} />
        <PanelSkeleton title="Doctors" />
      </div>
      <SummaryLineSkeleton />
    </PageShell>
  )
}

export function DoctorDashboardSkeleton() {
  return (
    <PageShell skeleton>
      <Loading />
      <HeaderSkeleton title="Dashboard" actions={2} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <ScheduleSkeleton />
        <div className="min-w-0 space-y-6">
          <PanelSkeleton title="Drafts" rows={2} />
          <PanelSkeleton title="Recent prescriptions" rows={3} />
        </div>
      </div>
    </PageShell>
  )
}

/** The prescription history block of a patient page, while it streams in. */
export function HistorySkeleton({ title, ...list }) {
  return (
    <section>
      <Loading>Loading history</Loading>
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      <ListSkeleton rows={4} {...list} />
    </section>
  )
}

/** A patient's page: breadcrumbs, name, details grid and history. */
export function DetailPageSkeleton({ details = 8, actions = 3, history }) {
  return (
    <PageShell skeleton>
      <Loading />
      <Crumbs />
      <HeaderSkeleton actions={actions} />
      <div className="overflow-hidden rounded-lg border bg-card">
        <div className="-mb-px grid text-sm sm:grid-cols-2">
          {range(details).map((i) => (
            <div key={i} className="border-b px-4 py-3 sm:px-5">
              <Line className="w-24" />
              <div className="mt-0.5">
                <Line className="w-40" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <section>
        <h2 className="mb-3 text-base font-semibold">{history}</h2>
        <ListSkeleton rows={4} />
      </section>
    </PageShell>
  )
}

/** Form pages. `sections`: [{ title, description?, fields, columns? }], matching FormSection. */
export function FormPageSkeleton({ title, description, sections }) {
  return (
    <FormPage skeleton>
      <Loading />
      <Crumbs />
      <HeaderSkeleton title={title} description={description} />
      <div>
        {sections.map((s) => (
          <FormSection key={s.title} title={s.title} description={s.description} columns={s.columns}>
            {range(s.fields).map((i) => (
              <div key={i} className="space-y-2">
                <div className="flex h-5 items-center">
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-11 rounded-lg md:h-10" />
              </div>
            ))}
          </FormSection>
        ))}
      </div>
    </FormPage>
  )
}

/** The on-screen prescription (PrescriptionView). */
export function DocumentSkeleton({ actions = 2 }) {
  return (
    <PageShell skeleton>
      <Loading />
      <Crumbs />
      <HeaderSkeleton className="mx-auto max-w-4xl" actions={actions} />
      <div className="mx-auto w-full max-w-4xl space-y-8 rounded-lg border bg-card p-5 text-sm sm:p-10">
        <div>
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-1 items-start gap-3">
              <Skeleton className="size-10" />
              <div className="flex-1 space-y-0.5">
                <Line className="w-48 max-w-full" />
                <Line className="w-32" />
                <Line className="w-40 max-w-full" />
              </div>
            </div>
            <Skeleton className="h-5 w-24" />
          </div>
          <div className="mt-5 h-0.5 bg-border" />
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-md border px-4 py-3 sm:grid-cols-4">
          {range(4).map((i) => (
            <div key={i}>
              <Line className="w-16" />
              <Line className="w-24" />
            </div>
          ))}
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          {range(2).map((i) => (
            <div key={i} className="space-y-1.5">
              <Line className="w-20" />
              <Line className={width(i)} />
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <Line className="w-28" />
          {range(4).map((i) => (
            <Line key={i} className={i ? "" : "w-full"} />
          ))}
        </div>
        <div className="flex items-end justify-between border-t pt-6">
          <Skeleton className="size-24" />
          <Skeleton className="h-3 w-40" />
        </div>
      </div>
    </PageShell>
  )
}
