import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const resolve = {
  alias: {
    "@": at("./src"),
    // The real package throws outside a React Server Components bundler.
    "server-only": at("./tests/server-only-stub.js"),
  },
};

export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: "unit", include: ["tests/unit/**/*.test.{js,jsx}"] } },
      {
        resolve,
        // Needs `npm run db:up`. Each worker has its own test database.
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.js"],
          globalSetup: "tests/integration/test-databases.js",
          hookTimeout: 30_000,
          testTimeout: 15_000,
        },
      },
    ],
  },
});
