import { FormPageSkeleton } from "@/components/ui/page-skeletons";

const SECTIONS = [
  { title: "Appointment details", fields: 2, columns: "pair" },
];

export default function Loading() {
  return <FormPageSkeleton title="Book appointment" sections={SECTIONS} />;
}
