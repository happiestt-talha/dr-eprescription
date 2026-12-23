import { ListPageSkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <ListPageSkeleton title="Patients" description="Find a patient to see their history or start a prescription." action filters={1} columns={5} />;
}
