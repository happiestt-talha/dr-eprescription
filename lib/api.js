import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { requireRole, ALL_ROLES } from "@/lib/auth-guards";
import { isUuid } from "@/lib/rules";

// Helpers for route handlers (app/api/**): the same guarantees server actions
// get from requireRole + safely(), but as HTTP responses.

export const jsonError = (error, status) => NextResponse.json({ error }, { status });

/**
 * True when the request comes from our own pages. Handlers that write must
 * check it: unlike server actions, route handlers have no built-in check.
 */
export function isSameOrigin(request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return Boolean(origin) && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Wraps a GET/POST handler: validates the `[id]` param (404 for anything that
 * isn't a UUID), resolves the session with the same checks as requireRole
 * (active account, no pending password change), and turns unexpected errors
 * into a JSON 500 instead of an unhandled crash. `withDoctor` adds
 * `session.doctorId` (see requireRole).
 * `start(request, { session })` begins slow reads beside the full check, which
 * itself takes a database trip. It only runs for a signed-in user with the
 * right role; the handler gets its promise as `started`, and only once the
 * full check has passed. Never write in it.
 *
 *   export const GET = apiRoute({ roles: ["admin"] }, async (request, { id, session }) => …)
 */
export function apiRoute({ roles = ALL_ROLES, withDoctor = false, start } = {}, handler) {
  return async (request, context) => {
    try {
      const params = context?.params ? await context.params : {};
      if ("id" in params && !isUuid(params.id)) return jsonError("Not found", 404);
      let started;
      if (start) {
        const signedIn = await auth();
        if (!signedIn || !roles.includes(signedIn.user.role)) return jsonError("Not authorized", 403);
        started = Promise.resolve(start(request, { ...params, session: signedIn }));
        started.catch(() => {}); // handled where it's awaited, unless access is refused first
      }
      let session;
      try {
        session = await requireRole(...roles, { withDoctor });
      } catch (err) {
        // Only a real refusal is a 403; a database problem is a 500 below.
        if (!["Not authorized", "Password change required"].includes(err?.message)) throw err;
        return jsonError("Not authorized", 403);
      }
      return await handler(request, { ...params, session, started });
    } catch (err) {
      console.error(`API ${request.method} ${new URL(request.url).pathname} failed:`, err);
      return jsonError("Something went wrong. Please try again.", 500);
    }
  };
}
