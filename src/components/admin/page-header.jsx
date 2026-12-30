import Link from "next/link";

/** Title row used by every admin page. `actions` sits on the right, `trail` leads back up. */
export function PageHeader({ title, description, actions, trail = [], badges }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {trail.length > 0 ? (
          <nav aria-label="Breadcrumb" className="mb-1 text-sm text-muted-foreground">
            <ol className="flex flex-wrap items-center gap-1.5">
              {trail.map(({ label, href }) => (
                <li key={href} className="flex items-center gap-1.5">
                  <Link href={href} className="underline-offset-4 hover:text-foreground hover:underline">
                    {label}
                  </Link>
                  <span aria-hidden="true">/</span>
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-xl font-semibold tracking-tight text-balance">{title}</h1>
          {badges}
        </div>
        {description ? <p className="mt-1 max-w-prose text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
