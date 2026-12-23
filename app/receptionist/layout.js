import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ReceptionistSidebar } from "@/components/receptionist/receptionist-sidebar";
import { prisma } from "@/lib/db";

export default async function ReceptionistLayout({ children }) {
  const session = await auth();

  if (!session) redirect("/login");
  if (session.user.role !== "receptionist") redirect("/login");

  // Not awaited: the page shouldn't wait for a name (AccountMenu streams it in).
  const { id, email } = session.user;
  const name = prisma.receptionist
    .findUnique({ where: { userId: id }, select: { fullName: true } })
    .then((r) => r?.fullName || email)
    .catch(() => email);

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip">
      <div className="contents print:hidden">
        <ReceptionistSidebar user={{ id, name, role: "receptionist" }} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col md:pl-60 print:pl-0">
        <main className="flex-1 min-w-0 w-full">{children}</main>
      </div>
    </div>
  );
}