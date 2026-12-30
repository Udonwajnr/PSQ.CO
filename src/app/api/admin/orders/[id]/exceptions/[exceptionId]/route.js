import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { idSchema } from "@/server/http/fields";
import { parseInput, parseJsonBody } from "@/server/http/validate";
import { resolveException, resolveSchema } from "@/server/modules/orders";

/** Records what was done about a problem. */
export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const { id, exceptionId } = await params;
  const input = await parseJsonBody(request, resolveSchema);
  return resolveException(actor, parseInput(idSchema, id), parseInput(idSchema, exceptionId), input);
});
