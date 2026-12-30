import { after } from "next/server";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { register, registerSchema } from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** Opens a customer account. The answer is the same when the address already has one. */
export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, registerSchema);
  await limitAttempts(request.headers, "register", input.email);
  return Response.json({ data: await register(input, { defer: after }) }, { status: 202 });
});
