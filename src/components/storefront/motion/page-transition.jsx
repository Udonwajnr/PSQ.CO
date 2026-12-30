import { ViewTransition } from "react";
import { pageArrives, pageLeaves } from "@/lib/transitions";

/** Lets a whole page step back, or come in, while a product photograph travels. Needs one element inside. */
export function PageTransition({ children }) {
  return (
    <ViewTransition enter={pageArrives} exit={pageLeaves} default="none">
      {children}
    </ViewTransition>
  );
}
