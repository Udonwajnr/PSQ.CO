import "server-only";
import { z } from "zod";
import { MAX_QUANTITY } from "@/lib/cart";
import { idSchema } from "@/server/http/fields";

const quantity = z
  .int("Enter a whole number.")
  .min(1, "Enter 1 or more.")
  .max(MAX_QUANTITY, `You can buy up to ${MAX_QUANTITY} of a piece.`);

/** Strict: a price or a customer sent along is refused, not ignored. */
export const addToCartSchema = z.strictObject({ productId: idSchema, variantId: idSchema, quantity });
export const changeQuantitySchema = z.strictObject({ quantity });
