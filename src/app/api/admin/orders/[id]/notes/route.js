import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { addNote, noteSchema } from "@/server/modules/orders";

export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  return addNote(actor, id, await parseJsonBody(request, noteSchema));
});
