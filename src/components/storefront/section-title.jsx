/** Two-tone section title from the references: the first part grey, the rest black. */
export function SectionTitle({ lead, children, ...props }) {
  return (
    <h2 className="type-title" data-motion="title" {...props}>
      {lead ? <span className="text-muted-foreground">{lead} </span> : null}
      {children}
    </h2>
  );
}
