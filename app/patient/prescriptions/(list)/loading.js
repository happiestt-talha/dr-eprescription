import { ListPageSkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <ListPageSkeleton title="My prescriptions" className="mx-auto max-w-5xl" columns={4} />;
}
