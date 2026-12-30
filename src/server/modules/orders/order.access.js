import "server-only";
import { randomInt } from "node:crypto";

/*
 * Two ways in. An account opens its own orders by number. Everyone else needs the private link, whose
 * key cannot be guessed (security/order-key.js). The number alone opens nothing.
 */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // No 0, O, 1 or I: people read these out loud.
export const ORDER_NUMBER = /^PSQ-[2-9A-HJ-NP-Z]{8}$/;
export const ORDER_KEY = /^[\w-]{43}$/;

/** Random, so it does not tell how many orders the store has. */
export const newOrderNumber = () =>
  `PSQ-${Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;
