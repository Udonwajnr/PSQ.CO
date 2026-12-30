import Link from "next/link";
import { changeListing, listingHref } from "@/lib/listing";

const link = "inline-flex min-h-11 items-center lowercase underline-offset-4 hover:underline";

export function Pagination({ path, listing, pagination }) {
  const { page, totalPages, hasNextPage, hasPreviousPage } = pagination;
  if (totalPages <= 1) return null;
  const href = (to) => listingHref(path, changeListing(listing, { page: String(to) }));

  return (
    <nav aria-label="Pages" className="mt-16 grid grid-cols-3 items-center border-t pt-3">
      {hasPreviousPage ? (
        <Link href={href(page - 1)} rel="prev" className={`${link} justify-self-start`}>
          Previous
        </Link>
      ) : (
        <span />
      )}
      <p className="justify-self-center text-muted-foreground tabular-nums">
        <span className="sr-only">Page </span>
        {page} / {totalPages}
      </p>
      {hasNextPage ? (
        <Link href={href(page + 1)} rel="next" className={`${link} justify-self-end`}>
          Next
        </Link>
      ) : null}
    </nav>
  );
}
