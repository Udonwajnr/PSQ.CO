import { authenticateStaff } from "@/server/auth/session";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { archiveProduct, getProduct, updateProduct, updateProductSchema } from "@/server/modules/catalogue";

/** Public: published products only. */
export const GET = createRouteHandler(async (_request, { params }) => getProduct(await parseId(params)));

/** Staff only. */
export const PATCH = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const product = await updateProduct(actor, id, await parseJsonBody(request, updateProductSchema));
  refreshCatalogue();
  return product;
});

/** Staff only. Archives the product; it is never erased. */
export const DELETE = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const product = await archiveProduct(actor, await parseId(params));
  refreshCatalogue();
  return product;
});
