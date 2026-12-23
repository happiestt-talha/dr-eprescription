import { FormPageSkeleton } from "@/components/ui/page-skeletons";

const SECTIONS = [
  { title: "Vitals", description: "Measured at this visit. All optional.", fields: 6, columns: 6 },
  { title: "Clinical notes", description: "What the patient reports and your assessment.", fields: 2, columns: "pair" },
  { title: "Medicines", fields: 1, columns: 1 },
  { title: "Lab tests", fields: 1, columns: 1 },
];

export default function Loading() {
  return <FormPageSkeleton title="Edit draft prescription" sections={SECTIONS} />;
}
