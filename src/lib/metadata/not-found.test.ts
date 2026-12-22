import assert from "node:assert/strict";
import test from "node:test";
import { buildNotFoundMetadata } from "./not-found";
import { NOT_FOUND_METADATA_TITLE } from "@/lib/site-config";

test("builds noindex metadata without a canonical for missing resources", () => {
  const metadata = buildNotFoundMetadata();

  assert.deepEqual(metadata.robots, { index: false, follow: false });
  assert.equal(metadata.alternates?.canonical, null);
});

test("opts the 404 title out of the layout title template", () => {
  assert.deepEqual(buildNotFoundMetadata().title, {
    absolute: NOT_FOUND_METADATA_TITLE,
  });
  assert.equal(NOT_FOUND_METADATA_TITLE, "Not Found | 김현중");
});
