import { respondWithCookies } from "@/server/http/cookies";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { acceptInvitation, acceptInvitationSchema } from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** Accepts an invitation. The role comes from the invitation, never from this request. */
export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, acceptInvitationSchema);
  await limitAttempts(request.headers, "useToken", input.token);
  return respondWithCookies(
    { accepted: true, signedIn: true },
    await acceptInvitation(input, request.headers),
  );
});
