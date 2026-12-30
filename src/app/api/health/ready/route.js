import { createRouteHandler } from "@/server/http/route-handler";
import { checkReadiness } from "@/server/modules/health";

/** Readiness: dependencies are reachable, so this instance can take traffic. */
export const GET = createRouteHandler(() => checkReadiness());
