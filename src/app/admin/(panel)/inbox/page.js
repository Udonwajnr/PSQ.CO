import { formatDateTime } from "@/lib/dates";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { listMessages, listMessagesSchema } from "@/server/modules/inbox";
import { ActionButton } from "@/components/admin/action-dialog";
import { InboxTabs } from "@/components/admin/inbox-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { NothingHere } from "@/components/admin/section";

export const metadata = { title: "Inbox" };

export default async function InboxPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/inbox", "customers.read");
  const { query } = await readPageQuery(listMessagesSchema, searchParams);
  const { items, pagination } = await listMessages(actor, query);
  const answered = query.show === "answered";
  return (
    <>
      <PageHeader
        title="Inbox"
        description="What people write on the contact page. Answer by email, then mark the message as answered."
      />
      <InboxTabs current={answered ? "answered" : "open"} />
      {items.length === 0 ? (
        <NothingHere title={answered ? "Nothing answered yet" : "Nobody is waiting"}>
          {answered
            ? "Messages you mark as answered move here."
            : "New messages from the contact page appear here."}
        </NothingHere>
      ) : (
        <ul className="rounded-lg border">
          {items.map((message) => (
            <li
              key={message.id}
              className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-t px-4 py-4 text-sm first:border-t-0"
            >
              <div className="min-w-0 flex-1 basis-80">
                <p className="font-medium">{message.name}</p>
                <a
                  href={`mailto:${encodeURIComponent(message.email)}`}
                  className="[overflow-wrap:anywhere] underline underline-offset-4"
                >
                  {message.email}
                </a>
                <p className="mt-2 max-w-prose [overflow-wrap:anywhere] whitespace-pre-line">
                  {message.message}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Written {formatDateTime(message.createdAt)}
                  {message.answeredAt
                    ? `. Marked as answered by ${message.answeredBy}, ${formatDateTime(message.answeredAt)}`
                    : ""}
                </p>
              </div>
              <ActionButton
                path={`/api/admin/inbox/${message.id}`}
                method="PATCH"
                body={{ answered: !message.answeredAt }}
                variant="outline"
                done={message.answeredAt ? "Back with the open messages." : "Marked as answered."}
              >
                {message.answeredAt ? "Open again" : "Mark as answered"}
              </ActionButton>
            </li>
          ))}
        </ul>
      )}
      <Pager path="/admin/inbox" pagination={pagination} query={answered ? { show: "answered" } : {}} />
    </>
  );
}
