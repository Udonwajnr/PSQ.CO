import { after } from "next/server";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { findOrderSchema, sendOrderLink } from "@/server/modules/orders";
import { limitAttempts } from "@/server/security/rate-limit";

/** Emails the private link again. The answer is the same whether or not the order exists. */
export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, findOrderSchema);
  await limitAttempts(request.headers, "sendEmail", input.email);
  return Response.json({ data: await sendOrderLink(input, { defer: after }) }, { status: 202 });
});
