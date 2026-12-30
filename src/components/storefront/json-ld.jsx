/** Facts for search engines, in schema.org's words. `<` is escaped so no text can close the tag. */
export function JsonLd({ data }) {
  const json = JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
