import assert from "node:assert/strict";
import test from "node:test";
import { withVercelEnv } from "@/test-utils/with-vercel-env";
import { GET, dynamic } from "./route";

test("serves the concise discovery index as UTF-8 plain text", async () => {
  await withVercelEnv("production", async () => {
    const response = await GET();
    const body = await response.text();

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^text\/plain; charset=utf-8$/);
    assert.match(body, /^# Hyunjoong Kim/m);
    assert.match(body, /Complete public-page index/);
  });
});

test("keeps preview discovery content empty", async () => {
  await withVercelEnv("preview", async () => {
    const response = await GET();
    assert.equal(await response.text(), "");
  });
});

test("is prerendered once at build time instead of revalidating", () => {
  assert.equal(dynamic, "force-static");
});
