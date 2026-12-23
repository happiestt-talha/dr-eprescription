import { ListPageSkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <ListPageSkeleton title="Audit logs" description="Every change made in the system, newest first." filters={2} toolbar columns={5} actions={false} sortable={false} />;
}
