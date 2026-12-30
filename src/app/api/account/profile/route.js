import { unauthenticated } from "@/server/errors/app-error";
import { authenticate } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { findSession, updateProfile, updateProfileSchema } from "@/server/modules/identity";

export const GET = createRouteHandler(async (request) => {
  const session = await findSession(request.headers);
  if (!session) throw unauthenticated();
  return session.profile;
});

/** Name and phone only. Role, status and email cannot be changed here. */
export const PATCH = createRouteHandler(async (request) => {
  const actor = await authenticate(request);
  return updateProfile(actor, await parseJsonBody(request, updateProfileSchema));
});
