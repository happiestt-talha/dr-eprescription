"use client";

import { CalendarClock, Users, CalendarPlus, History, UserPlus } from "lucide-react";
import { PortalSidebar } from "@/components/portal/portal-sidebar";

const links = [
  { href: "/receptionist/appointments", label: "Appointments", icon: CalendarClock },
  { href: "/receptionist/patients", label: "Patients", icon: Users },
];

// What Ctrl+K finds besides the pages above.
const quickSearch = {
  people: {
    noun: "patients",
    label: "Patients",
    listHref: "/receptionist/patients",
    href: (id) => `/receptionist/patients/${id}`,
    shortcut: { label: "Book visit", Icon: CalendarPlus, href: (id) => `/receptionist/appointments/new?patientId=${id}` },
  },
  actions: [
    { href: "/receptionist/patients/new", label: "Register patient", icon: UserPlus, keywords: "add new" },
    { href: "/receptionist/appointments?view=past", label: "Past appointments", icon: History, keywords: "previous old" },
  ],
};

export function ReceptionistSidebar({ user }) {
  return <PortalSidebar links={links} subtitle="Reception" user={user} quickSearch={quickSearch} />;
}
