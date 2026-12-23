import { ListPageSkeleton, TodaySummarySkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <ListPageSkeleton title="Appointments" description="Upcoming and past bookings. Filter by doctor or status." action={2} above={<TodaySummarySkeleton />} filters={2} toolbar columns={4} />;
}
