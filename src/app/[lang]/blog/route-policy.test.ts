import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { i18n } from "@/i18n-config";
import { getAllPosts, getAvailablePostLocales, getPostBySlug } from "@/lib/posts";

const readRoute = (relativePath: string): string =>
  readFileSync(
    path.join(process.cwd(), "src/app/[lang]/blog", relativePath),
    "utf8"
  );

const listingRoute = readRoute("page.tsx");
const archiveRoute = readRoute("page/[page]/page.tsx");
const searchRoute = readRoute("search/page.tsx");
const detailRoute = readRoute("[slug]/page.tsx");

test("keeps the prerendered post route independent of request data", () => {
  // Awaiting searchParams here made /en/blog/<Korean-only slug> fail at
  // runtime with DYNAMIC_SERVER_USAGE (HTTP 500).
  assert.doesNotMatch(detailRoute, /searchParams|cookies\(|headers\(/);
});

test("sends a missing translation to the published locale with a temporary redirect", () => {
  assert.match(
    detailRoute,
    /redirect\(`\/\$\{availableLang\}\/blog\/\$\{slug\}`\)/
  );
  assert.doesNotMatch(detailRoute, /permanentRedirect/);
});

test("every post missing in one locale has exactly one published locale to redirect to", async () => {
  const slugs = new Set((await getAllPosts()).map((post) => post.slug));

  for (const slug of slugs) {
    for (const lang of i18n.locales) {
      if (await getPostBySlug(slug, lang)) {
        continue;
      }

      const available = await getAvailablePostLocales(slug);
      assert.equal(available.length, 1, slug);
      assert.notEqual(available[0], lang, slug);
      assert.ok(await getPostBySlug(slug, available[0]), slug);
    }
  }

  assert.deepEqual(await getAvailablePostLocales("no-such-post"), []);
});

test("fails closed when a published post's MDX cannot be imported", () => {
  assert.match(detailRoute, /loadRequiredContent\(/);
  assert.doesNotMatch(detailRoute, /catch\s*[({]/);
});

test("canonicalizes /blog/page/1 to /blog with a permanent redirect", () => {
  assert.match(archiveRoute, /permanentRedirect\(`\/\$\{lang\}\/blog`\)/);
});

test("prerenders only the parent locale's posts and archive pages", () => {
  for (const source of [detailRoute, archiveRoute]) {
    assert.match(
      source,
      /generateStaticParams(?:\s*=\s*async)?\s*\(\{\s*params:\s*\{\s*lang\s*\},?\s*\}/
    );
    assert.doesNotMatch(source, /i18n\.locales/);
  }
});

test("validates the locale segment instead of casting it", () => {
  for (const source of [listingRoute, archiveRoute, searchRoute, detailRoute]) {
    assert.match(source, /getRouteLocale\(params\)/);
    assert.doesNotMatch(source, /\bas\s+(?:Locale\b|\{\s*lang:\s*Locale)/);
  }
});

test("keeps filtered search rendered per request", () => {
  assert.match(searchRoute, /export const dynamic = "force-dynamic"/);
});
