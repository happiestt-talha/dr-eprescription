import { Fragment } from "react";
import Link from "next/link";
import { LinkButton } from "@/components/ui/link-button";
import { Panel } from "@/components/ui/panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";

/** The doctor's day in time order, with the next patient picked out (lib/schedule.js planDay). */
export function ScheduleTimeline({ schedule }) {
  const { appointments, now, nowIndex } = schedule;
  return (
    <Panel title="Today's appointments">
      {appointments.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <p className="text-sm font-medium">No appointments today</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Walk-in? Find the patient in{" "}
            <Link href="/doctor/patients" className="font-medium text-primary underline-offset-2 hover:underline">
              Patients
            </Link>
            .
          </p>
        </div>
      ) : (
        <ol className="py-2">
          {appointments.map((a, i) => (
            <Fragment key={a.id}>
              {i === nowIndex ? <NowLine time={now} /> : null}
              <Appointment a={a} first={i === 0} last={i === appointments.length - 1} />
            </Fragment>
          ))}
          {nowIndex === appointments.length ? <NowLine time={now} /> : null}
        </ol>
      )}
    </Panel>
  );
}

function NowLine({ time }) {
  return (
    <li className="flex items-center gap-3 px-4 py-1 text-xs font-medium text-primary">
      <span className="tabular-nums">Now, {time}</span>
      <span aria-hidden="true" className="h-px flex-1 bg-primary/50" />
    </li>
  );
}

function Appointment({ a, first, last }) {
  const done = a.state === "closed" || a.state === "seen";
  return (
    <li aria-current={a.next ? "step" : undefined} className={cn("flex gap-3 px-4", a.next && "bg-primary/5")}>
      <span className={cn("w-16 shrink-0 py-3 text-sm tabular-nums", done ? "text-muted-foreground" : "font-medium")}>{a.time}</span>
      {/* The line of the timeline, with a dot per appointment. */}
      <span aria-hidden="true" className="relative w-3 shrink-0">
        <span className={cn("absolute left-1/2 w-px -translate-x-1/2 bg-border", first ? "top-5" : "top-0", last ? "h-5" : "bottom-0", first && last && "hidden")} />
        <span className={cn("absolute top-[1.0625rem] left-1/2 size-2.5 -translate-x-1/2 rounded-full border-2 bg-card", a.next ? "border-primary bg-primary" : done ? "border-border bg-border" : "border-muted-foreground/60")} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3 py-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
          <div className="min-w-0">
            {a.next ? <p className="text-xs font-semibold text-primary">{a.late ? `Next patient · waiting since ${a.time}` : "Next patient"}</p> : null}
            <Link href={`/doctor/patients/${a.patientId}`} className="block underline-offset-2 hover:underline">
              <span className={cn("block truncate text-sm font-medium", done && "text-muted-foreground")}>{a.patientName}</span>
              <span className="block truncate font-mono text-xs text-muted-foreground">{a.patientCode}</span>
            </Link>
          </div>
          {a.state === "seen" ? <StatusBadge tone="success">Prescribed</StatusBadge> : <StatusBadge status={a.status} />}
        </div>
        <NextStep a={a} />
      </div>
    </li>
  );
}

function NextStep({ a }) {
  if (a.state === "closed") return null;
  const step =
    a.state === "seen"
      ? { href: `/doctor/prescriptions/${a.prescriptionId}`, label: "View", variant: "ghost" }
      : a.state === "draft"
        ? { href: `/doctor/prescriptions/${a.prescriptionId}/edit`, label: "Continue draft", variant: a.next ? "default" : "outline" }
        : { href: `/doctor/prescriptions/new?patientId=${a.patientId}`, label: "Start prescription", variant: a.next ? "default" : "outline" };
  return (
    <LinkButton href={step.href} size="touch" variant={step.variant} aria-label={`${step.label}: ${a.patientName}`} className="w-full sm:w-40">
      {step.label}
    </LinkButton>
  );
}
