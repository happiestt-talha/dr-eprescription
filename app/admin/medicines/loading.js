import { ListPageSkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <ListPageSkeleton title="Medicines" description="The clinic formulary doctors prescribe from." filters={1} toolbar columns={5} />;
}
