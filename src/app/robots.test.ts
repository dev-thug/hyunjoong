import assert from "node:assert/strict";
import test from "node:test";
import robots from "./robots";
import { getSiteBaseUrl } from "@/lib/site-config";
import { withVercelEnv } from "@/test-utils/with-vercel-env";

test("keeps production crawl access public without inventing bot-specific policy", async () => {
  await withVercelEnv("production", () => {
    const result = robots();
    assert.deepEqual(result.rules, [{ userAgent: "*", allow: "/" }]);
    assert.equal(result.sitemap, `${getSiteBaseUrl()}/sitemap.xml`);
  });
});

test("does not emit the non-standard Host directive", async () => {
  await withVercelEnv("production", () => {
    assert.deepEqual(Object.keys(robots()).sort(), ["rules", "sitemap"]);
  });
});

test("keeps previews crawlable so noindex headers can be observed", async () => {
  await withVercelEnv("preview", () => {
    const result = robots();
    assert.deepEqual(result.rules, [{ userAgent: "*", allow: "/" }]);
    assert.equal(result.sitemap, undefined);
  });
});
