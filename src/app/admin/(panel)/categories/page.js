import { requireStaffPage } from "@/server/auth/session";
import { listAllCategories } from "@/server/modules/catalogue";
import { ActionDialog } from "@/components/admin/action-dialog";
import { PageHeader } from "@/components/admin/page-header";
import { NothingHere } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Categories" };

const fieldsFor = (categories, category) => [
  { name: "name", label: "Name", required: "Enter a name.", value: category?.name, max: 80 },
  { name: "description", label: "Description", type: "lines", value: category?.description, max: 500 },
  {
    name: "parentId",
    label: "Inside",
    type: "optional",
    value: category?.parentId ?? "",
    options: [
      { value: "", label: "Nothing, it is a main category" },
      ...categories
        .filter(({ id }) => id !== category?.id)
        .map(({ id, name }) => ({ value: id, label: name })),
    ],
  },
  {
    name: "displayOrder",
    label: "Place in the list",
    type: "whole",
    required: "Enter a number.",
    value: String(category?.displayOrder ?? 0),
    hint: "Lower numbers come first.",
  },
  {
    name: "active",
    label: "Shown in the store",
    type: "flag",
    value: String(category?.active ?? true),
    options: [
      { value: "true", label: "Yes" },
      { value: "false", label: "No, hide it and its products" },
    ],
  },
];

export default async function CategoriesPage() {
  const { actor } = await requireStaffPage("/admin/categories", "products.read");
  const categories = await listAllCategories(actor);
  const mayManage = actor.permissions.includes("categories.manage");
  const names = new Map(categories.map(({ id, name }) => [id, name]));
  return (
    <>
      <PageHeader
        title="Categories"
        description="How products are grouped in the store."
        actions={
          mayManage ? (
            <ActionDialog
              label="Add category"
              title="New category"
              path="/api/categories"
              variant="default"
              fields={fieldsFor(categories)}
              confirm="Add category"
              done="Category added."
            />
          ) : null
        }
      />
      {categories.length === 0 ? (
        <NothingHere title="No categories yet">A product needs a category, so start here.</NothingHere>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Name</TableHead>
                <TableHead>Inside</TableHead>
                <TableHead>In the store</TableHead>
                <TableHead className="text-right">Place</TableHead>
                <TableHead className="pr-4">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((category) => (
                <TableRow key={category.id}>
                  <TableCell className="pl-4">
                    <span className="block font-medium">{category.name}</span>
                    <span className="block text-xs text-muted-foreground">/{category.slug}</span>
                  </TableCell>
                  <TableCell>{names.get(category.parentId) ?? "Main category"}</TableCell>
                  <TableCell>
                    <StatusBadge
                      state={
                        category.active
                          ? { label: "Shown", tone: "good" }
                          : { label: "Hidden", tone: "neutral" }
                      }
                    />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{category.displayOrder}</TableCell>
                  <TableCell className="pr-4">
                    {mayManage ? (
                      <span className="flex justify-end gap-2">
                        <ActionDialog
                          label="Edit"
                          title={category.name}
                          path={`/api/categories/${category.id}`}
                          method="PATCH"
                          fields={fieldsFor(categories, category)}
                          confirm="Save category"
                          done="Category saved."
                        />
                        <ActionDialog
                          label="Delete"
                          title={`Delete ${category.name}?`}
                          description="Only an empty category can be deleted. This can’t be undone."
                          path={`/api/categories/${category.id}`}
                          method="DELETE"
                          confirm="Delete category"
                          done="Category deleted."
                          danger
                        />
                      </span>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
