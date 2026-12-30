import { after } from "next/server";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { contactSchema, receiveMessage } from "@/server/modules/inbox";
import { limitAttempts } from "@/server/security/rate-limit";

export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, contactSchema);
  await limitAttempts(request.headers, "contact", input.email);
  return Response.json({ data: await receiveMessage(input, { defer: after }) }, { status: 201 });
});
