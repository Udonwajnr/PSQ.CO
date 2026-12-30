"use client";

import { useRef, useState } from "react";
import { cart } from "@/hooks/use-cart";

/** One "Add to cart" control. `pending` lasts exactly as long as the request. */
export function useAddToCart(product) {
  const running = useRef(false);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState(null);

  async function add(variantId, quantity) {
    if (running.current) return; // Two clicks can come before the button shows that it is busy.
    running.current = true;
    setPending(true);
    setProblem(null);
    try {
      await cart.add(product, variantId, quantity);
    } catch (error) {
      setProblem(error.message);
    } finally {
      running.current = false;
      setPending(false);
    }
  }
  return { add, pending, problem, clearProblem: () => setProblem(null) };
}
