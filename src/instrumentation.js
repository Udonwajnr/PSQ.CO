/** Runs once per server start. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertEnvironment } = await import("@/server/startup");
    assertEnvironment();
  }
}
