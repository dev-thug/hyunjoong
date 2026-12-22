import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import en from "@/dictionaries/en.json";
import ko from "@/dictionaries/ko.json";
import type { PaginatedPostsResult } from "@/lib/posts";
import type { Post, PostCategory } from "@/types";
import BlogListing from "./BlogListing";

const post = (index: number, category: PostCategory = "Engineering"): Post => ({
  slug: `post-${index}`,
  lang: "en",
  title: `Post ${index}`,
  excerpt: "Excerpt",
  category,
  date: "2026-08-09",
  readTime: "7 min",
});

const render = (paginatedPosts: PaginatedPostsResult, query?: string): string =>
  renderToStaticMarkup(
    <BlogListing lang="en" blog={en.blog} paginatedPosts={paginatedPosts} query={query} />
  );

test("marks up listing dates as machine-readable time elements", () => {
  const markup = render({ items: [post(1)], currentPage: 1, totalPages: 1, totalItems: 1 });

  assert.match(markup, /<time dateTime="2026-08-09">2026-08-09<\/time> · 7 min/);
});

test("colours every category badge from the shared category record", () => {
  const markup = render({
    items: [post(1, "Business"), post(2, "Engineering"), post(3, "Insight")],
    currentPage: 1,
    totalPages: 1,
    totalItems: 3,
  });

  // Plain strings, not regexes: Tailwind scans test files too, and a
  // regex-escaped slash would split a colour/opacity class into a new utility.
  for (const badge of [
    'rounded border border-green-500/30 text-green-400">Business<',
    'rounded border border-blue-500/30 text-blue-400">Engineering<',
    'rounded border border-purple-500/30 text-purple-400">Insight<',
  ]) {
    assert.ok(markup.includes(badge), badge);
  }
});

test("continues numbering and adds the page crumb on later archive pages", () => {
  const markup = render({
    items: [post(7), post(8)],
    currentPage: 2,
    totalPages: 3,
    totalItems: 14,
  });

  assert.match(markup, />07<\/span>/);
  assert.match(markup, />08<\/span>/);
  assert.match(markup, /aria-current="page"[^>]*>Page 2</);
  assert.match(markup, /aria-label="Pagination"/);
  assert.doesNotMatch(markup, /tabindex/i);
});

test("shows the active query with a clear link and an empty state", () => {
  const markup = render(
    { items: [], currentPage: 1, totalPages: 1, totalItems: 0 },
    "nothing"
  );

  assert.match(markup, /<input[^>]*value="nothing"/);
  assert.match(markup, /<a[^>]*aria-label="Clear"[^>]*href="\/en\/blog"|<a[^>]*href="\/en\/blog"[^>]*aria-label="Clear"/);
  assert.match(markup, />0 results</);
  assert.match(markup, /No search results found/);
  assert.doesNotMatch(markup, /aria-label="Pagination"/);
});

test("offers no clear link on the unfiltered archive", () => {
  const markup = render({ items: [post(1)], currentPage: 1, totalPages: 1, totalItems: 1 });

  assert.match(markup, /<input[^>]*value=""/);
  assert.doesNotMatch(markup, /aria-label="Clear"/);
});

test("submits a search as GET /{lang}/blog?q=, the URL the proxy routes to search", () => {
  const markup = render({ items: [], currentPage: 1, totalPages: 1, totalItems: 0 });
  const form = markup.match(/<form\b[^>]*>/)?.[0] ?? "";
  const input = markup.match(/<input\b[^>]*>/)?.[0] ?? "";

  assert.match(form, /method="get"/);
  assert.match(form, /action="\/en\/blog"/);
  assert.match(input, /name="q"/);
});

test("dictionary templates keep the placeholders the listing substitutes", () => {
  for (const { blog } of [ko, en]) {
    assert.match(blog.results_count, /\{count\}/);
    assert.match(blog.read_post_aria, /\{title\}/);
    assert.match(blog.current_page, /\{page\}/);
  }
});
