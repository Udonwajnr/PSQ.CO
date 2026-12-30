import { authenticateStaff } from "@/server/auth/session";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { createCategory, createCategorySchema, listCategories } from "@/server/modules/catalogue";

/** Public: active categories only. */
export const GET = createRouteHandler(async () => ({ items: await listCategories() }));

/** Staff only. */
export const POST = createRouteHandler(async (request) => {
  const actor = await authenticateStaff(request);
  const category = await createCategory(actor, await parseJsonBody(request, createCategorySchema));
  refreshCatalogue();
  return Response.json({ data: category }, { status: 201 });
});
