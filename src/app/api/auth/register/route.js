import { after } from "next/server";
import { respondWithCookies } from "@/server/http/cookies";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { register, registerSchema } from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** Opens a customer account and signs in. 409 when the address already has one. */
export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, registerSchema);
  await limitAttempts(request.headers, "register", input.email);
  return respondWithCookies({ signedIn: true }, await register(input, request.headers, { defer: after }));
});
