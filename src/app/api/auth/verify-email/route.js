import { respondWithCookies } from "@/server/http/cookies";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { verifyEmail, verifyEmailSchema } from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** Confirms the address and signs in. POST, so mail scanners that open links do not use them up. */
export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, verifyEmailSchema);
  await limitAttempts(request.headers, "useToken", input.token);
  return respondWithCookies({ verified: true, signedIn: true }, await verifyEmail(input, request.headers));
});
