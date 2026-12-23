import { Logo } from "@/components/brand/logo";
import { Skeleton } from "@/components/ui/skeleton";

// Neutral on purpose: nothing here may look like a verdict.
export default function VerifyLoading() {
  return (
    <main className="flex min-h-screen flex-col items-center bg-background px-4 py-12 sm:py-20">
      <div className="w-full max-w-lg space-y-8">
        <Logo markClassName="h-9" subtitle="Prescription verification" />
        <section className="overflow-hidden rounded-lg border bg-card">
          <p role="status" className="bg-muted px-5 py-3 font-semibold text-foreground">
            Checking this prescription…
          </p>
          <div aria-hidden="true" className="space-y-5 px-5 py-5">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </section>
      </div>
    </main>
  );
}
