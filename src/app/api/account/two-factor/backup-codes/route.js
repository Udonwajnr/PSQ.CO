import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { passwordOnlySchema, renewBackupCodes } from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** New backup codes. The earlier ones stop working. */
export const POST = createRouteHandler(async (request) => {
  const actor = await authenticateStaff(request);
  const input = await parseJsonBody(request, passwordOnlySchema);
  await limitAttempts(request.headers, "password", actor.id);
  return renewBackupCodes(actor, input, request.headers);
});
