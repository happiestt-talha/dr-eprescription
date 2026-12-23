import Link from "next/link";
import { cn } from "@/lib/utils";

/** Reception's day at a glance, above the appointment list. */
export function TodaySummary({ today }) {
  const figures = [
    { label: "Appointments today", value: today.total },
    { label: "Still to come", value: today.toCome },
    { label: "Awaiting confirmation", value: today.toConfirm },
  ];
  return (
    <section aria-label="Today" className="rounded-lg border bg-card">
      <div className="grid grid-cols-3 lg:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.5fr)]">
        {figures.map((f, i) => (
          <dl key={f.label} className={cn("flex flex-col justify-between gap-1 px-3 py-3 sm:px-4", i > 0 && "border-l")}>
            <dt className="text-xs text-muted-foreground">{f.label}</dt>
            <dd className="text-2xl font-semibold">{f.value}</dd>
          </dl>
        ))}
        <div className="col-span-3 min-w-0 border-t px-3 py-3 sm:px-4 lg:col-span-1 lg:border-t-0 lg:border-l">
          <p className="text-xs text-muted-foreground">Next</p>
          {today.next ? (
            <p className="mt-1 text-sm">
              <span className="font-semibold tabular-nums">{today.next.time}</span>{" "}
              <Link href={`/receptionist/patients/${today.next.patientId}`} className="font-medium underline-offset-2 hover:underline">
                {today.next.patientName}
              </Link>{" "}
              <span className="text-muted-foreground">with Dr. {today.next.doctorName}</span>
            </p>
          ) : (
            <p className="mt-1 text-sm">No more appointments today</p>
          )}
        </div>
      </div>
      {today.pastOpen ? (
        <p className="border-t px-3 py-2 text-xs text-muted-foreground sm:px-4">
          {today.pastOpen} past {today.pastOpen === 1 ? "appointment is" : "appointments are"} still open.{" "}
          <Link href="/receptionist/appointments?view=past" className="font-medium text-primary underline-offset-2 hover:underline">
            Review past appointments
          </Link>
        </p>
      ) : null}
    </section>
  );
}
