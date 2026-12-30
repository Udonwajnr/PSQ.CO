import { authenticateStaff } from "@/server/auth/session";
import { respondWithCookies } from "@/server/http/cookies";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import {
  codeSchema,
  confirmTwoFactor,
  passwordOnlySchema,
  startTwoFactor,
  stopTwoFactor,
} from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** Begins setting up the caller's own two-step sign-in. */
export const POST = createRouteHandler(async (request) => {
  const actor = await authenticateStaff(request);
  const input = await parseJsonBody(request, passwordOnlySchema);
  await limitAttempts(request.headers, "password", actor.id);
  return startTwoFactor(actor, input, request.headers);
});

/** Turns it on with a first code. */
export const PUT = createRouteHandler(async (request) => {
  const actor = await authenticateStaff(request);
  const input = await parseJsonBody(request, codeSchema);
  await limitAttempts(request.headers, "code");
  return respondWithCookies({ enabled: true }, await confirmTwoFactor(actor, input, request.headers));
});

export const DELETE = createRouteHandler(async (request) => {
  const actor = await authenticateStaff(request);
  const input = await parseJsonBody(request, passwordOnlySchema);
  await limitAttempts(request.headers, "password", actor.id);
  return respondWithCookies({ enabled: false }, await stopTwoFactor(actor, input, request.headers));
});
