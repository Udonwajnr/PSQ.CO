import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { cn } from "cn";

export function TextLink({ href, children, className }) {
  return (
    <Link
      href={href}
      className={cn("group/link inline-flex min-h-11 items-center gap-3 lowercase", className)}
    >
      <span className="decoration-1 underline-offset-4 group-hover/link:underline">{children}</span>
      <ArrowRightIcon
        aria-hidden="true"
        strokeWidth={1.25}
        className="size-5 transition-[translate] duration-300 ease-settle group-hover/link:translate-x-1.5"
      />
    </Link>
  );
}
