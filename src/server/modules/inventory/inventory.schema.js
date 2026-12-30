import "server-only";
import { z } from "zod";
import { idSchema, pageSchema, textSchema } from "@/server/http/fields";

const quantity = z
  .int("Enter a whole number.")
  .min(1, "Enter 1 or more.")
  .max(100_000, "Use 100,000 or less.");
const reason = textSchema("Say why.", 300);

export const MOVEMENT_TYPES = [
  "INITIAL_STOCK",
  "STOCK_RECEIVED",
  "STOCK_ADJUSTMENT_INCREASE",
  "STOCK_ADJUSTMENT_DECREASE",
  "ORDER_RESERVED",
  "ORDER_RESERVATION_RELEASED",
  "ORDER_FULFILLED",
  "RETURN_RESTOCKED",
  "DAMAGED_STOCK",
  "LOST_STOCK",
];

export const receiveStockSchema = z.strictObject({ quantity, reason });

export const adjustStockSchema = z.strictObject({
  type: z.enum(
    ["STOCK_ADJUSTMENT_INCREASE", "STOCK_ADJUSTMENT_DECREASE", "DAMAGED_STOCK", "LOST_STOCK"],
    "Choose what happened.",
  ),
  quantity,
  reason,
});

export const thresholdSchema = z.strictObject({
  reorderThreshold: z
    .int("Enter a whole number.")
    .min(0, "Use 0 or more.")
    .max(10_000, "Use 10,000 or less."),
});

export const listInventorySchema = z
  .strictObject({
    q: z.string().trim().max(100),
    level: z.enum(["in-stock", "low", "out", "restock"]),
    page: pageSchema,
  })
  .partial();

export const listMovementsSchema = z
  .strictObject({ item: idSchema, type: z.enum(MOVEMENT_TYPES), page: pageSchema })
  .partial();
