// Pure helpers behind components/ui/data-list.jsx: in-browser search,
// filters, sorting and pagination over rows a page already loaded. No React, so they
// can be tested in plain node.

import { normalizeText } from "@/lib/search";

export const PAGE_SIZES = [10, 25, 50, 100];
export const DEFAULT_PAGE_SIZE = 25;

// Pakistani mobiles are stored as +923…, shown as 0300-…, typed any way:
// compare on the national digits ("3001234567").
function phoneDigits(s) {
  return String(s ?? "").replace(/\D/g, "").replace(/^(0092|92|0)(?=3)/, "");
}

/**
 * Every word of the query must appear in the row's `searchText` (case- and
 * accent-insensitive). A query of 4+ digits also matches phone numbers
 * however they are written.
 */
export function rowMatches(row, query) {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = row._search ?? (row._search = normalizeText(row.searchText ?? ""));
  if (words.every((w) => text.includes(w))) return true;
  const digits = phoneDigits(query);
  if (digits.length >= 4 && /^[\d\s+()-]+$/.test(query.trim())) {
    const rowDigits = row._digits ?? (row._digits = String(row.searchText ?? "").split(/\s+/).map(phoneDigits).join(" "));
    return rowDigits.includes(digits);
  }
  return false;
}

/**
 * Applies the active filters ({ key: value }, "" = all) and the query.
 * `filterDefs` is [{ key, value: (row) => string }] (defaults to row[key]).
 */
export function filterRows(rows, { query = "", filters = {}, filterDefs = [] } = {}) {
  const active = filterDefs.filter((f) => filters[f.key]);
  if (!query.trim() && !active.length) return rows;
  return rows.filter(
    (row) => active.every((f) => String(f.value ? f.value(row) : row[f.key]) === String(filters[f.key])) && rowMatches(row, query)
  );
}

/**
 * Where `query` matches inside `text`: [[start, end], …], in order and without
 * overlaps. Follows the rules of rowMatches (words, accents, phone digits).
 */
export function matchRanges(text, query) {
  const source = String(text ?? "");
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!source || !words.length) return [];

  // The text as the search sees it, and which original character each piece came from.
  const chars = [];
  let at = 0;
  for (const ch of source) {
    chars.push({ start: at, end: at + ch.length, norm: normalizeText(ch) });
    at += ch.length;
  }
  const collect = (pieces, needle) => {
    const joined = pieces.map((p) => p.value).join("");
    const owner = pieces.flatMap((p) => Array.from({ length: p.value.length }, () => p.index));
    const found = [];
    for (let i = joined.indexOf(needle); i !== -1; i = joined.indexOf(needle, i + needle.length)) {
      const first = owner[i];
      let last = owner[i + needle.length - 1];
      while (last + 1 < chars.length && chars[last + 1].norm === "") last += 1; // keep an accent with its letter
      found.push([chars[first].start, chars[last].end]);
    }
    return found;
  };

  const pieces = chars.map((c, index) => ({ value: c.norm, index }));
  const ranges = words.flatMap((w) => collect(pieces, w));

  const digits = phoneDigits(query);
  if (digits.length >= 4 && /^[\d\s+()-]+$/.test(query.trim())) {
    // Digits only count together within one word, so a date never matches.
    const values = chars.map((c, index) => ({ value: /\d/.test(c.norm) ? c.norm : /\s/.test(c.norm) ? " " : "", index }));
    ranges.push(...collect(values, digits));
  }

  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged = [];
  for (const [start, end] of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && start <= prev[1]) prev[1] = Math.max(prev[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

/** "name" → { key: "name", dir: "asc" }, "-name" → descending, anything else → null. */
export function parseSort(value) {
  const m = /^(-?)([A-Za-z]+)$/.exec(String(value ?? ""));
  return m ? { key: m[2], dir: m[1] ? "desc" : "asc" } : null;
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
const isBlank = (v) => v === null || v === undefined || v === "";

/**
 * A sorted copy of `rows` by the raw value in `row[field]` (numbers as numbers,
 * text ignoring capitals and accents). Blanks come last in both directions and
 * equal rows keep the list's usual order.
 */
export function sortRows(rows, field, dir = "asc") {
  const sign = dir === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = a[field];
    const y = b[field];
    if (isBlank(x) || isBlank(y)) return Number(isBlank(x)) - Number(isBlank(y));
    return sign * (typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y)));
  });
}

/** Clamps `page` and slices one page. */
export function paginate(rows, page, pageSize) {
  const total = rows.length;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, Math.floor(Number(page)) || 1), lastPage);
  const start = (current - 1) * pageSize;
  return { rows: rows.slice(start, start + pageSize), page: current, lastPage, total, from: total ? start + 1 : 0, to: Math.min(start + pageSize, total) };
}

/** Page numbers to show, with "…" gaps: [1, "…", 4, 5, 6, "…", 20]. */
export function pageWindow(page, lastPage, spread = 1) {
  if (lastPage <= 7) return Array.from({ length: lastPage }, (_, i) => i + 1);
  const out = [1];
  const start = Math.max(2, page - spread);
  const end = Math.min(lastPage - 1, page + spread);
  if (start > 2) out.push("…");
  for (let p = start; p <= end; p++) out.push(p);
  if (end < lastPage - 1) out.push("…");
  out.push(lastPage);
  return out;
}

export function parsePageSize(value) {
  const n = Number(value);
  return PAGE_SIZES.includes(n) ? n : DEFAULT_PAGE_SIZE;
}

/** Initial DataList state from a page's searchParams: q, page, size, sort and the given filter keys. */
export function listStateFrom(params = {}, filterKeys = []) {
  const one = (v) => (Array.isArray(v) ? v[0] : v)
  const state = { q: (one(params.q) ?? "").slice(0, 100), page: one(params.page), size: one(params.size), sort: one(params.sort) ?? "" }
  for (const key of filterKeys) state[key] = one(params[key]) ?? ""
  return state
}
