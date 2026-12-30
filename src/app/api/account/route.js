import { authenticate } from "@/server/auth/session";
import { respondWithCookies } from "@/server/http/cookies";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { deleteAccount, logOut, passwordOnlySchema } from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** Erases the caller's own account. */
export const DELETE = createRouteHandler(async (request) => {
  const actor = await authenticate(request);
  const input = await parseJsonBody(request, passwordOnlySchema);
  await limitAttempts(request.headers, "password", actor.id);
  const answer = await deleteAccount(actor, input);
  return respondWithCookies(answer, await logOut(request.headers));
});
