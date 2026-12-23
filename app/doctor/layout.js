import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getCurrentDoctor } from "@/lib/auth-guards";
import { DoctorSidebar } from "@/components/doctor/doctor-sidebar";
import { EmptyState } from "@/components/ui/empty-state";

/** Shown above the page (which renders nothing) when the account has no Doctor row. */
async function NoProfileNotice() {
  // On a database error the page's own error screen explains it.
  const missing = await getCurrentDoctor().then((d) => !d, () => false);
  if (!missing) return null;
  return (
    <div className="p-4 sm:p-6">
      <EmptyState
        title="No doctor profile"
        text="This account has no doctor profile yet. Ask the clinic administrator to set one up."
      />
    </div>
  );
}

export default async function DoctorLayout({ children }) {
  const session = await auth();

  if (!session) redirect("/login");
  if (session.user.role !== "doctor") redirect("/login");

  // Not awaited: the page shouldn't wait for a name (AccountMenu streams it in).
  const { id, email } = session.user;
  const name = getCurrentDoctor()
    .then((d) => (d ? `Dr. ${d.fullName}` : email))
    .catch(() => email);

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip">
      <div className="contents print:hidden">
        <DoctorSidebar user={{ id, name, role: "doctor" }} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col md:pl-60 print:pl-0">
        <main className="flex-1 min-w-0 w-full">
          <Suspense fallback={null}>
            <NoProfileNotice />
          </Suspense>
          {children}
        </main>
      </div>
    </div>
  );
}