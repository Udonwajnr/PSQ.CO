/** One part of an account page: a rule, a heading and its content. */
export function AccountSection({ title, action, children }) {
  return (
    <section className="border-t py-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 className="type-heading">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function AccountTitle({ children }) {
  return <h1 className="mb-8 animate-focus-in type-title md:mb-12">{children}</h1>;
}

export function AccountPlaceholder() {
  return (
    <div role="status" className="border-t py-6">
      <span className="sr-only">Loading…</span>
      <div className="h-6 w-40 bg-muted" />
      <div className="mt-4 h-24 bg-muted" />
    </div>
  );
}
