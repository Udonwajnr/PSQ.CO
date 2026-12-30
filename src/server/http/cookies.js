import "server-only";

/** Sends data together with the cookies the identity module produced. */
export function respondWithCookies(data, setCookies) {
  const response = Response.json({ data });
  for (const cookie of setCookies) response.headers.append("set-cookie", cookie);
  return response;
}
