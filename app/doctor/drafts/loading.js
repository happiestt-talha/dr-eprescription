import { ListPageSkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <ListPageSkeleton title="Drafts" description="Prescriptions you started but haven't finalised." columns={5} />;
}
