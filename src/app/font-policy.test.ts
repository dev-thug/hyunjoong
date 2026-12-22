import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const read = (file: string): string =>
  readFileSync(path.join(process.cwd(), file), "utf8");

test("leaves Korean text to system fonts instead of a render-blocking webfont", () => {
  const globals = read("src/app/globals.css");

  // Its unicode-range rules alone are about 80 KB of CSS on every page.
  assert.doesNotMatch(read("src/app/fonts.ts"), /_KR\b/);
  for (const [, stack] of globals.matchAll(/(?:font-family|--font-sans|--font-mono):([^;]+);/g)) {
    assert.match(stack, /var\(--font-korean-system\)/);
  }
});

test("declares fonts once for both root documents", () => {
  for (const file of ["src/app/[lang]/layout.tsx", "src/app/global-not-found.tsx"]) {
    const rootDocument = read(file);

    assert.match(rootDocument, /from "@\/app\/fonts"/);
    assert.doesNotMatch(rootDocument, /next\/font/);
  }
});
