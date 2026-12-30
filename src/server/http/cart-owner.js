import "server-only";
import { siteConfig } from "@/config/site";
import { getOptionalActor } from "@/server/auth/session";

const NAME = "store.cart";
const secure = siteConfig.url.startsWith("https://");
const TOKEN = /^[\w-]{43}$/;

/** Who a cart belongs to: the session, and the secret in the visitor's cookie. Nothing else counts. */
export async function cartOwner(request) {
  const actor = await getOptionalActor(request);
  const pairs = (request.headers.get("cookie") ?? "").split(";").map((pair) => pair.trim().split("="));
  const token = pairs.find(([name]) => name === NAME)?.[1];
  return { actor, userId: actor?.id ?? null, token: TOKEN.test(token ?? "") ? token : null };
}

/** `cookie` is what the cart module returned. The secret goes nowhere but here. */
export function respondWithCart(data, cookie, init) {
  const response = Response.json({ data }, init);
  if (cookie) {
    const [value, maxAge] = cookie === "clear" ? ["", 0] : [cookie, 30 * 24 * 60 * 60];
    response.headers.append(
      "set-cookie",
      `${NAME}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`,
    );
  }
  return response;
}
