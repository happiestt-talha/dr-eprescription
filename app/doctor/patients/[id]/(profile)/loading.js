import { DetailPageSkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <DetailPageSkeleton details={10} history="Prescription history" />;
}
