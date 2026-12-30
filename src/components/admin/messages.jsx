import { messageKind, messageStatus } from "@/config/admin-labels";
import { formatDateTime } from "@/lib/dates";
import { ActionButton } from "@/components/admin/action-dialog";
import { StatusBadge } from "@/components/admin/status-badge";

/** One email to a customer, and what became of it. */
export function Message({ message, mayRetry, children }) {
  const { kind, status, attempts, sentAt, nextAttemptAt, lastError, createdAt } = message;
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-t px-4 py-3 text-sm first:border-t-0">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {messageKind[kind]}
          <StatusBadge state={messageStatus[status]} />
        </p>
        {children}
        <p className="text-xs text-muted-foreground">
          {sentAt ? `Sent ${formatDateTime(sentAt)}` : `Written ${formatDateTime(createdAt)}`}
          {attempts > 1 ? `, after ${attempts} tries` : ""}
          {nextAttemptAt ? `. Next try ${formatDateTime(nextAttemptAt)}` : ""}
        </p>
        {lastError && status !== "SENT" ? (
          <p className="[overflow-wrap:anywhere] text-destructive">{lastError}</p>
        ) : null}
      </div>
      {mayRetry && ["FAILED", "EXPIRED"].includes(status) ? (
        <ActionButton
          path={`/api/admin/notifications/${message.id}/retry`}
          variant="outline"
          done="The message will be sent again."
        >
          Try again
        </ActionButton>
      ) : null}
    </li>
  );
}
