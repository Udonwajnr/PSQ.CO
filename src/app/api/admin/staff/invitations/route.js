import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { inviteStaff, inviteStaffSchema, listInvitations } from "@/server/modules/identity";

export const GET = createRouteHandler(async (request) => ({
  items: await listInvitations(await authenticateStaff(request)),
}));

/** Emails a link. Nobody gets a role until they accept it. */
export const POST = createRouteHandler(async (request) => {
  const actor = await authenticateStaff(request);
  const invitation = await inviteStaff(actor, await parseJsonBody(request, inviteStaffSchema));
  return Response.json({ data: invitation }, { status: 201 });
});
