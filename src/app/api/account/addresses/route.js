import { authenticate } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { createAddress, createAddressSchema, listAddresses } from "@/server/modules/addresses";

/** The caller's own addresses. */
export const GET = createRouteHandler(async (request) => ({
  items: await listAddresses(await authenticate(request)),
}));

export const POST = createRouteHandler(async (request) => {
  const actor = await authenticate(request);
  const address = await createAddress(actor, await parseJsonBody(request, createAddressSchema));
  return Response.json({ data: address }, { status: 201 });
});
