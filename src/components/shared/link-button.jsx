import Link from "next/link";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";

/** Looks like a button, but is a link: it opens in a new tab and is announced as what it is. */
export function LinkButton({ variant, size, className, ...link }) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...link} />;
}
