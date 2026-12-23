import { cn } from "@/lib/utils";

/** Admin figures: today's number, the last seven days as bars, and the week before in words. */
export function TrendStrip({ trends, toConfirm }) {
  return (
    <div className="grid grid-cols-2 rounded-lg border bg-card lg:grid-cols-4 lg:divide-x">
      {trends.map((t, i) => (
        <Cell key={t.label} index={i} label={t.label} value={t.today}>
          <Bars trend={t} />
          <p className="text-xs text-muted-foreground tabular-nums">
            {t.total} in 7 days, {t.before} in the 7 before
          </p>
        </Cell>
      ))}
      <Cell index={3} label="Awaiting confirmation" value={toConfirm}>
        <p className="text-xs text-muted-foreground">Upcoming appointments still pending</p>
      </Cell>
    </div>
  );
}

function Cell({ index, label, value, children }) {
  return (
    <section
      className={cn(
        "min-w-0 space-y-1 px-4 py-3",
        // Phone grid lines: a rule between the two columns and between the two rows.
        index % 2 === 0 && "border-r lg:border-r-0",
        index < 2 && "border-b lg:border-b-0"
      )}>
      <h2 className="text-xs text-muted-foreground">{label}</h2>
      <p className="text-2xl font-semibold">{value}</p>
      {children}
    </section>
  );
}

function Bars({ trend }) {
  const max = Math.max(1, ...trend.days.map((d) => d.count));
  const last = trend.days.length - 1;
  return (
    <div className="relative max-w-48 py-1">
      <div aria-hidden="true" className="flex gap-0.5">
        {trend.days.map((d, i) => (
          // The whole column reacts to the pointer, not just the bar.
          <div key={d.day} className="group/bar relative flex-1">
            <div className="flex h-10 items-end border-b">
              <div
                style={{ height: d.count ? `max(3px, ${(d.count / max) * 100}%)` : 0 }}
                className={cn("mx-auto w-full max-w-5 rounded-t-[4px] forced-color-adjust-none", i === last ? "bg-primary" : "bg-muted-foreground/45 group-hover/bar:bg-muted-foreground/70")}
              />
            </div>
            <span className={cn("block pt-0.5 text-center text-[0.625rem] leading-4 text-muted-foreground", i === last && "font-semibold text-foreground")}>{d.day.charAt(0)}</span>
            <span
              className={cn(
                "pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-sm group-hover/bar:block",
                i < 2 ? "left-0" : i > last - 2 ? "right-0" : "left-1/2 -translate-x-1/2"
              )}>
              <strong className="font-semibold">{d.count}</strong> <span className="text-muted-foreground">{i === last ? "Today" : d.day}</span>
            </span>
          </div>
        ))}
      </div>
      {/* The same numbers for screen readers. */}
      <table className="sr-only">
        <caption>{trend.label.replace(" today", "")}, last 7 days</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Count</th>
          </tr>
        </thead>
        <tbody>
          {trend.days.map((d) => (
            <tr key={d.day}>
              <th scope="row">{d.day}</th>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
