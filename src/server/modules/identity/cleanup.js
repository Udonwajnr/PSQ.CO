import "server-only";
import { getDatabase } from "@/server/db/connection";

/** Expired records are never accepted; this only stops them piling up. For `npm run db:cleanup`. */
export async function deleteExpired() {
  const database = getDatabase();
  const where = { expiresAt: { lt: new Date() } };
  const [sessions, tokens, invitations] = await Promise.all([
    database.session.deleteMany({ where }),
    database.oneTimeToken.deleteMany({ where }),
    database.staffInvitation.deleteMany({ where }),
  ]);
  return sessions.count + tokens.count + invitations.count;
}
