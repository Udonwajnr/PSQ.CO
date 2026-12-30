import { formatDateTime } from "@/lib/dates";
import { requireStaffPage } from "@/server/auth/session";
import { listAuditEntries } from "@/server/modules/audit";
import { describeEntry } from "@/components/admin/audit-text";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

export const metadata = { title: "Audit log" };

export default async function AuditLogPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/audit-log", "staff.manage");
  const page = Math.min(Math.max(Number.parseInt((await searchParams).page, 10) || 1, 1), 9999);
  const { items, pagination } = await listAuditEntries(actor, { page });
  return (
    <>
      <PageHeader
        title="Audit log"
        description="Every change to the team, newest first. Entries cannot be edited."
      />
      {items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Nothing recorded yet</EmptyTitle>
            <EmptyDescription>Invitations and changes to staff appear here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ol className="divide-y rounded-lg border">
          {items.map((entry) => {
            const { title, lines } = describeEntry(entry);
            return (
              <li key={entry.id} className="grid gap-x-6 gap-y-1 px-4 py-3 text-sm md:grid-cols-[12rem_1fr]">
                <time dateTime={entry.createdAt} className="text-muted-foreground tabular-nums">
                  {formatDateTime(entry.createdAt)}
                </time>
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p>{title}</p>
                  {lines.map((line) => (
                    <p key={line} className="text-muted-foreground">
                      {line}
                    </p>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <Pager path="/admin/audit-log" pagination={pagination} />
    </>
  );
}
