import Link from "next/link";
import { messageStatus, withoutPage } from "@/config/admin-labels";
import { requireStaffPage } from "@/server/auth/session";
import { readPageQuery } from "@/server/http/page-query";
import { canSendEmail } from "@/server/integrations/email";
import { listNotifications, listNotificationsSchema } from "@/server/modules/notifications";
import { Message } from "@/components/admin/messages";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { NothingHere } from "@/components/admin/section";
import { LinkTabs } from "@/components/admin/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const metadata = { title: "Sent emails" };

export default async function MessagesPage({ searchParams }) {
  const { actor } = await requireStaffPage("/admin/messages", "orders.read");
  const { query } = await readPageQuery(listNotificationsSchema, searchParams);
  const { items, pagination } = await listNotifications(actor, query);
  return (
    <>
      <PageHeader
        title="Sent emails"
        description="Emails to customers about their orders, and whether they went out."
      />
      {canSendEmail() ? null : (
        <Alert>
          <AlertTitle>Email isn’t set up, so nothing is being sent</AlertTitle>
          <AlertDescription>
            Messages wait here and expire after two days. Add SMTP_URL and EMAIL_FROM to the server’s settings
            to send them.
          </AlertDescription>
        </Alert>
      )}
      <LinkTabs
        label="Messages by status"
        tabs={[
          { name: "All", href: "/admin/messages", current: !query.status },
          ...["FAILED", "EXPIRED", "WAITING", "SENT"].map((status) => ({
            name: messageStatus[status].label,
            href: `/admin/messages?status=${status}`,
            current: query.status === status,
          })),
        ]}
      />
      {items.length === 0 ? (
        <NothingHere title="No messages here">
          Emails appear when an order is placed, paid or sent.
        </NothingHere>
      ) : (
        <ul className="rounded-lg border">
          {items.map((message) => (
            <Message
              key={message.id}
              message={message}
              mayRetry={actor.permissions.includes("orders.update")}
            >
              {message.order ? (
                <Link
                  href={`/admin/orders/${message.order.id}`}
                  className="inline-flex min-h-8 items-center underline-offset-4 hover:underline"
                >
                  {message.order.number}
                </Link>
              ) : null}
            </Message>
          ))}
        </ul>
      )}
      <Pager path="/admin/messages" pagination={pagination} query={withoutPage(query)} />
    </>
  );
}
