import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { answerSchema, markAnswered } from "@/server/modules/inbox";

export const PATCH = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  return markAnswered(actor, id, await parseJsonBody(request, answerSchema));
});
