import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { subscribe, subscribeSchema } from "@/server/modules/inbox";
import { limitAttempts } from "@/server/security/rate-limit";

export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, subscribeSchema);
  await limitAttempts(request.headers, "newsletter");
  return Response.json({ data: await subscribe(input) }, { status: 201 });
});
