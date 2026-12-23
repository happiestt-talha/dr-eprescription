import { NextResponse } from "next/server";
import { apiRoute, isSameOrigin, jsonError } from "@/lib/api";
import { ActionError, FieldErrors } from "@/lib/action-errors";
import { DraftConflict, autosaveDraft, readPrescription, versionsOf } from "@/lib/prescriptions";
import { formatTime } from "@/lib/datetime";
import { isUuid } from "@/lib/rules";

const MAX_BODY = 400_000;
const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

/**
 * Draft autosave. A route rather than a server action because actions run one
 * at a time in the browser (a slow autosave would hold up Save and Finalise),
 * and because a keepalive request can finish while the tab closes.
 * It only ever writes drafts; see autosaveDraft().
 */
export const PUT = apiRoute({ roles: ["doctor"], withDoctor: true }, async (request, { id, session }) => {
  if (!isSameOrigin(request)) return jsonError("Not authorized", 403);

  const text = await request.text();
  if (text.length > MAX_BODY) return jsonError("This draft is too large to save", 413);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return jsonError("Invalid request", 400);
  }
  if (!isObject(body) || !isObject(body.data) || !isUuid(body.patientId)) return jsonError("Invalid request", 400);

  const { doctorId } = session;
  if (!doctorId) return jsonError("Your doctor profile isn't set up", 422);

  try {
    // Someone else signed in since the form was opened (shared computer).
    if (body.doctorId !== doctorId) throw new DraftConflict("account");

    const input = await readPrescription(body.data, { autosave: true });
    const version = await autosaveDraft({
      id,
      doctorId,
      userId: session.user.id,
      patientId: body.patientId,
      input,
      base: typeof body.base === "string" ? body.base : null,
      sent: await versionsOf(body.sent),
    });
    return NextResponse.json({ version, savedAt: formatTime(new Date()) });
  } catch (err) {
    if (err instanceof DraftConflict) return NextResponse.json({ conflict: err.reason }, { status: 409 });
    if (err instanceof FieldErrors) return NextResponse.json({ error: err.message, fields: Object.keys(err.fields).length }, { status: 422 });
    if (err instanceof ActionError) return jsonError(err.message, 422);
    throw err;
  }
});
