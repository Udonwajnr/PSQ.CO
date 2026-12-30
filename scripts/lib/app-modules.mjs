/**
 * Lets a plain Node script import application code: resolves "@/…" and imports
 * written without an extension. Run scripts with
 *   node --conditions=react-server --env-file=.env.local --import ./scripts/lib/app-modules.mjs <script>
 * The condition is what allows "server-only" modules outside Next.js.
 */
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const src = new URL("../../src/", import.meta.url);
const isOurs = (url) => !url?.includes("/node_modules/");

function locate(url) {
  const file = fileURLToPath(url);
  const candidates = [file, `${file}.js`, `${file}/index.js`];
  const found = candidates.find((path) => existsSync(path) && statSync(path).isFile());
  return found && pathToFileURL(found).href;
}

registerHooks({
  resolve(specifier, context, next) {
    const local = specifier.startsWith("@/")
      ? new URL(specifier.slice(2), src)
      : specifier.startsWith(".") && context.parentURL && isOurs(context.parentURL)
        ? new URL(specifier, context.parentURL)
        : null;
    return next((local && locate(local)) ?? specifier, context);
  },
  // The project has no "type": "module", but every .js file in it is one.
  load: (url, context, next) =>
    next(url, url.endsWith(".js") && isOurs(url) ? { ...context, format: "module" } : context),
});
