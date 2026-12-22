import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Lets a test import route modules and call them. Import this file first.
 *
 * Next provides `server-only` and compiles MDX during a build; outside one
 * neither resolves. Both become an empty component here, so a page renders
 * everything except the article body.
 */
const url = pathToFileURL(
  path.join(process.cwd(), "src/test-utils/empty-module.ts")
).href;

// Vercel runs the suite with NODE_ENV=production, where content is read once
// per process. These tests swap files between calls, so keep it re-readable.
Object.assign(process.env, { NODE_ENV: "test" });

registerHooks({
  resolve: (specifier, context, nextResolve) =>
    specifier === "server-only" || specifier.endsWith(".mdx")
      ? { url, format: "module", shortCircuit: true }
      : nextResolve(specifier, context),
});
