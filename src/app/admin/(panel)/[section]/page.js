import { notFound } from "next/navigation";
import { adminNav } from "@/config/admin-navigation";
import { requireStaffPage } from "@/server/auth/session";
import { PageHeader } from "@/components/admin/page-header";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

const items = adminNav.flatMap((group) => group.items);

/**
 * PLACEHOLDER for every admin section that is not built yet. The access rule is real, so a section
 * is already closed to the wrong people. A real page at the same address replaces it.
 */
export default async function AdminSectionPage({ params }) {
  const { section } = await params;
  const item = items.find(({ href }) => href === `/admin/${section}`);
  if (!item) notFound();
  await requireStaffPage(item.href, item.permission);
  return (
    <>
      <PageHeader title={item.label} />
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>{item.label} isn’t built yet</EmptyTitle>
          <EmptyDescription>
            Your account can open this section. The tools come in a later phase.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </>
  );
}
