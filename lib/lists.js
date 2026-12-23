import { prisma } from "@/lib/db";
import { ageFromDob, formatAge, formatCalendarDate, formatDate, formatDateTime, toClinicInputValue, startOfClinicDay } from "@/lib/datetime";
import { formatPhoneDisplay } from "@/lib/sanitize";
import { parseSort } from "@/lib/list-state";

// Loaders for every list in the app. Each returns plain display rows (strings
// only, formatted here on the server) plus a `searchText` per row, for
// components/ui/data-list.jsx to search, filter and paginate in the browser.
//
// Rules:
// - `select` only what is displayed; never `include: true` (privacy and size).
// - Small lists (up to LIST_CAP rows) are sent whole, so search, filters and
//   paging are instant in the browser. Bigger ones are served one page at a
//   time (`server` describes the page) and searched on the database instead.
//   Either way nothing is silently truncated.
// - Dates, ages and statuses also get a raw `…Sort` value, because their display
//   text doesn't sort correctly. `sorts` lists the columns a big list may be
//   sorted by on the database; never one that reveals a hidden field.
// - Only fields the page shows may go into `searchText` (or the DB search).

/** Most rows a list sends to the browser at once (about 100 KB of lean rows). */
export const LIST_CAP = 500;
export const SERVER_PAGE_SIZE = 25;

const join = (...parts) => parts.filter(Boolean).join(" ");
const flip = (dir) => (dir === "asc" ? "desc" : "asc");
/** Order by a column that may be empty: blanks last, as in the browser. */
const blanksLast = (sort) => ({ sort, nulls: "last" });
const timeOf = (date) => date?.getTime() ?? null;

// Sorted in the order the database enums are declared, so both modes agree.
const PRESCRIPTION_STATUSES = ["draft", "finalized"];
const REPORT_FORMATS = ["pdf", "csv"];
const APPOINTMENT_STATUSES = ["pending", "confirmed", "completed", "cancelled"];

const contains = (value) => ({ contains: value, mode: "insensitive" });

/**
 * Prisma condition for a typed search: every word somewhere in the row, in any
 * order (as the browser does), or the whole text as typed ("0300 1234567").
 * `search(text)` returns the `OR` conditions for one piece of text.
 */
function searchCondition(search, query) {
  const words = query.split(/\s+/).filter(Boolean).slice(0, 8);
  if (words.length < 2) return { OR: search(query) };
  return { OR: [{ AND: words.map((word) => ({ OR: search(word) })) }, ...search(query)] };
}

/**
 * Whole list when it's small, one server page otherwise.
 * `search(q)` returns the Prisma `OR` conditions for a server-side search.
 * `sorts` maps a column key to (dir) => Prisma `orderBy`, the only sorts allowed.
 * Returns { rows, total, server } where `server` is null in the normal case.
 */
async function loadList(model, { where = {}, select, orderBy, search, sorts = {}, q = "", page = 1, sort = "" }) {
  // One row over the cap tells us the list is too big, so the normal case
  // needs no separate count (each database round trip is slow).
  const all = await model.findMany({ where, select, orderBy, take: LIST_CAP + 1 });
  if (all.length <= LIST_CAP) return { rows: all, total: all.length, server: null };

  const wanted = parseSort(sort);
  const sortBy = wanted && Object.hasOwn(sorts, wanted.key) ? wanted : null;
  // The id settles ties, so no row repeats or goes missing between pages.
  const order = [...(sortBy ? [sorts[sortBy.key](sortBy.dir)] : []), ...[orderBy].flat(), { id: "asc" }];

  const query = String(q || "").trim().slice(0, 100);
  const searching = Boolean(query && search);
  const searchWhere = searching ? { AND: [where, searchCondition(search, query)] } : where;
  const [total, found] = await Promise.all([model.count({ where }), searching ? model.count({ where: searchWhere }) : null]);
  const matching = found ?? total;
  const lastPage = Math.max(1, Math.ceil(matching / SERVER_PAGE_SIZE));
  const current = Math.min(Math.max(1, Math.floor(Number(page)) || 1), lastPage);
  const rows = await model.findMany({ where: searchWhere, select, orderBy: order, take: SERVER_PAGE_SIZE, skip: (current - 1) * SERVER_PAGE_SIZE });
  return { rows, total, server: { total: matching, page: current, pageSize: SERVER_PAGE_SIZE, query, sort: sortBy ? sort : "", sortable: Object.keys(sorts) } };
}

// ---------- Patients ----------

const PATIENT_SELECT = { id: true, fullName: true, patientCode: true, phone: true, cnic: true, gender: true, age: true, dateOfBirth: true, dobEstimated: true };

function patientRow(p) {
  const phone = formatPhoneDisplay(p.phone);
  return {
    id: p.id,
    fullName: p.fullName,
    patientCode: p.patientCode,
    phone,
    cnic: p.cnic || "",
    gender: p.gender,
    ageLabel: formatAge(p, { short: true }),
    ageSort: p.dateOfBirth ? ageFromDob(p.dateOfBirth) : p.age ?? null,
    searchText: join(p.fullName, p.patientCode, phone, p.phone, p.cnic),
  };
}

// Digits typed on their own can be a phone or CNIC, however they are written.
function patientSearch(query) {
  const digits = /^[\d\s+()-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  const phone = digits.replace(/^(0092|92|0)(?=3)/, "");
  const cnic = [digits.slice(0, 5), digits.slice(5, 12), digits.slice(12)].filter(Boolean).join("-");
  return [
    { fullName: contains(query) },
    { patientCode: contains(query) },
    { cnic: { contains: query } },
    ...(phone.length >= 4 ? [{ phone: { contains: phone } }] : []),
    ...(digits.length > 5 ? [{ cnic: { startsWith: cnic } }] : []),
  ];
}

/** The patient directory, A–Z (server search: name, phone, CNIC, code). */
export async function patientRows({ q = "", page = 1, sort } = {}) {
  const { rows, total, server } = await loadList(prisma.patient, {
    sort,
    sorts: {
      fullName: (dir) => ({ fullName: dir }),
      patientCode: (dir) => ({ patientCode: dir }),
      // Youngest first means the latest date of birth first.
      ageLabel: (dir) => ({ dateOfBirth: blanksLast(flip(dir)) }),
    },
    select: PATIENT_SELECT,
    orderBy: [{ fullName: "asc" }, { patientCode: "asc" }],
    q,
    page,
    search: patientSearch,
  });
  return { rows: rows.map(patientRow), total, server };
}

// ---------- Doctors ----------

const doctorSearch = (query) => [{ fullName: contains(query) }, { specialization: contains(query) }, { registrationNo: contains(query) }, { clinicName: contains(query) }, { user: { email: contains(query) } }];

export async function doctorRows({ q, page, sort } = {}) {
  const { rows, total, server } = await loadList(prisma.doctor, {
    q,
    page,
    sort,
    sorts: {
      fullName: (dir) => ({ fullName: dir }),
      specialization: (dir) => ({ specialization: dir }),
      registrationNo: (dir) => ({ registrationNo: dir }),
      clinicName: (dir) => ({ clinicName: dir }),
      status: (dir) => ({ user: { isActive: flip(dir) } }),
    },
    search: doctorSearch,
    select: {
      id: true,
      fullName: true,
      specialization: true,
      registrationNo: true,
      phone: true,
      clinicName: true,
      user: { select: { email: true, isActive: true } },
    },
    orderBy: { fullName: "asc" },
  });
  return {
    total,
    server,
    rows: rows.map((d) => ({
      id: d.id,
      fullName: d.fullName,
      specialization: d.specialization || "",
      registrationNo: d.registrationNo,
      phone: d.phone ? formatPhoneDisplay(d.phone) : "",
      clinicName: d.clinicName || "",
      email: d.user.email,
      isActive: d.user.isActive,
      status: d.user.isActive ? "active" : "inactive",
      searchText: join(d.fullName, d.specialization, d.registrationNo, d.clinicName, d.user.email, d.phone),
    })),
  };
}

/** Doctors for pickers (booking, reschedule, report filter): id + label only. */
export async function doctorPickerItems({ activeOnly = true } = {}) {
  const doctors = await prisma.doctor.findMany({
    where: activeOnly ? { user: { isActive: true } } : {},
    select: { id: true, fullName: true, specialization: true },
    orderBy: { fullName: "asc" },
  });
  return doctors.map((d) => ({ value: d.id, label: `Dr. ${d.fullName}`, detail: d.specialization || "" }));
}

// ---------- Quick search (app/api/search) ----------

const QUICK_RESULTS = 8;

/** The first few matches, names that start with the search first. `more` = there are others. */
async function quickFind(model, { search, query, select }) {
  const find = (where, take) => model.findMany({ where, select, orderBy: [{ fullName: "asc" }, { id: "asc" }], take });
  // Asked separately: a common name could otherwise push the best match off the list.
  const [starting, matching] = await Promise.all([
    find({ fullName: { startsWith: query, mode: "insensitive" } }, QUICK_RESULTS + 1),
    find(searchCondition(search, query), QUICK_RESULTS + 1),
  ]);
  const found = [...new Map([...starting, ...matching].map((row) => [row.id, row])).values()];
  return { rows: found.slice(0, QUICK_RESULTS), more: found.length > QUICK_RESULTS };
}

/** Patients for quick search. A CNIC can be searched but isn't returned. */
export async function quickPatients(query) {
  const { rows, more } = await quickFind(prisma.patient, {
    search: patientSearch,
    query,
    select: { id: true, fullName: true, patientCode: true, phone: true, gender: true, age: true, dateOfBirth: true, dobEstimated: true },
  });
  return {
    more,
    people: rows.map((p) => ({ id: p.id, name: p.fullName, code: p.patientCode, phone: formatPhoneDisplay(p.phone), about: `${p.gender} · ${formatAge(p, { short: true })}` })),
  };
}

/** Doctors for quick search (admin). */
export async function quickDoctors(query) {
  const { rows, more } = await quickFind(prisma.doctor, {
    search: doctorSearch,
    query,
    select: { id: true, fullName: true, specialization: true, user: { select: { isActive: true } } },
  });
  return { more, people: rows.map((d) => ({ id: d.id, name: d.fullName, about: d.specialization || "", inactive: !d.user.isActive })) };
}

// ---------- Catalogs ----------

export async function medicineRows({ q, page, sort } = {}) {
  const { rows, total, server } = await loadList(prisma.medicine, {
    q,
    page,
    sort,
    sorts: {
      name: (dir) => ({ name: dir }),
      genericName: (dir) => ({ genericName: blanksLast(dir) }),
      dosageForm: (dir) => ({ dosageForm: blanksLast(dir) }),
      manufacturer: (dir) => ({ manufacturer: blanksLast(dir) }),
    },
    search: (query) => [{ name: contains(query) }, { genericName: contains(query) }, { strength: contains(query) }, { manufacturer: contains(query) }, { dosageForm: contains(query) }],
    select: { id: true, name: true, genericName: true, dosageForm: true, strength: true, manufacturer: true },
    orderBy: { name: "asc" },
  });
  return { total, server, rows: rows.map((m) => ({ ...m, searchText: join(m.name, m.genericName, m.dosageForm, m.strength, m.manufacturer) })) };
}

export async function labTestRows({ q, page, sort } = {}) {
  const { rows, total, server } = await loadList(prisma.labTest, {
    q,
    page,
    sort,
    sorts: {
      name: (dir) => ({ name: dir }),
      category: (dir) => ({ category: blanksLast(dir) }),
    },
    search: (query) => [{ name: contains(query) }, { category: contains(query) }, { normalRange: contains(query) }],
    select: { id: true, name: true, category: true, normalRange: true },
    orderBy: { name: "asc" },
  });
  return { total, server, rows: rows.map((t) => ({ ...t, searchText: join(t.name, t.category, t.normalRange) })) };
}

// ---------- Prescriptions ----------

const RX_LIST_SELECT = {
  id: true,
  prescriptionCode: true,
  status: true,
  visitDate: true,
  createdAt: true,
  diagnosis: true,
  doctorId: true,
  doctor: { select: { fullName: true } },
  patient: { select: { fullName: true, patientCode: true } },
};

/** The signed-in doctor's drafts, newest first. */
export async function draftRows(doctorId, { q, page, sort } = {}) {
  const { rows, total, server } = await loadList(prisma.prescription, {
    q,
    page,
    sort,
    sorts: {
      patientName: (dir) => ({ patient: { fullName: dir } }),
      patientCode: (dir) => ({ patient: { patientCode: dir } }),
      started: (dir) => ({ createdAt: dir }),
      diagnosis: (dir) => ({ diagnosis: blanksLast(dir) }),
    },
    search: (query) => [{ prescriptionCode: contains(query) }, { diagnosis: contains(query) }, { patient: { fullName: contains(query) } }, { patient: { patientCode: contains(query) } }],
    where: { doctorId, status: "draft" },
    select: RX_LIST_SELECT,
    orderBy: { createdAt: "desc" },
  });
  return {
    total,
    server,
    rows: rows.map((rx) => ({
      id: rx.id,
      patientName: rx.patient.fullName,
      patientCode: rx.patient.patientCode,
      prescriptionCode: rx.prescriptionCode || "",
      started: formatDate(rx.createdAt),
      startedSort: timeOf(rx.createdAt),
      diagnosis: rx.diagnosis || "",
      searchText: join(rx.patient.fullName, rx.patient.patientCode, rx.prescriptionCode, rx.diagnosis, formatDate(rx.createdAt)),
    })),
  };
}

/**
 * A patient's prescription history.
 * - viewer "doctor": own prescriptions (any status) and other doctors'
 *   finalized ones; other doctors' diagnoses are never sent.
 * - viewer "receptionist": finalized prescriptions only, no diagnoses.
 * - viewer "patient": finalized only, with diagnoses (their own record).
 */
export async function historyRows(patientId, { viewer, doctorId, q, page, sort } = {}) {
  const where =
    viewer === "doctor"
      ? { patientId, OR: [{ doctorId }, { status: "finalized" }] }
      : { patientId, status: "finalized" };
  const { rows, total, server } = await loadList(prisma.prescription, {
    q,
    page,
    sort,
    sorts: {
      date: (dir) => ({ visitDate: dir }),
      prescriptionCode: (dir) => ({ prescriptionCode: dir }),
      doctorName: (dir) => ({ doctor: { fullName: dir } }),
      // A doctor's view hides other doctors' diagnoses, and the order would hint at them.
      ...(viewer === "patient" ? { diagnosis: (dir) => ({ diagnosis: blanksLast(dir) }) } : {}),
      ...(viewer === "doctor" ? { status: (dir) => ({ status: dir }) } : {}),
    },
    // Diagnoses are searchable only where they're shown (own / patient's own).
    search: (query) => [
      { prescriptionCode: contains(query) },
      { doctor: { fullName: contains(query) } },
      ...(viewer === "patient" ? [{ diagnosis: contains(query) }] : viewer === "doctor" ? [{ doctorId, diagnosis: contains(query) }] : []),
    ],
    where,
    select: RX_LIST_SELECT,
    orderBy: { visitDate: "desc" },
  });
  return {
    total,
    server,
    rows: rows.map((rx) => {
      const mine = viewer === "doctor" && rx.doctorId === doctorId;
      const showDiagnosis = mine || viewer === "patient";
      return {
        id: rx.id,
        prescriptionCode: rx.prescriptionCode || "",
        status: rx.status,
        statusSort: PRESCRIPTION_STATUSES.indexOf(rx.status),
        date: formatDate(rx.visitDate),
        dateSort: timeOf(rx.visitDate),
        doctorName: `Dr. ${rx.doctor.fullName}`,
        diagnosis: showDiagnosis ? rx.diagnosis || "" : "",
        mine,
        owner: mine ? "mine" : "others",
        searchText: join(rx.prescriptionCode, rx.doctor.fullName, rx.status, formatDate(rx.visitDate), showDiagnosis ? rx.diagnosis : ""),
      };
    }),
  };
}

// ---------- Appointments ----------

/** Upcoming (today onwards, soonest first) or past (most recent first). */
export async function appointmentRows({ past = false, q, page, sort } = {}) {
  const today = startOfClinicDay();
  const { rows, total, server } = await loadList(prisma.appointment, {
    q,
    page,
    sort,
    sorts: {
      when: (dir) => ({ scheduledAt: dir }),
      patientName: (dir) => ({ patient: { fullName: dir } }),
      doctorName: (dir) => ({ doctor: { fullName: dir } }),
      status: (dir) => ({ status: dir }),
    },
    search: (query) => [{ patient: { fullName: contains(query) } }, { patient: { patientCode: contains(query) } }, { doctor: { fullName: contains(query) } }],
    where: { scheduledAt: past ? { lt: today } : { gte: today } },
    select: {
      id: true,
      status: true,
      scheduledAt: true,
      patientId: true,
      doctorId: true,
      patient: { select: { fullName: true, patientCode: true } },
      doctor: { select: { fullName: true } },
    },
    orderBy: { scheduledAt: past ? "desc" : "asc" },
  });
  return {
    total,
    server,
    rows: rows.map((a) => {
      const when = formatDateTime(a.scheduledAt);
      return {
        id: a.id,
        status: a.status,
        statusSort: APPOINTMENT_STATUSES.indexOf(a.status),
        when,
        whenSort: timeOf(a.scheduledAt),
        // Exactly what AppointmentActions needs, nothing more.
        action: { id: a.id, status: a.status, doctorId: a.doctorId, scheduledAtInput: toClinicInputValue(a.scheduledAt) },
        patientId: a.patientId,
        patientName: a.patient.fullName,
        patientCode: a.patient.patientCode,
        doctorId: a.doctorId,
        doctorName: `Dr. ${a.doctor.fullName}`,
        searchText: join(a.patient.fullName, a.patient.patientCode, a.doctor.fullName, a.status, when),
      };
    }),
  };
}

// ---------- Reports ----------

export async function reportRows({ q, page, sort } = {}) {
  const { rows, total, server } = await loadList(prisma.report, {
    q,
    page,
    sort,
    sorts: {
      reportType: (dir) => ({ reportType: dir }),
      generated: (dir) => ({ generatedAt: dir }),
      format: (dir) => ({ format: dir }),
    },
    search: (query) => [{ reportType: contains(query) }, { format: contains(query) }],
    select: { id: true, reportType: true, format: true, generatedAt: true, fileUrl: true, filters: true },
    orderBy: { generatedAt: "desc" },
  });
  return {
    total,
    server,
    rows: rows.map((r) => {
      const f = r.filters || {};
      const range = f.from || f.to ? `${f.from ? formatCalendarDate(`${f.from}T00:00:00Z`) : "start"} – ${f.to ? formatCalendarDate(`${f.to}T00:00:00Z`) : "today"}` : "All dates";
      return {
        id: r.id,
        reportType: r.reportType,
        format: r.format,
        formatSort: REPORT_FORMATS.indexOf(r.format),
        generated: formatDateTime(r.generatedAt),
        generatedSort: timeOf(r.generatedAt),
        range,
        fileUrl: r.fileUrl,
        searchText: join(r.reportType, r.format, formatDateTime(r.generatedAt), range),
      };
    }),
  };
}

// ---------- Prescription form ----------

/** The medicine and lab-test pickers: only what the form shows and searches. */
export async function prescriptionCatalogs() {
  const [medicines, labTests] = await Promise.all([
    prisma.medicine.findMany({
      select: { id: true, name: true, genericName: true, dosageForm: true, strength: true, manufacturer: true },
      orderBy: { name: "asc" },
    }),
    prisma.labTest.findMany({ select: { id: true, name: true, category: true }, orderBy: { name: "asc" } }),
  ]);
  return { medicines, labTests };
}

/**
 * The medicines of this doctor's latest finalised prescription for a patient,
 * for "Repeat" in the prescription form; null when there is none. `patient` is
 * a Prisma filter, so the edit page can ask by draft id without waiting to
 * learn the patient. Other doctors' prescriptions are never offered.
 */
export async function lastMedicines(doctorId, patient) {
  const rx = await prisma.prescription.findFirst({
    where: { doctorId, patient, status: "finalized", medicines: { some: {} } },
    orderBy: { visitDate: "desc" },
    select: {
      visitDate: true,
      medicines: { select: { medicineId: true, dosage: true, frequency: true, duration: true, instructions: true } },
    },
  });
  return rx && { date: formatDate(rx.visitDate), medicines: rx.medicines.map((m) => ({ ...m, instructions: m.instructions || "" })) };
}

export const PATIENT_HEADER_SELECT = { id: true, fullName: true, patientCode: true, gender: true, dateOfBirth: true, dobEstimated: true, age: true };
