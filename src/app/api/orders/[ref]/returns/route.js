import { getOptionalActor } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { requestReturn, returnRequestSchema } from "@/server/modules/orders";
import { limitAttempts } from "@/server/security/rate-limit";

export const POST = createRouteHandler(async (request, { params }) => {
  const { ref } = await params;
  const input = await parseJsonBody(request, returnRequestSchema);
  await limitAttempts(request.headers, "orderRequest", ref);
  return requestReturn(await getOptionalActor(request), ref, input);
});
