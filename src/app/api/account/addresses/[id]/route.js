import { authenticate } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { deleteAddress, getAddress, updateAddress, updateAddressSchema } from "@/server/modules/addresses";

/* Someone else's address answers 404, exactly like one that does not exist. */

export const GET = createRouteHandler(async (request, { params }) => {
  const actor = await authenticate(request);
  return getAddress(actor, await parseId(params));
});

export const PATCH = createRouteHandler(async (request, { params }) => {
  const actor = await authenticate(request);
  const id = await parseId(params);
  return updateAddress(actor, id, await parseJsonBody(request, updateAddressSchema));
});

export const DELETE = createRouteHandler(async (request, { params }) => {
  const actor = await authenticate(request);
  return deleteAddress(actor, await parseId(params));
});
