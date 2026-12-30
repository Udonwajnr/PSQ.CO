import { after } from "next/server";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { resetPassword, resetPasswordSchema } from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** Signs every device out. The visitor then signs in with the new password. */
export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, resetPasswordSchema);
  await limitAttempts(request.headers, "useToken", input.token);
  return resetPassword(input, { defer: after });
});
