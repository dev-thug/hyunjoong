import assert from "node:assert/strict";
import test from "node:test";
import { buildBlogFeed } from "./blog-feed";

const baseUrl = "https://hyunjoong.kim";

test("builds a complete RSS 2.0 channel with one item per post", () => {
  const feed = buildBlogFeed({
    baseUrl,
    lang: "en",
    title: "Tech Blog",
    description: "Technical writing",
    posts: [
      {
        slug: "reliable-ai-agents",
        title: "Reliable AI agents",
        excerpt: "Designing agents you can operate",
        date: "2026-08-09",
        category: "Engineering",
      },
    ],
  });

  assert.equal(
    feed,
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
      "<channel>",
      "<title>Tech Blog</title>",
      "<link>https://hyunjoong.kim/en/blog</link>",
      "<description>Technical writing</description>",
      "<language>en</language>",
      '<atom:link href="https://hyunjoong.kim/en/feed.xml" rel="self" type="application/rss+xml"/>',
      "<item>",
      "<title>Reliable AI agents</title>",
      "<link>https://hyunjoong.kim/en/blog/reliable-ai-agents</link>",
      '<guid isPermaLink="true">https://hyunjoong.kim/en/blog/reliable-ai-agents</guid>',
      "<pubDate>Sun, 09 Aug 2026 00:00:00 GMT</pubDate>",
      "<description>Designing agents you can operate</description>",
      "<category>Engineering</category>",
      "</item>",
      "</channel>",
      "</rss>",
      "",
    ].join("\n")
  );
});

test("escapes markup and drops characters XML cannot carry", () => {
  const feed = buildBlogFeed({
    baseUrl,
    lang: "ko",
    title: `R&D <"feed"> 'title'`,
    description: "a ]]> b",
    posts: [
      {
        slug: "escaped",
        title: "</title><script>alert(1)</script> & more",
        excerpt: "null\u0000 bell\u0007 escape\u001b lone\ud800 kept\ttab 한글 🚀",
        date: "2026-08-09",
        category: "Engineering",
      },
    ],
  });

  assert.ok(
    feed.includes("<title>R&amp;D &lt;&quot;feed&quot;&gt; &apos;title&apos;</title>")
  );
  assert.ok(feed.includes("<description>a ]]&gt; b</description>"));
  assert.ok(
    feed.includes(
      "<title>&lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt; &amp; more</title>"
    )
  );
  assert.ok(
    feed.includes("<description>null bell escape lone kept\ttab 한글 🚀</description>")
  );
  assert.equal(feed.match(/<title>/g)?.length, 2);
});

test("keeps an empty channel valid and omits an unparseable date", () => {
  const empty = buildBlogFeed({
    baseUrl,
    lang: "ko",
    title: "블로그",
    description: "설명",
    posts: [],
  });
  assert.doesNotMatch(empty, /<item>/);
  assert.match(empty, /<channel>[\s\S]*<language>ko<\/language>[\s\S]*<\/channel>\n<\/rss>\n$/);

  const undated = buildBlogFeed({
    baseUrl,
    lang: "ko",
    title: "블로그",
    description: "설명",
    posts: [
      {
        slug: "undated",
        title: "제목",
        excerpt: "요약",
        date: "2026-02-30",
        category: "Insight",
      },
    ],
  });
  assert.match(undated, /<item>/);
  assert.doesNotMatch(undated, /pubDate|Invalid Date/);
});
