import { respondWithCookies } from "@/server/http/cookies";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { logIn, loginSchema } from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** `needsCode` means the password was right and POST /api/auth/two-factor must follow. */
export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, loginSchema);
  await limitAttempts(request.headers, "login", input.email);
  const { needsCode, cookies } = await logIn(input, request.headers);
  return respondWithCookies({ signedIn: !needsCode, needsCode }, cookies);
});
