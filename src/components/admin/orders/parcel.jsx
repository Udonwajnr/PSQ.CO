import { shipmentStatus } from "@/config/admin-labels";
import { formatPrice } from "@/lib/catalogue";
import { formatDate, formatDateTime } from "@/lib/dates";
import { ActionDialog } from "@/components/admin/action-dialog";
import { Facts } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";

const inNaira = (kobo) => (kobo === null ? "" : (kobo / 100).toFixed(kobo % 100 ? 2 : 0));

export const parcelFields = ({ carriers, providers }, parcel) => [
  {
    name: "provider",
    label: "Followed by",
    options: providers.map(({ id, name }) => ({ value: id, label: name })),
    value: parcel?.provider ?? "manual",
    hint: providers.length === 1 ? "No courier is connected, so staff record each step." : undefined,
  },
  {
    name: "carrier",
    label: "Carrier",
    required: "Enter who carries the parcel.",
    suggestions: carriers,
    value: parcel?.carrier,
    max: 80,
    hint: "The courier company, or your own rider.",
  },
  { name: "trackingNumber", label: "Tracking number (optional)", value: parcel?.trackingNumber, max: 80 },
  {
    name: "trackingUrl",
    label: "Tracking page (optional)",
    type: "url",
    value: parcel?.trackingUrl,
    hint: "The customer sees this link. It starts with https://.",
  },
  {
    name: "cost",
    label: "What the carrier charges, in naira (optional)",
    type: "money",
    value: inNaira(parcel?.cost ?? null),
    hint: "Only staff see this.",
  },
  {
    name: "estimatedDelivery",
    label: "Expected on (optional)",
    type: "date",
    value: parcel?.estimatedDelivery ?? "",
    hint: "Only when the carrier gave a date.",
  },
];

export function Parcel({ parcel, choices, mayFulfil }) {
  const source = { STAFF: "by", PROVIDER: "from", SYSTEM: "by" };
  return (
    <article className="border-t px-4 py-4 first:border-t-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {parcel.carrier}
          <StatusBadge state={shipmentStatus[parcel.status]} />
        </h3>
        {mayFulfil && parcel.next.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <ActionDialog
              label="Edit details"
              title="Parcel details"
              path={`/api/admin/shipments/${parcel.id}`}
              method="PUT"
              fields={parcelFields(choices, parcel)}
              confirm="Save details"
              done="Parcel details saved."
            />
            <ActionDialog
              label="Update status"
              title="Where is the parcel?"
              description="The customer sees each step from the moment the parcel leaves. This can’t be taken back."
              path={`/api/admin/shipments/${parcel.id}/move`}
              variant="default"
              fields={[
                {
                  name: "to",
                  label: "New status",
                  options: parcel.next.map((status) => ({
                    value: status,
                    label: shipmentStatus[status].label,
                  })),
                },
                { name: "note", label: "Note for staff (optional)", max: 500 },
              ]}
              done="Parcel updated."
            />
          </div>
        ) : null}
      </div>
      <div className="grid gap-x-8 gap-y-4 lg:grid-cols-2">
        <Facts
          items={[
            [
              "Tracking",
              parcel.trackingUrl ? (
                <a
                  key="link"
                  href={parcel.trackingUrl}
                  target="_blank"
                  rel="noreferrer nofollow"
                  className="underline underline-offset-4"
                >
                  {parcel.trackingNumber || "Open the tracking page"}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                parcel.trackingNumber || "Not given"
              ),
            ],
            ["Carrier charges", parcel.cost === null ? null : formatPrice(parcel.cost)],
            ["Expected", parcel.estimatedDelivery && formatDate(parcel.estimatedDelivery)],
            ["Left", parcel.dispatchedAt && formatDateTime(parcel.dispatchedAt)],
            ["Delivered", parcel.deliveredAt && formatDateTime(parcel.deliveredAt)],
            ["Courier", parcel.syncFailures > 0 && `Didn’t answer ${parcel.syncFailures} times`],
          ]}
        />
        <ol aria-label="Parcel history" className="space-y-3 text-sm">
          {parcel.events.toReversed().map((event) => (
            <li key={event.id}>
              <span className="block font-medium">
                {event.from === null ? "Parcel made" : shipmentStatus[event.to].label}
                {event.applied ? null : (
                  <span className="font-normal text-muted-foreground"> (arrived late, status kept)</span>
                )}
              </span>
              {event.note ? <span className="block">{event.note}</span> : null}
              <span className="block text-xs text-muted-foreground">
                {formatDateTime(event.at)} {source[event.source]} {event.actorName}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </article>
  );
}
