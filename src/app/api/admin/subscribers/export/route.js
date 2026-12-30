import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { exportSubscribers } from "@/server/modules/inbox";

export const GET = createRouteHandler(async (request) => {
  const file = await exportSubscribers(await authenticateStaff(request));
  return new Response(file, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="newsletter.csv"',
    },
  });
});
