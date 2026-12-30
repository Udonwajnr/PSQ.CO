import { formatDate } from "@/lib/dates";
import { requireStaffPage } from "@/server/auth/session";
import { pageQuerySchema } from "@/server/http/fields";
import { readPageQuery } from "@/server/http/page-query";
import { listSubscribers } from "@/server/modules/inbox";
import { ActionDialog } from "@/components/admin/action-dialog";
import { InboxTabs } from "@/components/admin/inbox-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { NothingHere } from "@/components/admin/section";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Newsletter" };

export default async function NewsletterPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/inbox/newsletter", "customers.read");
  const { query } = await readPageQuery(pageQuerySchema, searchParams);
  const { items, pagination } = await listSubscribers(actor, query);
  const mayManage = actor.permissions.includes("settings.manage");
  return (
    <>
      <PageHeader
        title="Newsletter"
        description="People who asked for news. The store only keeps the list: download it and send with a newsletter service, whose first email should ask them to confirm and which must let them unsubscribe."
        actions={
          mayManage && pagination.total > 0 ? (
            <a
              href="/api/admin/subscribers/export"
              download
              className={buttonVariants({ variant: "outline" })}
            >
              Download list
            </a>
          ) : null
        }
      />
      <InboxTabs current="newsletter" />
      {items.length === 0 ? (
        <NothingHere title="Nobody has signed up yet">
          Addresses from the form on the homepage appear here.
        </NothingHere>
      ) : (
        <ul className="rounded-lg border">
          {items.map(({ id, email, createdAt }) => (
            <li
              key={id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-4 py-2.5 text-sm first:border-t-0"
            >
              <span className="min-w-0">
                <span className="[overflow-wrap:anywhere]">{email}</span>
                <span className="block text-xs text-muted-foreground">Joined {formatDate(createdAt)}</span>
              </span>
              {mayManage ? (
                <ActionDialog
                  label="Remove"
                  title={`Remove ${email}?`}
                  description="Do this when someone asks to be taken off. The address is deleted."
                  path={`/api/admin/subscribers/${id}`}
                  method="DELETE"
                  confirm="Remove address"
                  done="Address removed."
                  danger
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <Pager path="/admin/inbox/newsletter" pagination={pagination} query={{}} />
    </>
  );
}
