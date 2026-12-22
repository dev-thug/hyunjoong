import assert from "node:assert/strict";
import test from "node:test";
import {
  getAllProjects,
  getAvailableProjectLocales,
  getProjectBySlug,
  getProjectSourceBySlug,
  parseProject,
  parseProjectMetrics,
} from "./projects";
import { extractTocItems } from "./toc";

test("project reading navigation uses the document's actual section headings", async () => {
  const source = await getProjectSourceBySlug("mamma", "ko");
  assert.ok(source);
  const sections = extractTocItems(source).filter((item) => item.level === 2);
  assert.ok(sections.length >= 3);
  assert.equal(new Set(sections.map((item) => item.id)).size, sections.length);
});

test("project source lookup rejects path traversal and unsupported locales", async () => {
  for (const [slug, lang] of [["../public-profile", "ko"], ["mamma", "../../en"], ["mamma", "fr"], ["missing-project", "ko"]]) {
    assert.equal(await getProjectSourceBySlug(slug, lang), null);
  }
});

test("published project metadata exposes its explicitly reviewed update date", async () => {
  for (const lang of ["ko", "en"]) {
    const projects = await getAllProjects(lang);
    assert.ok(projects.length > 0);
    for (const project of projects) assert.equal(project.updatedAt, "2026-10-09");
  }
});

const projectSource = (overrides: Record<string, string> = {}): string => {
  const fields: Record<string, string> = {
    id: '"p7"',
    title: '"Example"',
    adCopy: '"Ad copy"',
    description: '"Description"',
    highlight: '"Highlight"',
    image: '"/images/projects/example.webp"',
    lang: '"ko"',
    tags: '["Next.js", " AI "]',
    metrics: '[{ label: "Users", value: "1k" }, { label: "Latency", value: "50ms" }]',
    ...overrides,
  };
  const lines = Object.entries(fields).map(([key, value]) => `  ${key}: ${value},`);
  return `export const metadata = {\n${lines.join("\n")}\n};\n`;
};

test("parses project metadata and defaults optional collections", () => {
  assert.deepEqual(
    parseProject(projectSource({ serviceUrl: '"https://example.com"', updatedAt: '"2026-10-09"' }), { slug: "example", lang: "ko" }),
    {
      id: "p7",
      title: "Example",
      adCopy: "Ad copy",
      description: "Description",
      highlight: "Highlight",
      serviceUrl: "https://example.com",
      image: "/images/projects/example.webp",
      updatedAt: "2026-10-09",
      lang: "ko",
      tags: ["Next.js", "AI"],
      metrics: [{ label: "Users", value: "1k" }, { label: "Latency", value: "50ms" }],
      slug: "example",
    }
  );

  const minimal = parseProject(projectSource({ tags: "undefined", metrics: "undefined", updatedAt: '"2026-02-30"' }), { slug: "example", lang: "ko" });
  assert.ok(minimal);
  assert.deepEqual([minimal.tags, minimal.metrics, minimal.serviceUrl, minimal.updatedAt], [[], [], undefined, undefined]);
});

test("rejects projects with missing fields or a locale that contradicts the file name", () => {
  for (const candidate of ["no metadata", projectSource({ highlight: '""' }), projectSource({ lang: '"en"' })]) {
    assert.equal(parseProject(candidate, { slug: "example", lang: "ko" }), null);
  }
});

test("distinguishes a missing metrics array from one without parseable entries", () => {
  assert.equal(parseProjectMetrics('title: "No metrics",'), undefined);
  assert.deepEqual(parseProjectMetrics('metrics: [{ label: "Users" }],'), []);
});

test("project listings are split by locale and name the locales a project exists in", async () => {
  const everything = await getAllProjects();
  const ko = await getAllProjects("ko");
  const en = await getAllProjects("en");

  assert.ok(ko.length > 0 && en.length > 0);
  assert.ok(ko.every((project) => project.lang === "ko"));
  assert.ok(en.every((project) => project.lang === "en"));
  assert.equal(everything.length, ko.length + en.length);
  assert.deepEqual(await getAllProjects("fr"), []);

  assert.deepEqual(await getProjectBySlug(ko[0].slug, "ko"), ko[0]);
  assert.equal(await getProjectBySlug(ko[0].slug, "fr"), null);
  assert.deepEqual((await getAvailableProjectLocales(ko[0].slug)).sort(), ["en", "ko"]);
  assert.deepEqual(await getAvailableProjectLocales("missing-project"), []);
});
