// Loaders for the dashboards, one per panel, so each can load (and fail) on
// its own. They return plain, server-formatted values (clinic timezone), so
// nothing here ever carries a User row or a Date into the page markup.
import { prisma } from "@/lib/db";
import { auditActionLabel, auditActionTone } from "@/lib/audit-labels";
import { clinicDateKey, formatDate, formatDateTime, formatTimeOfDay, formatWeekday, startOfClinicDay, toClinicInputValue } from "@/lib/datetime";
import { OPEN_STATUSES, countByDay, planDay } from "@/lib/schedule";

/** "2:30 pm" in clinic time. */
export function formatClinicTime(date) {
  return formatTimeOfDay(toClinicInputValue(date).slice(11));
}

/** "Today, 2:30 pm" / "Tomorrow, 9:00 am" / "05/11/2026, 2:30 pm". */
export function formatWhen(date, now = new Date()) {
  const key = clinicDateKey(date);
  if (key === clinicDateKey(now)) return `Today, ${formatClinicTime(date)}`;
  if (key === clinicDateKey(startOfClinicDay(now, 1))) return `Tomorrow, ${formatClinicTime(date)}`;
  if (key === clinicDateKey(startOfClinicDay(now, -1))) return `Yesterday, ${formatClinicTime(date)}`;
  return formatDateTime(date);
}

const OPEN_APPOINTMENT = { in: OPEN_STATUSES };

// ---------- Admin ----------

const TREND_DAYS = 7;

/**
 * New patients, finalised prescriptions and appointments (not cancelled) per
 * clinic day, plus the upcoming appointments nobody has confirmed yet.
 */
export async function clinicTrends() {
  const now = new Date();
  const range = { gte: startOfClinicDay(now, 1 - TREND_DAYS * 2), lt: startOfClinicDay(now, 1) };
  const [patients, prescriptions, appointments, toConfirm] = await Promise.all([
    prisma.patient.findMany({ where: { createdAt: range }, select: { createdAt: true } }),
    // visitDate is set when a prescription is finalised.
    prisma.prescription.findMany({ where: { status: "finalized", visitDate: range }, select: { visitDate: true } }),
    prisma.appointment.findMany({ where: { status: { not: "cancelled" }, scheduledAt: range }, select: { scheduledAt: true } }),
    prisma.appointment.count({ where: { status: "pending", scheduledAt: { gte: now } } }),
  ]);
  const trend = (label, dates) => {
    const days = countByDay(dates, TREND_DAYS * 2, now);
    const sum = (list) => list.reduce((n, d) => n + d.count, 0);
    const recent = days.slice(TREND_DAYS);
    return {
      label,
      today: recent.at(-1).count,
      total: sum(recent),
      before: sum(days.slice(0, TREND_DAYS)),
      days: recent.map((d) => ({ day: formatWeekday(d.start), count: d.count })),
    };
  };
  return {
    trends: [
      trend("New patients today", patients.map((p) => p.createdAt)),
      trend("Prescriptions today", prescriptions.map((rx) => rx.visitDate)),
      trend("Appointments today", appointments.map((a) => a.scheduledAt)),
    ],
    toConfirm,
  };
}

export async function upcomingAppointments(limit = 6) {
  const now = new Date();
  const rows = await prisma.appointment.findMany({
    where: { status: OPEN_APPOINTMENT, scheduledAt: { gte: now } },
    select: { id: true, scheduledAt: true, status: true, patient: { select: { fullName: true } }, doctor: { select: { fullName: true } } },
    orderBy: { scheduledAt: "asc" },
    take: limit,
  });
  return rows.map((a) => ({ id: a.id, when: formatWhen(a.scheduledAt, now), status: a.status, patientName: a.patient.fullName, doctorName: a.doctor.fullName }));
}

export async function recentActivity(limit = 8) {
  const now = new Date();
  const rows = await prisma.auditLog.findMany({
    select: {
      id: true,
      action: true,
      createdAt: true,
      user: {
        select: {
          email: true,
          doctor: { select: { fullName: true } },
          receptionist: { select: { fullName: true } },
          patient: { select: { fullName: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map(({ id, action, createdAt, user: u }) => ({
    id,
    who: u?.doctor?.fullName ? `Dr. ${u.doctor.fullName}` : u?.receptionist?.fullName || u?.patient?.fullName || u?.email || "Unknown user",
    label: auditActionLabel(action),
    tone: auditActionTone(action),
    when: formatWhen(createdAt, now),
  }));
}

export async function newestDoctors(limit = 5) {
  const rows = await prisma.doctor.findMany({
    select: { id: true, fullName: true, specialization: true, createdAt: true, user: { select: { isActive: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map((d) => ({ id: d.id, fullName: d.fullName, specialization: d.specialization, active: Boolean(d.user?.isActive), added: formatDate(d.createdAt) }));
}

/** Lifetime totals, in one line. */
export async function clinicTotals() {
  const [patients, prescriptions, doctors, medicines, labTests] = await Promise.all([
    prisma.patient.count(),
    prisma.prescription.count({ where: { status: "finalized" } }),
    prisma.doctor.count(),
    prisma.medicine.count(),
    prisma.labTest.count(),
  ]);
  return [`${patients} patients`, `${prescriptions} finalised prescriptions`, `${doctors} doctors`, `${medicines} medicines`, `${labTests} lab tests`].join(" · ");
}

// ---------- Doctor (always scoped to `doctorId`) ----------

/** Today's appointments with the next patient and each row's next step (see planDay). */
export async function doctorSchedule(doctorId) {
  const now = new Date();
  const today = { gte: startOfClinicDay(now), lt: startOfClinicDay(now, 1) };
  const [appointments, prescriptions] = await Promise.all([
    prisma.appointment.findMany({
      where: { doctorId, scheduledAt: today },
      select: { id: true, scheduledAt: true, status: true, patientId: true, patient: { select: { fullName: true, patientCode: true } } },
      orderBy: [{ scheduledAt: "asc" }, { id: "asc" }],
    }),
    // Finalised today, or a draft started today.
    prisma.prescription.findMany({
      where: { doctorId, OR: [{ status: "finalized", visitDate: today }, { status: "draft", createdAt: today }] },
      select: { id: true, patientId: true, status: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const plan = planDay(appointments, prescriptions, now);
  const firstLater = plan.findIndex((a) => a.scheduledAt > now);
  return {
    now: formatClinicTime(now),
    // The "Now" line goes before this row (or after the last one).
    nowIndex: firstLater === -1 ? plan.length : firstLater,
    toSee: plan.filter((a) => a.state === "open" || a.state === "draft").length,
    finalisedToday: prescriptions.filter((rx) => rx.status === "finalized").length,
    appointments: plan.map((a) => ({
      id: a.id,
      time: formatClinicTime(a.scheduledAt),
      status: a.status,
      state: a.state,
      next: a.next,
      late: a.late,
      prescriptionId: a.prescriptionId,
      patientId: a.patientId,
      patientName: a.patient.fullName,
      patientCode: a.patient.patientCode,
    })),
  };
}

export async function doctorDrafts(doctorId, limit = 5) {
  const now = new Date();
  const where = { doctorId, status: "draft" };
  const [rows, count] = await Promise.all([
    prisma.prescription.findMany({ where, select: { id: true, createdAt: true, patient: { select: { fullName: true } } }, orderBy: { createdAt: "desc" }, take: limit }),
    prisma.prescription.count({ where }),
  ]);
  // Prescriptions have no updatedAt column; this is when the draft was started.
  return { count, drafts: rows.map((rx) => ({ id: rx.id, patientName: rx.patient.fullName, started: formatWhen(rx.createdAt, now) })) };
}

export async function doctorRecent(doctorId, limit = 5) {
  const [rows, patientsSeen] = await Promise.all([
    prisma.prescription.findMany({
      where: { doctorId, status: "finalized" },
      select: { id: true, prescriptionCode: true, visitDate: true, patient: { select: { fullName: true } } },
      orderBy: { visitDate: "desc" },
      take: limit,
    }),
    prisma.patient.count({ where: { prescriptions: { some: { doctorId } } } }),
  ]);
  return { patientsSeen, recent: rows.map((rx) => ({ id: rx.id, code: rx.prescriptionCode, patientName: rx.patient.fullName, date: formatDate(rx.visitDate) })) };
}

// ---------- Reception ----------

/** The day in figures, the next appointment, and past ones nobody closed. */
export async function receptionToday() {
  const now = new Date();
  const today = startOfClinicDay(now);
  const [rows, pastOpen] = await Promise.all([
    prisma.appointment.findMany({
      where: { status: { not: "cancelled" }, scheduledAt: { gte: today, lt: startOfClinicDay(now, 1) } },
      select: { scheduledAt: true, status: true, patientId: true, patient: { select: { fullName: true } }, doctor: { select: { fullName: true } } },
      orderBy: { scheduledAt: "asc" },
    }),
    prisma.appointment.count({ where: { status: OPEN_APPOINTMENT, scheduledAt: { lt: today } } }),
  ]);
  const toCome = rows.filter((a) => OPEN_STATUSES.includes(a.status) && a.scheduledAt >= now);
  const next = toCome[0];
  return {
    total: rows.length,
    toCome: toCome.length,
    toConfirm: rows.filter((a) => a.status === "pending").length,
    next: next ? { time: formatClinicTime(next.scheduledAt), patientId: next.patientId, patientName: next.patient.fullName, doctorName: next.doctor.fullName } : null,
    pastOpen,
  };
}
