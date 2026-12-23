import { AllergyNotice } from "@/components/patients/allergy-notice";

/**
 * The last look before a prescription becomes permanent: who it's for, their
 * allergies, and every medicine and test exactly as entered. Scrolls on its
 * own, so the dialog's buttons stay in view.
 */
export function FinaliseSummary({ patient, medicines, labTests }) {
  const seen = new Set();
  const repeated = medicines.map(({ medicineId }) => seen.size === seen.add(medicineId).size);

  return (
    // Focusable, so it can be scrolled from the keyboard.
    <div tabIndex={0} role="region" aria-label="Prescription summary" className="-mx-4 -mb-4 min-h-0 flex-1 space-y-4 overflow-y-auto border-t px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset">
      <p className="text-sm font-medium [overflow-wrap:anywhere]">
        {patient.name} <span className="font-mono text-xs font-normal text-muted-foreground">{patient.code}</span>
      </p>
      <AllergyNotice allergies={patient.allergies} />

      <section>
        <h3 className="text-sm text-muted-foreground">Medicines</h3>
        {medicines.length ? (
          <ol className="mt-1 divide-y">
            {medicines.map((m, i) => (
              <li key={m.id} className="flex gap-2.5 py-2 text-sm [overflow-wrap:anywhere]">
                <span className="w-5 shrink-0 text-right text-muted-foreground tabular-nums">{i + 1}.</span>
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{m.name}</p>
                  <p className="text-foreground">{[m.dosage, m.frequency, m.duration].filter(Boolean).join(" · ")}</p>
                  {m.instructions ? <p className="text-muted-foreground">{m.instructions}</p> : null}
                  {repeated[i] ? <p className="text-xs font-medium text-warning-strong">Listed more than once</p> : null}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-1 text-sm">No medicines on this prescription.</p>
        )}
      </section>

      {labTests.length ? (
        <section>
          <h3 className="text-sm text-muted-foreground">Lab tests</h3>
          <ul className="mt-1 divide-y">
            {labTests.map((t) => (
              <li key={t.id} className="py-2 text-sm [overflow-wrap:anywhere]">
                <span className="font-medium">{t.name}</span>
                {t.instructions ? <span className="text-muted-foreground"> · {t.instructions}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
