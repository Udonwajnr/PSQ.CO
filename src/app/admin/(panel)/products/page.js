import Link from "next/link";
import { options, productStatus, withoutPage } from "@/config/admin-labels";
import { formatPrice } from "@/lib/catalogue";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { adminListProductsSchema, listAllCategories, listAllProducts } from "@/server/modules/catalogue";
import { ActionDialog } from "@/components/admin/action-dialog";
import { Filters } from "@/components/admin/filters";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { NothingHere } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";
import { Thumb } from "@/components/admin/thumb";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Products" };

const naira = (kobo) => (kobo === null ? "" : (kobo / 100).toFixed(kobo % 100 ? 2 : 0));
const yesNo = [
  { value: "false", label: "No" },
  { value: "true", label: "Yes" },
];

export default async function ProductsPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/products", "products.read");
  const { query, problem } = await readPageQuery(adminListProductsSchema, searchParams);
  const [{ items, pagination }, categories] = await Promise.all([
    listAllProducts(actor, query),
    listAllCategories(actor),
  ]);
  const names = new Map(categories.map(({ id, name }) => [id, name]));
  const mayEdit = actor.permissions.includes("products.update");
  const any = { value: "", label: "Any" };
  const fields = [
    { name: "q", label: "Search", type: "search", placeholder: "Name, tag or material" },
    { name: "status", label: "Status", type: "select", options: [any, ...options(productStatus)] },
    {
      name: "category",
      label: "Category",
      type: "select",
      options: [any, ...categories.map(({ slug, name }) => ({ value: slug, label: name }))],
    },
    {
      name: "availability",
      label: "Stock",
      type: "select",
      options: [any, { value: "in-stock", label: "In stock" }, { value: "sold-out", label: "Sold out" }],
    },
  ];
  return (
    <>
      <PageHeader
        title="Products"
        description="Change prices and what customers can see. Photographs and variants can’t be edited here yet."
      />
      <Filters fields={fields} values={withoutPage(query)} problem={problem} />
      {items.length === 0 ? (
        <NothingHere title="No products found">Try another name, or clear the filters.</NothingHere>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Product</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">In the store</TableHead>
                <TableHead className="pr-4">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((product) => (
                <TableRow key={product.id}>
                  <TableCell className="pl-4">
                    <span className="flex items-center gap-3">
                      <Thumb url={product.images[0]?.url} />
                      <span>
                        <span className="block font-medium">{product.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {product.variants.length === 1
                            ? product.variants[0].sku
                            : `${product.variants.length} variants`}
                          {product.featured ? ", featured" : ""}
                        </span>
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge state={productStatus[product.status]} />
                  </TableCell>
                  <TableCell>{names.get(product.categoryId)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatPrice(product.salePrice ?? product.price)}
                    {product.salePrice === null ? null : (
                      <s className="block text-xs text-muted-foreground">{formatPrice(product.price)}</s>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{product.stockQuantity}</TableCell>
                  <TableCell className="pr-4">
                    <span className="flex items-center justify-end gap-3">
                      {product.status === "published" ? (
                        <Link href={`/products/${product.slug}`} className="underline underline-offset-4">
                          View<span className="sr-only"> {product.name} in the store</span>
                        </Link>
                      ) : null}
                      {mayEdit ? (
                        <ActionDialog
                          label="Edit"
                          title={product.name}
                          description="Orders that were already placed keep the name and price they were bought at."
                          path={`/api/products/${product.id}`}
                          method="PATCH"
                          body={{ version: product.version }}
                          fields={[
                            { name: "name", label: "Name", required: "Enter a name.", value: product.name },
                            {
                              name: "shortDescription",
                              label: "Short description",
                              type: "lines",
                              value: product.shortDescription,
                            },
                            {
                              name: "categoryId",
                              label: "Category",
                              value: product.categoryId,
                              options: categories.map(({ id, name }) => ({ value: id, label: name })),
                            },
                            {
                              name: "price",
                              label: "Price, in naira",
                              type: "money",
                              required: "Enter a price.",
                              value: naira(product.price),
                            },
                            {
                              name: "salePrice",
                              label: "Sale price, in naira (optional)",
                              type: "money",
                              value: naira(product.salePrice),
                            },
                            {
                              name: "costPrice",
                              label: "What it cost you, in naira (optional)",
                              type: "money",
                              value: naira(product.costPrice),
                              hint: "Only staff see this. It gives the stock value.",
                            },
                            {
                              name: "featured",
                              label: "Featured on the home page",
                              type: "flag",
                              value: String(product.featured),
                              options: yesNo,
                            },
                            {
                              name: "status",
                              label: "Status",
                              value: product.status,
                              options: options(productStatus),
                            },
                          ]}
                          confirm="Save product"
                          done="Product saved."
                        />
                      ) : null}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Pager path="/admin/products" pagination={pagination} query={withoutPage(query)} />
    </>
  );
}
