import { createRouteHandler } from "@/server/http/route-handler";

/** Liveness: the process answers. Deliberately checks no dependencies. */
export const GET = createRouteHandler(() => ({ status: "live" }));
