import "server-only";
import { unstable_rethrow } from "next/navigation";
import { isDatabaseUnreachable } from "@/server/db/errors";
import { AppError, forbidden, serviceUnavailable } from "@/server/errors/app-error";
import { logger } from "@/server/logging/logger";

const REQUEST_ID = /^[\w-]{8,64}$/;

/**
 * Wraps a Route Handler with request IDs and the single error contract:
 *   { error: { code, message, details?, requestId } }
 *
 * Handlers return a Response, or plain data to be sent as { data }.
 */
export function createRouteHandler(handler) {
  return async function routeHandler(request, context) {
    // Reading headers first also marks the route as request-time for Next.js.
    const incoming = request.headers.get("x-request-id");
    const requestId = incoming && REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();

    let response;
    try {
      refuseCrossSite(request);
      const result = await handler(request, { ...context, requestId });
      response = result instanceof Response ? result : Response.json({ data: result ?? null });
    } catch (error) {
      unstable_rethrow(error); // redirect(), notFound() and prerender signals belong to Next.js
      response = toErrorResponse(error, request, requestId);
    }

    // Rebuilt because some Responses (e.g. Response.redirect) have immutable headers.
    const headers = new Headers(response.headers);
    headers.set("x-request-id", requestId);
    if (!headers.has("cache-control")) headers.set("cache-control", "no-store");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };
}

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

/**
 * CSRF protection. A browser always says where a change came from, so a change started by another
 * site is refused. Callers that are not browsers send neither header, and carry no visitor's cookies.
 */
function refuseCrossSite(request) {
  if (SAFE_METHODS.includes(request.method)) return;
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const otherSite = origin && (!URL.canParse(origin) || new URL(origin).host !== host);
  if (otherSite || request.headers.get("sec-fetch-site") === "cross-site") {
    throw forbidden("This request came from another site.");
  }
}

function toErrorResponse(thrown, request, requestId) {
  // A clean 503 for the visitor; the reason goes to the log only.
  const error = isDatabaseUnreachable(thrown) ? serviceUnavailable(undefined, { cause: thrown }) : thrown;
  const expected = error instanceof AppError;
  const status = expected ? error.status : 500;

  if (status >= 500) {
    // Path only: query strings can carry tokens or personal data.
    logger.error("Request failed", {
      requestId,
      method: request.method,
      path: new URL(request.url).pathname,
      error,
    });
  }

  return Response.json(
    {
      error: {
        code: expected ? error.code : "INTERNAL_ERROR",
        message: expected ? error.message : "Something went wrong on our side. Try again.",
        ...(expected && error.details ? { details: error.details } : {}),
        requestId,
      },
    },
    { status, headers: error.retryAfter ? { "retry-after": String(error.retryAfter) } : {} },
  );
}
