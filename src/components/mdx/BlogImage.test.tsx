import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import BlogImage from "./BlogImage";

test("reserves the authored box and links to the original image in a new tab", () => {
  const markup = renderToStaticMarkup(
    <BlogImage src="/images/blog/example.png" alt="Example" width={700} height={394} />
  );

  assert.match(markup, /<img[^>]*width="700"[^>]*height="394"/);
  assert.match(markup, /<a[^>]*href="\/images\/blog\/example\.png"/);
  assert.match(markup, /<a[^>]*target="_blank"/);
});

test("never prefetches the original image file behind the figure link", () => {
  const source = readFileSync(
    path.join(process.cwd(), "src/components/mdx/BlogImage.tsx"),
    "utf8"
  );

  assert.match(source, /<Link[^>]*prefetch=\{false\}/);
});
