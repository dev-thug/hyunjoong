import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import en from "@/dictionaries/en.json";
import Pagination from "./Pagination";

const render = (currentPage: number, totalPages: number): string =>
  renderToStaticMarkup(
    <Pagination
      basePath="/en/blog"
      currentPage={currentPage}
      totalPages={totalPages}
      labels={en.blog}
    />
  );

const attributesOf = (markup: string, tag: string): Record<string, string>[] =>
  [...markup.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, "g"))].map(([, attributes]) =>
    Object.fromEntries(
      [...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value])
    )
  );

const linkTargets = (markup: string): Record<string, string> =>
  Object.fromEntries(
    attributesOf(markup, "a").map((link) => [link["aria-label"], link.href])
  );

const disabledSteps = (markup: string): string[] =>
  attributesOf(markup, "span")
    .filter((span) => span["aria-disabled"] === "true")
    .map((span) => span["aria-label"]);

const pageSequence = (markup: string): string[] =>
  [...markup.matchAll(/<li[^>]*>(?:<(?:a|span)[^>]*>(\d+)<\/(?:a|span)>|(\.\.\.))<\/li>/g)].map(
    ([, page, ellipsis]) => page ?? ellipsis
  );

test("renders nothing when there is only one page", () => {
  assert.equal(render(1, 1), "");
});

test("disables the backward steps on the first page", () => {
  const markup = render(1, 3);

  assert.deepEqual(disabledSteps(markup), ["First", "Previous page"]);
  assert.deepEqual(linkTargets(markup), {
    "Go to page: Page 2": "/en/blog/page/2",
    "Go to page: Page 3": "/en/blog/page/3",
    "Next page": "/en/blog/page/2",
    Last: "/en/blog/page/3",
  });
  assert.equal(
    attributesOf(markup, "span").find((span) => span["aria-current"] === "page")?.["aria-label"],
    "Current page 1"
  );
});

test("links page 1 at the base path, never at /page/1", () => {
  const markup = render(2, 3);

  assert.deepEqual(disabledSteps(markup), []);
  assert.deepEqual(linkTargets(markup), {
    First: "/en/blog",
    "Previous page": "/en/blog",
    "Go to page: Page 1": "/en/blog",
    "Go to page: Page 3": "/en/blog/page/3",
    "Next page": "/en/blog/page/3",
    Last: "/en/blog/page/3",
  });
});

test("disables the forward steps on the last page", () => {
  const markup = render(3, 3);

  assert.deepEqual(disabledSteps(markup), ["Next page", "Last"]);
  assert.equal(linkTargets(markup)["Previous page"], "/en/blog/page/2");
});

test("collapses distant pages into ellipses around the current page", () => {
  assert.deepEqual(pageSequence(render(4, 7)), ["1", "2", "3", "4", "5", "6", "7"]);
  assert.deepEqual(pageSequence(render(1, 10)), ["1", "2", "...", "10"]);
  assert.deepEqual(pageSequence(render(5, 10)), ["1", "...", "4", "5", "6", "...", "10"]);
  assert.deepEqual(pageSequence(render(10, 10)), ["1", "...", "9", "10"]);
});

test("never skips a page without an ellipsis, wherever the current page is", () => {
  const total = 10;

  for (let current = 1; current <= total; current += 1) {
    const sequence = pageSequence(render(current, total));

    assert.equal(sequence[0], "1");
    assert.equal(sequence.at(-1), String(total));
    assert.ok(sequence.includes(String(current)));
    for (const [index, item] of sequence.entries()) {
      const next = sequence[index + 1];
      if (item !== "..." && next !== undefined && next !== "...") {
        assert.equal(Number(next), Number(item) + 1, `page ${current}: ${sequence.join(" ")}`);
      }
    }
  }
});
