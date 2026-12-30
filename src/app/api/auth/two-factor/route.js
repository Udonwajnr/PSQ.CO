import { respondWithCookies } from "@/server/http/cookies";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { codeSchema, finishLogIn } from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** The second step of signing in. */
export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, codeSchema);
  await limitAttempts(request.headers, "code");
  return respondWithCookies({ signedIn: true }, await finishLogIn(input, request.headers));
});
