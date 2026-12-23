import { FormPageSkeleton } from "@/components/ui/page-skeletons";

const SECTIONS = [
  { title: "Contact & identification", description: "We check the phone and CNIC as you type to catch patients who are already registered.", fields: 5 },
  { title: "Personal details", description: "Age is calculated from the date of birth.", fields: 6 },
  { title: "Medical baseline", description: "Optional, but helps the doctor at the first visit.", fields: 4 },
];

export default function Loading() {
  return <FormPageSkeleton title="Register new patient" description="Fields marked * are required. Everything else can be added later." sections={SECTIONS} />;
}
