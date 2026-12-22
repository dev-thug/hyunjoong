import assert from "node:assert/strict";
import test from "node:test";
import { getAllPosts } from "@/lib/posts";
import { getSiteBaseUrl } from "@/lib/site-config";
import { withVercelEnv } from "@/test-utils/with-vercel-env";
import { GET, dynamic, dynamicParams, generateStaticParams } from "./route";

const baseUrl = getSiteBaseUrl();

const request = (lang: string): Promise<Response> =>
  GET(new Request(`${baseUrl}/${lang}/feed.xml`), {
    params: Promise.resolve({ lang }),
  });

const itemLinks = (body: string): string[] =>
  [...body.matchAll(/<item>\n<title>[^\n]*<\/title>\n<link>([^<]+)<\/link>/g)].map(
    (match) => match[1]
  );

test("prerenders one static feed per supported locale", () => {
  assert.equal(dynamic, "force-static");
  assert.equal(dynamicParams, false);
  assert.deepEqual(generateStaticParams(), [{ lang: "ko" }, { lang: "en" }]);
});

test("serves every visible post of the locale, newest first, as RSS", async () => {
  await withVercelEnv("production", async () => {
    for (const lang of ["ko", "en"] as const) {
      const [response, visiblePosts, allPosts] = await Promise.all([
        request(lang),
        getAllPosts(lang),
        getAllPosts(lang, { includeHidden: true }),
      ]);
      const body = await response.text();

      assert.equal(response.status, 200);
      assert.equal(
        response.headers.get("content-type"),
        "application/rss+xml; charset=utf-8"
      );
      assert.ok(body.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"'));
      assert.ok(body.includes(`<link>${baseUrl}/${lang}/blog</link>`));
      assert.ok(body.includes(`<language>${lang}</language>`));
      assert.ok(
        body.includes(
          `<atom:link href="${baseUrl}/${lang}/feed.xml" rel="self" type="application/rss+xml"/>`
        )
      );
      assert.ok(visiblePosts.length > 0);
      assert.deepEqual(
        itemLinks(body),
        visiblePosts.map((post) => `${baseUrl}/${lang}/blog/${post.slug}`)
      );
      assert.equal(body.match(/<pubDate>/g)?.length, visiblePosts.length);
      assert.equal(
        body.match(/<guid isPermaLink="true">/g)?.length,
        visiblePosts.length
      );
      for (const post of allPosts.filter((item) => item.hidden)) {
        assert.ok(
          !body.includes(`/blog/${post.slug}<`),
          `hidden post must not appear in the feed: ${post.slug}`
        );
      }
      assert.doesNotMatch(body, /&(?!(?:amp|lt|gt|quot|apos);)/);
    }
  });
});

test("publishes no entries outside production, like the sitemap", async () => {
  await withVercelEnv("preview", async () => {
    const response = await request("ko");
    const body = await response.text();

    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("content-type"),
      "application/rss+xml; charset=utf-8"
    );
    assert.match(body, /<channel>[\s\S]*<\/channel>/);
    assert.doesNotMatch(body, /<item>/);
  });
});

test("answers 404 for a locale the site does not publish", async () => {
  await withVercelEnv("production", async () => {
    for (const lang of ["fr", "KO", "", "ko/../en"]) {
      const response = await request(lang);

      assert.equal(response.status, 404);
      assert.doesNotMatch(await response.text(), /<rss/);
    }
  });
});
