import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Lets a test import route modules and call them. Import this file first.
 *
 * Next provides `server-only` and `next/font`, and compiles MDX and CSS, during
 * a build; outside one none of them load. All become an inert stand-in here, so
 * a page renders everything except the article body.
 */
const url = pathToFileURL(
  path.join(process.cwd(), "src/test-utils/empty-module.ts")
).href;

// Vercel runs the suite with NODE_ENV=production, where content is read once
// per process. These tests swap files between calls, so keep it re-readable.
Object.assign(process.env, { NODE_ENV: "test" });

registerHooks({
  resolve: (specifier, context, nextResolve) =>
    /^(?:server-only|next\/font\/google)$|\.(?:mdx|css)$/.test(specifier)
      ? { url, format: "module", shortCircuit: true }
      : nextResolve(specifier, context),
});
