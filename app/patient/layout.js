import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PatientTopBar } from "@/components/patients/patient-top-bar";
import { prisma } from "@/lib/db";

export default async function PatientLayout({ children }) {
  const session = await auth();

  if (!session) redirect("/login");
  if (session.user.role !== "patient") redirect("/login");

  // Not awaited: the page shouldn't wait for a name (AccountMenu streams it in).
  const { id, email } = session.user;
  const name = prisma.patient
    .findUnique({ where: { userId: id }, select: { fullName: true } })
    .then((p) => p?.fullName || email)
    .catch(() => email);

  return (
    <div className="min-h-screen flex flex-col w-full overflow-x-clip">
      <div className="contents print:hidden">
        <PatientTopBar name={name} />
      </div>
      {/* --list-top: list headings stick below the top bar. */}
      <main className="flex-1 min-w-0 w-full pb-(--safe-bottom) [--list-top:var(--phone-header)]">{children}</main>
    </div>
  );
}