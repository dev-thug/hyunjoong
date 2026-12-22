import assert from "node:assert/strict";
import test from "node:test";
import { buildHreflangLanguages } from "./shared";

const baseUrl = "https://hyunjoong.kim";

test("lists both locales and defaults x-default to Korean", () => {
  assert.deepEqual(buildHreflangLanguages(baseUrl, ""), {
    ko: `${baseUrl}/ko`,
    en: `${baseUrl}/en`,
    "x-default": `${baseUrl}/ko`,
  });
  assert.deepEqual(
    Object.keys(buildHreflangLanguages(baseUrl, "/blog", { ko: true, en: true })),
    ["ko", "en", "x-default"]
  );
});

test("falls back to English as x-default when Korean is unavailable", () => {
  assert.deepEqual(
    buildHreflangLanguages(baseUrl, "/blog/page/6", { ko: true, en: false }),
    {
      ko: `${baseUrl}/ko/blog/page/6`,
      "x-default": `${baseUrl}/ko/blog/page/6`,
    }
  );
  assert.deepEqual(buildHreflangLanguages(baseUrl, "/blog/only-en", { en: true }), {
    en: `${baseUrl}/en/blog/only-en`,
    "x-default": `${baseUrl}/en/blog/only-en`,
  });
});

test("emits no alternates when no locale is available", () => {
  assert.deepEqual(buildHreflangLanguages(baseUrl, "/blog/none", {}), {});
});
