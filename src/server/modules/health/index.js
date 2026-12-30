import "server-only";
import { pingDatabase } from "@/server/db/connection";
import { serviceUnavailable } from "@/server/errors/app-error";

/** Throws a 503 when a dependency needed to serve traffic is down. */
export async function checkReadiness() {
  try {
    await pingDatabase();
  } catch (cause) {
    throw serviceUnavailable("The database is not reachable.", { cause });
  }
  return { status: "ready", checks: { database: "up" } };
}
