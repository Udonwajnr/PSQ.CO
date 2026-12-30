import { unauthenticated } from "@/server/errors/app-error";
import { createRouteHandler } from "@/server/http/route-handler";
import { endAllSessions, findSession, listSessions } from "@/server/modules/identity";

async function requireSession(request) {
  const session = await findSession(request.headers);
  if (!session) throw unauthenticated();
  return session;
}

export const GET = createRouteHandler(async (request) => {
  const { actor, sessionId } = await requireSession(request);
  return { items: await listSessions(actor, sessionId) };
});

/** Signs out everywhere, this device included. */
export const DELETE = createRouteHandler(async (request) => {
  const { actor } = await requireSession(request);
  return endAllSessions(actor);
});
