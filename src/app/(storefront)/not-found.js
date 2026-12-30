import Link from "next/link";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { MessageScreen } from "@/components/shared/message-screen";

export default function NotFound() {
  return (
    <MessageScreen
      title="This page isn’t here"
      action={
        <Link href="/" className={cn(buttonVariants({ size: "xl" }))}>
          Go to the homepage
        </Link>
      }
    >
      The link may be old, or the page may have moved.
    </MessageScreen>
  );
}
