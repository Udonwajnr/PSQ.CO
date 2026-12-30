import "server-only";
import { getServerEnv } from "@/config/env";

/**
 * A misconfigured production server must exit so the deploy visibly fails.
 * Left to throw, Next.js would keep running and answer every request with 500.
 */
export function assertEnvironment() {
  try {
    getServerEnv();
  } catch (error) {
    if (process.env.NODE_ENV !== "production") throw error;
    console.error(error.message);
    process.exit(1);
  }
}
