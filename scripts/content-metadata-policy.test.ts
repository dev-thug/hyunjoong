import assert from "node:assert/strict";
import test from "node:test";
import { parsePost } from "../src/lib/posts";
import {
  validateContentEntryName,
  validateContentFile,
  validatePostFile,
  validateProjectFile,
  type ContentMetadataIssue,
} from "./content-metadata-policy";

const metadata = (fields: Record<string, string>): string => {
  const lines = Object.entries(fields).map(([key, value]) => `  ${key}: ${value},`);
  return `export const metadata = {\n${lines.join("\n")}\n};\n\n## Body\n`;
};

const post = (overrides: Record<string, string> = {}): string =>
  metadata({
    title: '"Reliable Agents"',
    excerpt: '"A practical guide"',
    category: '"Engineering"',
    date: '"2026-08-09"',
    readTime: '"7 min"',
    lang: '"ko"',
    keywords: '["AI agents", "reliability"]',
    ...overrides,
  });

const project = (overrides: Record<string, string> = {}): string =>
  metadata({
    id: '"p7"',
    title: '"Example"',
    adCopy: '"Ad copy"',
    description: '"Description"',
    highlight: '"Highlight"',
    image: '"/images/projects/example.webp"',
    lang: '"ko"',
    tags: '["Next.js"]',
    metrics: '[{ label: "Users", value: "1k" }]',
    ...overrides,
  });

const errors = (issues: ContentMetadataIssue[]): string[] =>
  issues.filter((issue) => issue.level === "ERROR").map((issue) => issue.message);

test("accepts content the site can publish", () => {
  assert.deepEqual(validatePostFile("reliable-agents.ko.mdx", post()), []);
  assert.deepEqual(validatePostFile("reliable-agents.ko.mdx", post({ keywords: "undefined", hidden: "true", updatedAt: '"2026-08-10"' })), []);
  assert.deepEqual(validateProjectFile("example.ko.mdx", project()), []);
});

test("rejects file names the runtime loader would silently skip", () => {
  for (const fileName of ["My_Post.ko.mdx", "reliable.agents.ko.mdx", "reliable-agents.fr.mdx", "reliable-agents.mdx"]) {
    assert.match(errors(validatePostFile(fileName, post())).join("\n"), /파일명/, fileName);
    assert.match(errors(validateProjectFile(fileName, project())).join("\n"), /파일명/, fileName);
  }
});

test("rejects .md entries, which the site never loads, and leaves other entries alone", () => {
  for (const fileName of ["reliable-agents.ko.md", "README.md"]) {
    assert.match(errors(validateContentEntryName(fileName)).join("\n"), /\.md 파일/, fileName);
  }
  for (const fileName of ["reliable-agents.ko.mdx", ".DS_Store", ".gitkeep"]) {
    assert.deepEqual(validateContentEntryName(fileName), [], fileName);
  }
});

test("fails a file the runtime parser rejects even when every field check passes", () => {
  const accepted = validateContentFile("reliable-agents.ko.mdx", post(), ["title"], () => ({}), () => {});
  const rejected = validateContentFile("reliable-agents.ko.mdx", post(), ["title"], () => null, () => {});
  assert.deepEqual(accepted, []);
  assert.deepEqual(rejected.map((issue) => issue.level), ["ERROR"]);
  assert.match(rejected[0].message, /런타임 파서/);
});

test("never passes a post that the runtime parser rejects", () => {
  const candidates = [
    "# metadata export is missing",
    post({ title: '""' }),
    post({ readTime: "7" }),
    post({ category: '"Opinion"' }),
    post({ date: '"2026-02-30"' }),
    post({ lang: '"en"' }),
    post({ lang: '"fr"' }),
  ];
  for (const candidate of candidates) {
    assert.equal(parsePost(candidate, { slug: "reliable-agents", lang: "ko" }), null, candidate);
    assert.ok(errors(validatePostFile("reliable-agents.ko.mdx", candidate)).length > 0, candidate);
  }
});

test("rejects keywords the runtime would drop: strings and empty entries", () => {
  for (const keywords of ['"ai agents, reliability"', "[]", '["AI agents", ""]', '["AI agents", "  "]', "[1, 2]"]) {
    assert.match(errors(validatePostFile("reliable-agents.ko.mdx", post({ keywords }))).join("\n"), /keywords/, keywords);
  }
});

test("rejects invalid optional post fields", () => {
  assert.match(errors(validatePostFile("reliable-agents.ko.mdx", post({ updatedAt: '"2026-08-01"' }))).join("\n"), /updatedAt/);
  assert.match(errors(validatePostFile("reliable-agents.ko.mdx", post({ hidden: '"true"' }))).join("\n"), /hidden/);
});

test("project ids outside the p+number format warn; missing tags and metrics fail", () => {
  assert.deepEqual(validateProjectFile("example.ko.mdx", project({ id: '"example"' })).map((issue) => issue.level), ["WARN"]);
  assert.match(errors(validateProjectFile("example.ko.mdx", project({ tags: '[" "]' }))).join("\n"), /tags/);
  assert.match(errors(validateProjectFile("example.ko.mdx", project({ metrics: "undefined" }))).join("\n"), /metrics는 객체 배열/);
  assert.match(errors(validateProjectFile("example.ko.mdx", project({ metrics: '[{ label: "Users" }]' }))).join("\n"), /label\/value/);
  assert.match(errors(validateProjectFile("example.ko.mdx", project({ updatedAt: '"2026-02-30"' }))).join("\n"), /updatedAt/);
  assert.deepEqual(errors(validateProjectFile("example.ko.mdx", project({ lang: '"en"' }))), ["metadata.lang(en)과 파일명 lang(ko)이 다릅니다."]);
});
