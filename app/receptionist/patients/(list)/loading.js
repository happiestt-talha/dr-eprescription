import { ListPageSkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <ListPageSkeleton title="Patients" description="Find a patient to see their visit history or book an appointment." action filters={1} columns={5} />;
}
