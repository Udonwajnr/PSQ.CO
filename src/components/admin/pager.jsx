import { LinkButton } from "@/components/shared/link-button";

/** `query` is kept in the links, for lists that also have a filter. */
export function Pager({ path, pagination: { page, totalPages }, query = {} }) {
  if (totalPages <= 1) return null;
  const link = (to, label) => (
    <LinkButton
      variant="outline"
      size="sm"
      href={`${path}?${new URLSearchParams({ ...query, page: String(to) })}`}
    >
      {label}
    </LinkButton>
  );
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 text-sm">
      <span>{page > 1 ? link(page - 1, "Previous") : null}</span>
      <span>
        Page {page} of {totalPages}
      </span>
      <span>{page < totalPages ? link(page + 1, "Next") : null}</span>
    </nav>
  );
}
