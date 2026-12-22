import assert from "node:assert/strict";
import test from "node:test";
import { buildContentDetailMetadata } from "./content-detail";
import { buildLocalizedPageMetadata } from "./localized-page";
import {
  INDEXABLE_ROBOTS,
  buildHreflangLanguages,
  getIndexableRobots,
} from "./shared";
import { withVercelEnv } from "@/test-utils/with-vercel-env";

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

test("states the same robots policy in the meta tag as the deployment's header", async () => {
  await withVercelEnv("production", () => {
    assert.equal(getIndexableRobots(), INDEXABLE_ROBOTS);
  });

  await withVercelEnv("preview", () => {
    const noIndex = { index: false, follow: false };

    assert.deepEqual(getIndexableRobots(), noIndex);
    assert.deepEqual(
      buildLocalizedPageMetadata({
        lang: "ko",
        path: "/blog",
        title: "Blog",
        description: "Posts",
      }).robots,
      noIndex
    );
    assert.deepEqual(
      buildContentDetailMetadata({
        lang: "en",
        slug: "a-post",
        section: "blog",
        title: "A post",
        description: "About a post",
        availableLocales: { ko: true, en: true },
      }).robots,
      noIndex
    );
  });
});
