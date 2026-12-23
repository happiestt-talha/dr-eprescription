"use client";

import { LayoutDashboard, Users, FileEdit, Plus, UserPlus } from "lucide-react";
import { PortalSidebar } from "@/components/portal/portal-sidebar";

const links = [
  { href: "/doctor/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/doctor/patients", label: "Patients", icon: Users },
  { href: "/doctor/drafts", label: "Drafts", icon: FileEdit },
];

// What Ctrl+K finds besides the pages above.
const quickSearch = {
  people: {
    noun: "patients",
    label: "Patients",
    listHref: "/doctor/patients",
    href: (id) => `/doctor/patients/${id}`,
    shortcut: { label: "Prescribe", Icon: Plus, href: (id) => `/doctor/prescriptions/new?patientId=${id}` },
  },
  actions: [
    { href: "/doctor/patients/new", label: "Register patient", icon: UserPlus, keywords: "add new" },
  ],
};

export function DoctorSidebar({ user }) {
  return <PortalSidebar links={links} subtitle="Doctor" user={user} quickSearch={quickSearch} />;
}
