/** Full-area message for not-found and error states. */
export function MessageScreen({ title, children, action }) {
  return (
    <div className="mx-auto flex w-full max-w-page flex-1 flex-col items-start justify-center gap-6 page-gutter py-24">
      <h1 className="type-title">{title}</h1>
      <p className="max-w-prose text-lg">{children}</p>
      {action}
    </div>
  );
}
