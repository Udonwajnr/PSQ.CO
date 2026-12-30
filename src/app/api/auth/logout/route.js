import { respondWithCookies } from "@/server/http/cookies";
import { createRouteHandler } from "@/server/http/route-handler";
import { logOut } from "@/server/modules/identity";

/** Safe to call when already signed out. */
export const POST = createRouteHandler(async (request) =>
  respondWithCookies({ signedOut: true }, await logOut(request.headers)),
);
