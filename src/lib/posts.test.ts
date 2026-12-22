import assert from "node:assert/strict";
import test from "node:test";
import type { Post } from "@/types/blog";
import {
  BLOG_POSTS_PAGE_SIZE,
  filterPosts,
  getAllPosts,
  getAvailablePostLocales,
  getBlogPageCount,
  getPostBySlug,
  getPostSourceBySlug,
  getPostsPage,
  parsePost,
  searchPosts,
} from "./posts";

const source = (overrides: Record<string, string> = {}): string => {
  const fields: Record<string, string> = {
    title: '"Reliable Agents"',
    excerpt: '"A practical guide"',
    category: '"Engineering"',
    date: '"2026-08-09"',
    readTime: '"7 min"',
    lang: '"en"',
    ...overrides,
  };
  const lines = Object.entries(fields).map(([key, value]) => `  ${key}: ${value},`);
  return `export const metadata = {\n${lines.join("\n")}\n};\n\n## Body\n`;
};

const identifier = { slug: "reliable-agents", lang: "en" } as const;

test("parses published post metadata from the MDX metadata export", () => {
  assert.deepEqual(
    parsePost(
      source({
        updatedAt: '"2026-09-01"',
        image: '"/images/blog/cover.png"',
        keywords: '[" AI agents ", "reliability"]',
        hidden: "true",
      }),
      identifier
    ),
    {
      slug: "reliable-agents",
      lang: "en",
      title: "Reliable Agents",
      excerpt: "A practical guide",
      category: "Engineering",
      date: "2026-08-09",
      updatedAt: "2026-09-01",
      image: "/images/blog/cover.png",
      readTime: "7 min",
      keywords: ["AI agents", "reliability"],
      hidden: true,
    }
  );
});

test("optional post fields are omitted unless they are valid", () => {
  const post = parsePost(
    source({ updatedAt: '"2026-08-01"', keywords: '"ai agents, reliability"', hidden: "false" }),
    identifier
  );
  assert.ok(post);
  for (const field of ["updatedAt", "keywords", "hidden"]) {
    assert.equal(field in post, false, field);
  }
  assert.equal(post.image, undefined);
});

test("rejects posts the site cannot publish safely", () => {
  const rejected = [
    "# metadata export is missing",
    source({ title: '"   "' }),
    source({ readTime: "7" }),
    source({ date: '"2026-02-30"' }),
    source({ date: '"08/09/2026"' }),
    source({ category: '"Opinion"' }),
    source({ lang: '"ko"' }),
    source({ lang: '"fr"' }),
  ];
  for (const candidate of rejected) {
    assert.equal(parsePost(candidate, identifier), null, candidate);
  }
});

test("blog page count never drops below one page", () => {
  assert.equal(getBlogPageCount(0), 1);
  assert.equal(getBlogPageCount(BLOG_POSTS_PAGE_SIZE), 1);
  assert.equal(getBlogPageCount(BLOG_POSTS_PAGE_SIZE + 1), 2);
});

test("posts are listed newest first with a deterministic slug tie-break", async () => {
  for (const lang of ["ko", "en"]) {
    const posts = await getAllPosts(lang);
    assert.ok(posts.length > 0);
    assert.deepEqual(await getPostBySlug(posts[0].slug, lang), posts[0]);
    for (const [index, post] of posts.entries()) {
      assert.equal(post.lang, lang);
      assert.notEqual(post.hidden, true);
      const previous = posts[index - 1];
      if (previous) {
        assert.ok(
          previous.date > post.date || (previous.date === post.date && previous.slug.localeCompare(post.slug) < 0),
          `${previous.slug} must sort before ${post.slug}`
        );
      }
    }
  }
  assert.deepEqual(await getAllPosts("fr"), []);
});

test("post lookups reject unknown slugs, unsupported locales and path traversal", async () => {
  const [post] = await getAllPosts("ko");
  assert.ok(await getPostSourceBySlug(post.slug, "ko"));
  assert.ok((await getAvailablePostLocales(post.slug)).includes("ko"));
  for (const [slug, lang] of [["../projects/mamma", "ko"], [post.slug, "../../en"], [post.slug, "fr"], ["missing-post", "ko"]]) {
    assert.equal(await getPostBySlug(slug, lang), null);
    assert.equal(await getPostSourceBySlug(slug, lang), null);
  }
  assert.deepEqual(await getAvailablePostLocales("missing-post"), []);
});

test("archive pages slice the locale's posts and clamp out-of-range page numbers", async () => {
  const posts = await getAllPosts("ko");
  const totalPages = getBlogPageCount(posts.length);
  const first = await getPostsPage("ko", 1);
  assert.deepEqual(first, {
    items: posts.slice(0, BLOG_POSTS_PAGE_SIZE),
    currentPage: 1,
    totalPages,
    totalItems: posts.length,
  });

  const last = await getPostsPage("ko", totalPages + 5, BLOG_POSTS_PAGE_SIZE);
  assert.equal(last.currentPage, totalPages);
  assert.deepEqual(last.items, posts.slice((totalPages - 1) * BLOG_POSTS_PAGE_SIZE));
  assert.equal((await getPostsPage("ko", Number.NaN)).currentPage, 1);
  assert.deepEqual(await getPostsPage("fr", 1), { items: [], currentPage: 1, totalPages: 1, totalItems: 0 });
});

test("search matches title, excerpt, category and keywords case-insensitively", async () => {
  const posts = await getAllPosts("en");
  const keyword = posts.find((post) => post.keywords?.length)?.keywords?.[0];
  assert.ok(keyword);

  const result = await getPostsPage("en", 1, Number.MAX_SAFE_INTEGER, `  ${keyword.toUpperCase()}  `);
  const expected = posts.filter((post) =>
    [post.title, post.excerpt, post.category, ...(post.keywords ?? [])].join(" ").toLowerCase().includes(keyword.toLowerCase())
  );
  assert.ok(expected.length > 0);
  assert.deepEqual(result, { items: expected, currentPage: 1, totalPages: 1, totalItems: expected.length });
  assert.equal((await getPostsPage("en", 1, Number.MAX_SAFE_INTEGER, "zz-no-such-topic-zz")).totalItems, 0);
  assert.deepEqual((await getPostsPage("en", 1, Number.MAX_SAFE_INTEGER, "   ")).items, posts);
});

// The published content has no hidden post and no keyword-only search hit, so
// the filters are pinned with fixtures instead of the real collection.
const fixturePost = (slug: string, overrides: Partial<Post> = {}): Post => ({
  slug,
  lang: "ko",
  title: `Title of ${slug}`,
  excerpt: "Plain excerpt",
  category: "Engineering",
  date: "2026-08-09",
  readTime: "5 min",
  ...overrides,
});

test("hidden posts are listed only on request, and never across locales", () => {
  const posts = [
    fixturePost("public-ko"),
    fixturePost("hidden-ko", { hidden: true }),
    fixturePost("public-en", { lang: "en" }),
    fixturePost("hidden-en", { lang: "en", hidden: true }),
  ];
  const slugs = (result: readonly Post[]) => result.map((post) => post.slug);

  assert.deepEqual(slugs(filterPosts(posts, "ko")), ["public-ko"]);
  assert.deepEqual(slugs(filterPosts(posts, "ko", true)), ["public-ko", "hidden-ko"]);
  assert.deepEqual(slugs(filterPosts(posts)), ["public-ko", "public-en"]);
  assert.deepEqual(slugs(filterPosts(posts, undefined, true)), slugs(posts));
  assert.deepEqual(filterPosts(posts, "fr", true), []);
});

test("search finds a post by a keyword that appears nowhere else", () => {
  const posts = [
    fixturePost("by-keyword", { keywords: ["Observability"] }),
    fixturePost("by-category", { category: "Insight" }),
    fixturePost("by-excerpt", { excerpt: "Notes on tracing" }),
    fixturePost("unrelated"),
  ];
  const slugs = (query: string) => searchPosts(posts, query).map((post) => post.slug);

  assert.deepEqual(slugs("  OBSERVABILITY "), ["by-keyword"]);
  assert.deepEqual(slugs("insight"), ["by-category"]);
  assert.deepEqual(slugs("tracing"), ["by-excerpt"]);
  assert.deepEqual(slugs("title of unrelated"), ["unrelated"]);
  assert.deepEqual(slugs("zz-no-such-topic-zz"), []);
  assert.equal(searchPosts(posts, "   "), posts);
});

test("a post published in one locale only reports just that locale", async () => {
  const koSlugs = new Set((await getAllPosts("ko")).map((post) => post.slug));
  const enSlugs = new Set((await getAllPosts("en")).map((post) => post.slug));
  const koOnly = [...koSlugs].find((slug) => !enSlugs.has(slug));
  const paired = [...koSlugs].find((slug) => enSlugs.has(slug));
  assert.ok(koOnly && paired);

  assert.deepEqual(await getAvailablePostLocales(koOnly), ["ko"]);
  assert.deepEqual((await getAvailablePostLocales(paired)).sort(), ["en", "ko"]);
});
