import { ListPageSkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <ListPageSkeleton title="Lab tests" description="Investigations doctors can order on a prescription." filters={1} toolbar columns={3} />;
}
