import { authenticateStaff } from "@/server/auth/session";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody, parseSearchParams } from "@/server/http/validate";
import {
  createProduct,
  createProductSchema,
  listProducts,
  listProductsSchema,
} from "@/server/modules/catalogue";

/** Public: published products only. Drafts are under /api/admin/products. */
export const GET = createRouteHandler((request) =>
  listProducts(parseSearchParams(request, listProductsSchema)),
);

/** Staff only. */
export const POST = createRouteHandler(async (request) => {
  const actor = await authenticateStaff(request);
  const product = await createProduct(actor, await parseJsonBody(request, createProductSchema));
  refreshCatalogue();
  return Response.json({ data: product }, { status: 201 });
});
