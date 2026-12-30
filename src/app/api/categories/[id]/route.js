import { authenticateStaff } from "@/server/auth/session";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import {
  deleteCategory,
  getCategory,
  updateCategory,
  updateCategorySchema,
} from "@/server/modules/catalogue";

/** Public: active categories only. */
export const GET = createRouteHandler(async (_request, { params }) => getCategory(await parseId(params)));

/** Staff only. */
export const PATCH = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  const category = await updateCategory(actor, id, await parseJsonBody(request, updateCategorySchema));
  refreshCatalogue();
  return category;
});

/** Staff only. Refused while products or subcategories still use the category. */
export const DELETE = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const result = await deleteCategory(actor, await parseId(params));
  refreshCatalogue();
  return result;
});
