"use client";

import { LayoutDashboard, Stethoscope, Pill, FlaskConical, FileBarChart, ScrollText, UserPlus } from "lucide-react";
import { PortalSidebar } from "@/components/portal/portal-sidebar";

// `more`: behind "More" in the phone's bottom bar, which has room for four.
const links = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/doctors", label: "Doctors", icon: Stethoscope },
  { href: "/admin/medicines", label: "Medicines", icon: Pill },
  { href: "/admin/lab-tests", label: "Lab tests", icon: FlaskConical, more: true },
  { href: "/admin/reports", label: "Reports", icon: FileBarChart },
  { href: "/admin/audit-logs", label: "Audit logs", icon: ScrollText, more: true },
];

// What Ctrl+K finds besides the pages above.
const quickSearch = {
  people: { noun: "doctors", label: "Doctors", listHref: "/admin/doctors", href: (id) => `/admin/doctors/${id}` },
  actions: [{ href: "/admin/doctors/new", label: "Add doctor", icon: UserPlus, keywords: "register new" }],
};

export function AdminSidebar({ user }) {
  return <PortalSidebar links={links} subtitle="Admin" user={user} quickSearch={quickSearch} />;
}
