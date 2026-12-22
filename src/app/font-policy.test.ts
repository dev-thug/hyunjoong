import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const fontsPath = path.join(process.cwd(), "src/app/fonts.ts");
const globalsPath = path.join(process.cwd(), "src/app/globals.css");
const rootDocumentPaths = [
  "src/app/[lang]/layout.tsx",
  "src/app/global-not-found.tsx",
].map((file) => path.join(process.cwd(), file));

test("keeps a non-preloaded Korean webfont for glyph coverage without competing for the initial LCP", () => {
  const fonts = readFileSync(fontsPath, "utf8");
  const globals = readFileSync(globalsPath, "utf8");

  assert.match(fonts, /Noto_Sans_KR/);
  assert.match(fonts, /preload:\s*false/);
  assert.match(fonts, /weight:\s*\["400"\]/);
  assert.match(
    globals,
    /\.font-montserrat\s*\{[\s\S]*?var\(--font-noto-sans-kr\)/
  );
});

test("loads fonts once so every root document shares a single font stylesheet", () => {
  for (const rootDocumentPath of rootDocumentPaths) {
    const rootDocument = readFileSync(rootDocumentPath, "utf8");

    assert.match(rootDocument, /from "@\/app\/fonts"/);
    assert.match(rootDocument, /notoSansKr\.variable/);
    assert.doesNotMatch(rootDocument, /next\/font/);
  }
});
