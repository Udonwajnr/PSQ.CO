import "server-only";
import { z } from "zod";
import { optionalTextSchema, pageSchema, textSchema } from "@/server/http/fields";

const day = z.iso.date("Use a date such as 2026-12-30.");
export const SHIPMENT_STATUSES = [
  "PENDING",
  "READY_FOR_PICKUP",
  "PICKED_UP",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "DELIVERY_FAILED",
  "RETURNED_TO_SENDER",
  "CANCELLED",
];

/** The whole form each time, so an emptied field is emptied. */
export const shipmentSchema = z.strictObject({
  provider: z
    .string()
    .regex(/^[a-z][a-z0-9-]{0,39}$/, "Choose who follows the parcel.")
    .default("manual"),
  carrier: textSchema("Enter who carries the parcel.", 80),
  trackingNumber: optionalTextSchema(80).default(""),
  trackingUrl: z
    .union([z.literal(""), z.url({ protocol: /^https$/, message: "Use a full https:// address." }).max(500)])
    .default(""),
  /** In kobo. What the carrier charges the store. */
  cost: z.int().min(0).max(10_000_000_000).nullable().default(null),
  estimatedDelivery: day.nullable().default(null),
});

export const moveShipmentSchema = z.strictObject({
  to: z.enum(SHIPMENT_STATUSES),
  note: optionalTextSchema(500).default(""),
});

export const listShipmentsSchema = z
  .strictObject({
    q: z.string().trim().max(100),
    status: z.enum(SHIPMENT_STATUSES),
    /** Late, failed or returned: what someone should look at. */
    attention: z.enum(["true"]),
    page: pageSchema,
  })
  .partial();
