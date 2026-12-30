/**
 * Where to go after signing in. Only a path on this site is accepted, so a link to our login page
 * cannot be used to send someone elsewhere.
 */
export function safePath(value, fallback) {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  const base = "http://store.invalid";
  // Parsed the way a browser would, which also catches "//other.site" and "/\other.site".
  if (!URL.canParse(value, base)) return fallback;
  const { origin, pathname, search } = new URL(value, base);
  return origin === base ? pathname + search : fallback;
}
