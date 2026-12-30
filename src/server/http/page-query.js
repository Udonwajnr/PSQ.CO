import "server-only";

/**
 * The filters in a page's address, checked by the same schema as the API. An address that someone
 * edited by hand shows the unfiltered list with a message, instead of an error page.
 */
export async function readPageQuery(schema, searchParams) {
  const filled = Object.entries(await searchParams).filter(([, value]) => value !== "");
  const result = schema.safeParse(Object.fromEntries(filled));
  if (result.success) return { query: result.data, problem: null };
  return { query: {}, problem: result.error.issues[0].message };
}
