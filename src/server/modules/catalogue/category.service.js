import "server-only";
import { requirePermission } from "@/server/auth/permissions";
import { runInTransaction } from "@/server/db/connection";
import { conflict, notFoundError, validationError } from "@/server/errors/app-error";
import * as repository from "./catalogue.repository";
import { buildTree, height, MAX_DEPTH, withDescendants } from "./category.tree";
import { toAdminCategory, toPublicCategory } from "./catalogue.view";
import { slugify } from "./text";

const missing = () => notFoundError("There is no such category.");
const invalidParent = (message) => validationError(undefined, { details: [{ field: "parentId", message }] });

export const loadTree = async (database) => buildTree(await repository.findCategories(database));

/** Visible categories in display order. Each count includes the products of its subcategories. */
export async function listCategories() {
  const [tree, counts] = await Promise.all([loadTree(), repository.countPublished("category")]);
  const direct = new Map(counts.map(({ category, count }) => [category, count]));
  const total = (node) =>
    withDescendants(node).reduce((sum, { id, visible }) => sum + (visible ? (direct.get(id) ?? 0) : 0), 0);
  return [...tree.values()].filter((node) => node.visible).map((node) => toPublicCategory(node, total(node)));
}

export async function getCategory(id) {
  const category = (await listCategories()).find((candidate) => candidate.id === id);
  if (!category) throw missing();
  return category;
}

export async function listAllCategories(actor) {
  requirePermission(actor, "products.read");
  return (await repository.findCategories()).map(toAdminCategory);
}

/** `category` is the record as it would become. A new one has no ID yet. */
async function checkParent(tx, category) {
  if (!category.parentId) return;
  // One at a time: two moves that are fine alone could make a loop together.
  await repository.lockCategoryTree(tx);
  const id = category.id ?? "new";
  const others = (await repository.loadCategories(tx)).filter((other) => other.id !== id);
  const parentOf = new Map(others.map((other) => [other.id, other.parentId]));
  if (category.parentId !== id && !parentOf.has(category.parentId)) {
    throw invalidParent("There is no such category.");
  }
  for (let up = category.parentId; up; up = parentOf.get(up)) {
    if (up === id) throw invalidParent("A category cannot sit inside itself.");
  }
  const node = buildTree([...others, { active: true, ...category, id }]).get(id);
  if (node.depth + height(node) - 1 > MAX_DEPTH) {
    throw invalidParent(`Categories can be ${MAX_DEPTH} levels deep at most.`);
  }
}

export async function createCategory(actor, input) {
  requirePermission(actor, "categories.manage");
  const slug = input.slug ?? slugify(input.name);
  if (!slug)
    throw validationError(undefined, { details: [{ field: "slug", message: "Add a web address." }] });
  return runInTransaction(async (tx) => {
    await checkParent(tx, input);
    return toAdminCategory(await repository.insertCategory(tx, { ...input, slug }));
  });
}

export async function updateCategory(actor, id, input) {
  requirePermission(actor, "categories.manage");
  return runInTransaction(async (tx) => {
    if (!(await repository.lockCategory(tx, id))) throw missing();
    if (input.parentId) await checkParent(tx, { id, parentId: input.parentId });
    return toAdminCategory(await repository.updateCategory(tx, id, input));
  });
}

/** Refused while anything depends on the category, so no product is ever lost or left without one. */
export async function deleteCategory(actor, id) {
  requirePermission(actor, "categories.manage");
  return runInTransaction(async (tx) => {
    if (!(await repository.lockCategory(tx, id, "FOR UPDATE"))) throw missing();
    const { products, children } = await repository.countDependents(tx, id);
    if (products > 0 || children > 0) {
      throw conflict(
        `This category still has ${products} products (archived ones included) and ${children} subcategories. Move them first, or make the category inactive.`,
      );
    }
    await repository.removeCategory(tx, id);
    return { id, deleted: true };
  });
}
