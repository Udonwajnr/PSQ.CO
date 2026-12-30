import { after } from "next/server";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { emailOnlySchema, resendVerification } from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** Sends a new confirmation link if the address has an unconfirmed account. The answer never says. */
export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, emailOnlySchema);
  await limitAttempts(request.headers, "sendEmail", input.email);
  return Response.json({ data: await resendVerification(input, { defer: after }) }, { status: 202 });
});
