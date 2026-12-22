import "@/test-utils/route-modules";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { generateMetadata } from "@/app/[lang]/page";
import { i18n } from "@/i18n-config";
import { getDeveloperSearchMetadata } from "./metadata/developer-search";
import { getSiteBaseUrl } from "./site-config";

const homeMetadata = (lang: string) =>
  generateMetadata({ params: Promise.resolve({ lang }) });

test("keeps the home canonical out of the shared locale layout", async () => {
  const layout = readFileSync(
    path.join(process.cwd(), "src/app/[lang]/layout.tsx"),
    "utf8"
  );

  // Every nested page would inherit it.
  assert.doesNotMatch(layout, /canonical:/);
  for (const lang of i18n.locales) {
    assert.equal(
      (await homeMetadata(lang)).alternates?.canonical,
      `${getSiteBaseUrl()}/${lang}`
    );
  }
});

test("uses the exact localized home title and description for social metadata", async () => {
  for (const lang of i18n.locales) {
    const { title, description } = getDeveloperSearchMetadata(lang, "home");
    const metadata = await homeMetadata(lang);

    assert.deepEqual(metadata.title, { absolute: title });
    assert.equal(metadata.description, description);
    for (const social of [metadata.openGraph, metadata.twitter]) {
      assert.equal(social?.title, title);
      assert.equal(social?.description, description);
    }
  }
});
