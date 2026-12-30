import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/** Stays focusable while busy, so a keyboard or screen reader user does not lose their place. */
export function SubmitButton({ pending, children, busy = "One moment…", ...props }) {
  return (
    <Button type="submit" aria-disabled={pending || undefined} {...props}>
      {pending ? (
        <>
          <Spinner aria-hidden="true" role="presentation" />
          {busy}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
