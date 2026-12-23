// What a patient's free-text allergies field means. Pure: browser and server.

const NONE = new Set(["no", "nil", "none", "none known", "no allergies", "no allergy", "no known allergies", "no known allergy", "no known drug allergies", "no known drug allergy", "nka", "nkda"]);

/**
 * - "missing": nothing recorded, so nobody may have asked
 * - "none": recorded as having none (exact phrases only)
 * - "present": anything else, including "None except penicillin"
 */
export function allergyStatus(text) {
  const t = String(text ?? "").trim().toLowerCase().replace(/[.\s]+$/, "").replace(/\s+/g, " ");
  if (!t) return "missing";
  return NONE.has(t) ? "none" : "present";
}
