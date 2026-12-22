import assert from "node:assert/strict";
import test from "node:test";
import { getAllPosts } from "@/lib/posts";
import { getAllProjects } from "@/lib/projects";
import { getSiteBaseUrl } from "@/lib/site-config";
import {
  buildAiDiscoveryDocuments,
  createAiDiscoveryHandler,
  getAiDiscoveryData,
} from "@/lib/ai-discovery";
import { withVercelEnv } from "@/test-utils/with-vercel-env";
import type { Post } from "@/types/blog";
import type { Project } from "@/types/project";

const post = (overrides: Partial<Post> = {}): Post => ({
  slug: "visible-post",
  lang: "en",
  title: "Visible post",
  excerpt: "A short summary of the visible article.",
  category: "Engineering",
  date: "2026-09-10",
  readTime: "4 min",
  ...overrides,
});

const project: Project = {
  id: "p1",
  slug: "visible-project",
  title: "Visible project",
  adCopy: "A compact project summary.",
  description: "The project description.",
  highlight: "A project highlight.",
  image: "/images/projects/example.webp",
  lang: "en",
  tags: ["engineering"],
  metrics: [],
};

test("builds a short bilingual discovery file with canonical source links", async () => {
  const data = await getAiDiscoveryData();
  const documents = buildAiDiscoveryDocuments(data);

  assert.match(documents.summary, /^# Hyunjoong Kim/m);
  assert.ok(documents.summary.includes(`[한국어 프로필](${data.baseUrl}/ko/profile)`));
  assert.ok(documents.summary.includes(`[English profile](${data.baseUrl}/en/profile)`));
  assert.ok(documents.summary.includes(`[Complete public-page index](${data.baseUrl}/llms-full.txt)`));
  assert.match(documents.summary, /does not guarantee.*index or cite a page/i);
  assert.ok(documents.summary.length < documents.full.length);
  for (const lang of ["ko", "en"]) {
    for (const slug of ["graphrag-ai-agent-specify", "mamma", "petty"]) {
      assert.ok(documents.summary.includes(`/${lang}/projects/${slug}`), `Missing primary product: ${lang}/${slug}`);
    }
  }
});

test("the complete index lists public posts and projects for each locale", async () => {
  const [data, koPosts, enPosts, koProjects, enProjects] = await Promise.all([
    getAiDiscoveryData(),
    getAllPosts("ko"),
    getAllPosts("en"),
    getAllProjects("ko"),
    getAllProjects("en"),
  ]);
  const documents = buildAiDiscoveryDocuments(data);

  for (const content of [
    ...koPosts.map((entry) => ({ ...entry, lang: "ko" as const, section: "blog" })),
    ...enPosts.map((entry) => ({ ...entry, lang: "en" as const, section: "blog" })),
    ...koProjects.map((entry) => ({ ...entry, section: "projects" })),
    ...enProjects.map((entry) => ({ ...entry, section: "projects" })),
  ]) {
    const expectedPath = `/${content.lang}/${content.section}/${content.slug}`;
    assert.ok(documents.full.includes(expectedPath), `missing ${expectedPath}`);
  }

  assert.equal(data.baseUrl, getSiteBaseUrl());
});

test("filters hidden posts from both discovery files and escapes markdown links", () => {
  const documents = buildAiDiscoveryDocuments({
    baseUrl: "https://hyunjoong.kim",
    posts: [
      post({ title: "Visible [draft] post" }),
      post({
        slug: "hidden-post",
        title: "Hidden [draft] post",
        hidden: true,
      }),
    ],
    projects: [project],
  });

  assert.ok(documents.summary.includes("[Visible \\[draft\\] post]"));
  assert.doesNotMatch(documents.summary, /hidden-post|Hidden \[draft\] post/);
  assert.doesNotMatch(documents.full, /hidden-post|Hidden \[draft\] post/);
  assert.ok(documents.full.includes("[Visible \\[draft\\] post]"));
});

test("distinguishes explicit editorial updates from publication dates", () => {
  const documents = buildAiDiscoveryDocuments({
    baseUrl: "https://hyunjoong.kim",
    posts: [post({ updatedAt: "2026-10-12" })],
    projects: [],
  });
  assert.match(documents.full, /2026-09-10 publication date\. Updated 2026-10-12\./);
  const unchanged = buildAiDiscoveryDocuments({ baseUrl: "https://hyunjoong.kim", posts: [post()], projects: [] });
  assert.doesNotMatch(unchanged.full, /Updated \d{4}/);
});

test("identifies the person in both scripts and links the same-person profiles", () => {
  const { summary, full } = buildAiDiscoveryDocuments({
    baseUrl: "https://hyunjoong.kim",
    posts: [],
    projects: [],
  });

  assert.deepEqual(summary.split("\n").slice(0, 3), [
    "# Hyunjoong Kim (김현중)",
    "",
    "> The Korean-English engineering website of Hyunjoong Kim, a software engineer and founder of Specify. He independently operates Specify, Mamma, and Petty, connecting product planning, design, development, marketing, and sales. Project stories and articles document his first-hand engineering work.",
  ]);
  assert.ok(
    summary.includes(
      "\nOfficial profiles: [GitHub](https://github.com/dev-thug), [LinkedIn](https://www.linkedin.com/in/dev-thug/), [X](https://x.com/de0978).\n"
    )
  );
  assert.deepEqual(full.split("\n").slice(0, 3), [
    "# Hyunjoong Kim — Complete Public-Page Index",
    "",
    "> A complete index of the public profile, project, and published article pages of Hyunjoong Kim (김현중), in Korean and English.",
  ]);
});

test("lists posts in the order the content loader provides", () => {
  const { full } = buildAiDiscoveryDocuments({
    baseUrl: "https://hyunjoong.kim",
    posts: [
      post({ slug: "newest", date: "2026-09-12" }),
      post({ slug: "older", date: "2026-09-10" }),
    ],
    projects: [],
  });

  assert.ok(full.indexOf("/en/blog/newest") < full.indexOf("/en/blog/older"));
});

test("serves exactly the requested document as UTF-8 plain text", async () => {
  await withVercelEnv("production", async () => {
    const documents = buildAiDiscoveryDocuments(await getAiDiscoveryData());

    for (const kind of ["summary", "full"] as const) {
      const response = await createAiDiscoveryHandler(kind)();

      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "text/plain; charset=utf-8");
      assert.equal(await response.text(), documents[kind]);
    }
  });
});

test("serves an empty body with the same headers outside production", async () => {
  await withVercelEnv("preview", async () => {
    for (const kind of ["summary", "full"] as const) {
      const response = await createAiDiscoveryHandler(kind)();

      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "text/plain; charset=utf-8");
      assert.equal(await response.text(), "");
    }
  });
});
