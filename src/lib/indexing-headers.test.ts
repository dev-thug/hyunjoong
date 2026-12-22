import assert from "node:assert/strict";
import test from "node:test";
import config from "../../next.config";
import { withVercelEnv } from "@/test-utils/with-vercel-env";

test("actual Next headers protect custom-domain previews without blocking production", async () => {
  const { headers } = config;
  if (!headers) throw new Error("Expected deployment response headers");
  for (const environment of ["production", "preview", "development"]) {
    await withVercelEnv(environment, async () => {
      const rules = await headers();
      const global = rules.find(rule => rule.source === "/(.*)");
      const robots = global?.headers.find(header => header.key === "X-Robots-Tag");
      assert.equal(robots?.value, environment === "production" ? undefined : "noindex, nofollow");
      const api = rules.find(rule => rule.source === "/api/:path*");
      assert.equal(api?.headers.find(header => header.key === "X-Robots-Tag")?.value, "noindex, nofollow");
    });
  }
});
