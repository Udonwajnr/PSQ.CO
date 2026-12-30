import "server-only";
import { z } from "zod";
import { dayOf } from "@/lib/dates";
import { GRAINS, RANGES } from "@/lib/periods";
import { pageSchema } from "@/server/http/fields";

const MAX_YEARS = 10;
const day = z.iso.date("Use a date such as 2026-12-30.");
const period = {
  range: z.enum(RANGES.map(({ id }) => id)).optional(),
  from: day.optional(),
  to: day.optional(),
};

function checkDates({ range, from, to }, context) {
  const fail = (field, message) => context.addIssue({ code: "custom", path: [field], message });
  if (range !== "custom") {
    if (from || to) fail("range", "Choose Custom to use your own dates.");
    return;
  }
  if (!from) fail("from", "Choose the first day.");
  if (!to) fail("to", "Choose the last day.");
  if (!from || !to) return;
  if (from > to) fail("to", "The end is before the start.");
  if (from > dayOf(Date.now())) fail("from", "This day is still to come.");
  if (new Date(to) - new Date(from) > MAX_YEARS * 366 * 24 * 60 * 60 * 1000) {
    fail("from", `Choose ${MAX_YEARS} years or less.`);
  }
}

export const salesQuerySchema = z
  .strictObject({ ...period, grain: z.enum(GRAINS.map(({ id }) => id)).optional() })
  .superRefine(checkDates);
export const productSalesSchema = z
  .strictObject({
    ...period,
    by: z.enum(["product", "variant", "category"]).optional(),
    sort: z.enum(["revenue", "units", "least"]).optional(),
    page: pageSchema.optional(),
  })
  .superRefine(checkDates);
export const customerSalesSchema = z
  .strictObject({ ...period, page: pageSchema.optional() })
  .superRefine(checkDates);
