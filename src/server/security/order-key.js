import "server-only";
import { createHash, createHmac } from "node:crypto";
import { getServerEnv } from "@/config/env";
import { siteConfig } from "@/config/site";

/** Made from the order's ID and the server's secret, so it can go in an email again and is not stored. */
export const accessKey = (orderId) =>
  createHmac("sha256", getServerEnv().AUTH_SECRET).update(`order-access|${orderId}`).digest("base64url");

export const hashKey = (key) => createHash("sha256").update(key).digest("hex");

/** Opens one order, for whoever has it. 256 bits, so it cannot be guessed. */
export const privateOrderUrl = (orderId) =>
  new URL(`/order/${accessKey(orderId)}`, getServerEnv().APPLICATION_URL ?? siteConfig.url).href;
