"use client";

import { useSyncExternalStore } from "react";
import { getJson, sendJson } from "@/lib/api";

/*
 * What this page knows about the cart. The cart itself is on the server: every change is a request,
 * and what comes back replaces what is shown. Nothing here is counted or priced in the browser.
 *
 * `status`: "idle" before the first answer, then "loading", "ready" or "error".
 */
const EMPTY = {
  cart: { lines: [], count: 0, subtotal: 0, ready: false },
  status: "idle",
  open: false,
  busyLine: null,
  problem: null,
  added: null,
};

let state = EMPTY;
let messages = 0;
let latest = 0;
let queue = Promise.resolve();
const listeners = new Set();

function update(next) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

/** Tells the store's other open tabs that the cart changed. */
let channel = null;
const tellOthers = () => channel?.postMessage("changed");

async function refresh() {
  const request = ++latest;
  update({ status: state.status === "ready" ? "ready" : "loading" });
  try {
    const cart = await getJson("/api/cart");
    if (request === latest) update({ cart, status: "ready" });
  } catch {
    if (request === latest) update({ status: "error" });
  }
}

function subscribe(listener) {
  listeners.add(listener);
  if (listeners.size === 1) {
    channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("store-cart");
    if (channel) channel.onmessage = refresh;
    if (state.status === "idle") refresh();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) channel?.close();
  };
}

/** One change after the other, so an earlier answer can never overwrite a later one. */
function change(work) {
  const result = queue.then(async () => {
    const answer = await work();
    latest += 1; // An older refresh that is still on its way is out of date now.
    tellOthers();
    return answer;
  });
  queue = result.catch(() => {});
  return result;
}

async function changeLine(line, work) {
  if (state.busyLine) return;
  update({ busyLine: line.id, problem: null });
  try {
    update({ cart: await change(work), status: "ready" });
  } catch (error) {
    update({ problem: { line: line.id, message: error.message } });
    await refresh(); // Most likely the stock changed: show what is true now.
  } finally {
    update({ busyLine: null });
  }
}

export const useCart = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => EMPTY,
  );

export const cart = {
  /**
   * Resolves once the server has it, and shows a short message then. Throws an ApiError whose message
   * can be shown. `product` is what the page showed, only for the picture and name in that message.
   */
  async add(product, variantId, quantity = 1) {
    const answer = await change(() =>
      sendJson("/api/cart/items", { body: { productId: product.id, variantId, quantity } }),
    );
    const variant = product.variants.find(({ id }) => id === variantId);
    update({
      cart: answer.cart,
      status: "ready",
      // `count` can be lower than what was asked for, or 0, when the cart already holds all there is.
      added: { id: ++messages, product, variant, count: answer.added },
    });
  },
  setQuantity: (line, quantity) =>
    changeLine(line, () => sendJson(`/api/cart/items/${line.id}`, { method: "PATCH", body: { quantity } })),
  remove: (line) => changeLine(line, () => sendJson(`/api/cart/items/${line.id}`, { method: "DELETE" })),
  async clear() {
    const none = await change(() => sendJson("/api/cart", { method: "DELETE" }));
    update({ cart: none });
  },
  setOpen(open) {
    update({ open, problem: null, added: null });
    if (open) refresh();
  },
  dismissAdded: () => update({ added: null }),
  refresh,
};
