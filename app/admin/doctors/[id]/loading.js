import { FormPageSkeleton } from "@/components/ui/page-skeletons";

const SECTIONS = [
  { title: "Sign-in account", description: "The doctor signs in with this email address.", fields: 2 },
  { title: "Professional profile", description: "Shown on every prescription the doctor signs.", fields: 5 },
  { title: "Clinic", description: "Printed in the prescription header.", fields: 2 },
];

export default function Loading() {
  return <FormPageSkeleton title="Edit doctor" sections={SECTIONS} />;
}
