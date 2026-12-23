import { ListPageSkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <ListPageSkeleton title="Doctors" description="Doctor accounts, PMDC numbers and clinic details." action filters={1} columns={5} />;
}
