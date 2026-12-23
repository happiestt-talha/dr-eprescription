import { ListPageSkeleton } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

const Generator = () => (
  <section className="rounded-lg border bg-card p-4 sm:p-6">
    <h2 className="text-base font-semibold">Generate report</h2>
    <p className="mb-4 text-sm text-muted-foreground">The date range is optional.</p>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {["type", "format", "from", "to"].map((k) => (
        <div key={k} className="space-y-2">
          <Skeleton className="my-1 h-3 w-24" />
          <Skeleton className="h-11 rounded-lg md:h-10" />
        </div>
      ))}
    </div>
    <Skeleton className="mt-4 h-11 rounded-lg md:h-10 lg:w-1/4" />
  </section>
);

export default function Loading() {
  return (
    <ListPageSkeleton
      title="Reports"
      description="Generate PDF or CSV reports of clinic activity."
      className="space-y-8"
      above={<Generator />}
      filters={2}
      columns={4}
    />
  );
}
