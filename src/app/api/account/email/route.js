import { authenticate } from "@/server/auth/session";
import { unauthenticated } from "@/server/errors/app-error";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import {
  changeEmailSchema,
  confirmEmailChange,
  findSession,
  requestEmailChange,
  tokenOnlySchema,
} from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** Sends a link to the new address. */
export const POST = createRouteHandler(async (request) => {
  const actor = await authenticate(request);
  const input = await parseJsonBody(request, changeEmailSchema);
  await limitAttempts(request.headers, "password", actor.id);
  await limitAttempts(request.headers, "sendEmail", input.email);
  return requestEmailChange(actor, input);
});

/** Uses that link. */
export const PUT = createRouteHandler(async (request) => {
  const session = await findSession(request.headers);
  if (!session) throw unauthenticated();
  const input = await parseJsonBody(request, tokenOnlySchema);
  await limitAttempts(request.headers, "useToken", input.token);
  return confirmEmailChange(session.actor, input, session.sessionId);
});
