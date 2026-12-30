/**
 * A field no person sees or reaches. Programs that fill in everything they find give themselves away,
 * and the server quietly drops what they send.
 */
export function Trap() {
  return (
    <div aria-hidden="true" className="absolute size-px overflow-hidden [clip-path:inset(50%)]">
      <label>
        Leave this empty
        <input name="website" type="text" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}
