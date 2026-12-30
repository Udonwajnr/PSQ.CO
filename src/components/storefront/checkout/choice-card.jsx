/** A radio button as large as its answer. */
export function ChoiceCard({ children, ...input }) {
  return (
    <label className="relative flex min-h-13 cursor-pointer gap-3 border p-4 transition-colors duration-200 hover:border-foreground has-checked:border-foreground has-checked:shadow-[inset_0_0_0_1px_var(--foreground)] has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
      <input type="radio" className="mt-1 size-4 shrink-0 accent-foreground outline-none" {...input} />
      <span className="min-w-0 flex-1">{children}</span>
    </label>
  );
}
