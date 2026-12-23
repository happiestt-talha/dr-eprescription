import { NextResponse } from "next/server";
import { apiRoute, isSameOrigin, jsonError } from "@/lib/api";
import { quickDoctors, quickPatients } from "@/lib/lists";

const MIN_LENGTH = 2;
const MAX_LENGTH = 100;

async function find(request, { session }) {
  if (!isSameOrigin(request)) return jsonError("Not authorized", 403);
  const text = await request.text();
  let q;
  try {
    q = text.length <= 2000 ? JSON.parse(text)?.q : null;
  } catch {
    q = null;
  }
  if (typeof q !== "string") return jsonError("Invalid request", 400);
  const query = q.trim().slice(0, MAX_LENGTH);
  if (query.length < MIN_LENGTH) return { people: [], more: false };
  return session.user.role === "admin" ? quickDoctors(query) : quickPatients(query);
}

/**
 * Quick search (Ctrl+K): patients for doctors and reception, doctors for
 * admins. Read-only, but a POST: names, phones and CNICs in a URL would end up
 * in server logs.
 */
export const POST = apiRoute({ roles: ["admin", "doctor", "receptionist"], withDoctor: true, start: find }, async (request, { session, started }) => {
  if (session.user.role === "doctor" && !session.doctorId) return jsonError("Your doctor profile isn't set up", 422);
  const result = await started;
  if (result instanceof Response) return result;
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
});
