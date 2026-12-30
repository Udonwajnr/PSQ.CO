import Link from "next/link";

/** Links that look like tabs: each is an address of its own. */
export function LinkTabs({ label, tabs }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <ul className="flex min-w-max gap-1 border-b">
        {tabs.map(({ name, href, count, current }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              className="-mb-px flex h-10 items-center gap-2 border-b-2 border-transparent px-3 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:border-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground max-sm:h-11"
            >
              {name}
              {count ? (
                <span className="rounded bg-secondary px-1.5 text-xs text-secondary-foreground tabular-nums">
                  {count}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
