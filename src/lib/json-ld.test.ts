import assert from "node:assert/strict";
import test from "node:test";
import { SOCIAL_LINK_MAP } from "@/constants";
import { PUBLIC_PROFILE_REVIEWED_AT } from "@/data/public-profile";
import type { Post } from "@/types/blog";
import type { Project } from "@/types/project";
import {
  buildBlogPostingSchema,
  buildBlogSchema,
  buildBreadcrumbSchema,
  buildPersonReference,
  buildProfilePageSchema,
  buildProjectSchema,
  buildSitePerson,
  buildWebsiteSchema,
  safeJsonLdStringify,
} from "./json-ld";

const baseUrl = "https://hyunjoong.kim";

test("builds one canonical Korean public Person identity", () => {
  const person = buildSitePerson(baseUrl, "ko");

  assert.equal(person["@id"], `${baseUrl}/#person`);
  assert.equal(person.name, "김현중");
  assert.equal(person.alternateName, "Hyunjoong Kim");
  assert.equal(person.jobTitle, "소프트웨어 엔지니어");
  assert.doesNotMatch(person.description, /Specify\.app|제품 빌더/i);
  assert.deepEqual(person.sameAs, [
    SOCIAL_LINK_MAP.github.href,
    SOCIAL_LINK_MAP.linkedin.href,
    SOCIAL_LINK_MAP.x.href,
  ]);
  assert.equal(person.image, `${baseUrl}/images/profile-portrait.webp`);
  assert.deepEqual(person.hasOccupation, {
    "@type": "Occupation",
    name: "소프트웨어 엔지니어",
    description: "고객과 팀을 위한 제품과 시스템을 만드는 소프트웨어 엔지니어.",
    skills: [
      "AI Agents",
      "RAG / GraphRAG",
      "System Design",
      "Software Architecture",
      "React",
      "Next.js",
      "TypeScript",
      "Tailwind CSS",
      "Node.js",
      "Python",
      "AWS",
      "Serverless",
      "Test Automation",
      "GitHub Actions",
      "Docker",
      "Evidence-led Validation",
    ],
  });
});

test("builds one domain-level WebSite identity linked to the canonical Person", () => {
  const website = buildWebsiteSchema({ baseUrl });

  assert.equal(website["@id"], `${baseUrl}/#website`);
  assert.equal(website.name, "김현중");
  assert.equal(website.alternateName, "Hyunjoong Kim");
  assert.equal(website.url, baseUrl);
  assert.deepEqual(website.inLanguage, ["ko", "en"]);
  assert.deepEqual(website.author, { "@id": `${baseUrl}/#person` });
  assert.deepEqual(website.publisher, { "@id": `${baseUrl}/#person` });
});

test("builds an indexable Blog collection with post entities", () => {
  const schema = buildBlogSchema({
    baseUrl,
    lang: "ko",
    name: "김현중의 기술 블로그",
    description: "AI 에이전트와 제품 개발에 대한 글",
    posts: [
      {
        slug: "reliable-ai-agents",
        title: "신뢰할 수 있는 AI 에이전트",
        excerpt: "운영 가능한 에이전트 설계",
        date: "2026-08-09",
      },
    ],
  });

  assert.equal(schema["@type"], "Blog");
  assert.equal(schema["@id"], `${baseUrl}/ko/blog#blog`);
  assert.equal(schema.blogPost.length, 1);
  assert.deepEqual(schema.blogPost[0], {
    "@type": "BlogPosting",
    "@id": `${baseUrl}/ko/blog/reliable-ai-agents#article`,
    headline: "신뢰할 수 있는 AI 에이전트",
    description: "운영 가능한 에이전트 설계",
    datePublished: "2026-08-09",
    inLanguage: "ko",
    url: `${baseUrl}/ko/blog/reliable-ai-agents`,
    author: { "@id": `${baseUrl}/#person` },
  });
});

const personReference = (lang: "ko" | "en") => ({
  "@type": "Person",
  "@id": `${baseUrl}/#person`,
  name: lang === "ko" ? "김현중" : "Hyunjoong Kim",
  alternateName: lang === "ko" ? "Hyunjoong Kim" : "김현중",
  url: `${baseUrl}/${lang}/profile`,
  jobTitle: lang === "ko" ? "소프트웨어 엔지니어" : "Software Engineer",
  sameAs: [
    SOCIAL_LINK_MAP.github.href,
    SOCIAL_LINK_MAP.linkedin.href,
    SOCIAL_LINK_MAP.x.href,
  ],
});

test("builds a compact byline Person that points at the canonical identity", () => {
  for (const lang of ["ko", "en"] as const) {
    assert.deepEqual(buildPersonReference(`${baseUrl}/`, lang), personReference(lang));
    assert.equal(
      buildPersonReference(baseUrl, lang)["@id"],
      buildSitePerson(baseUrl, lang)["@id"]
    );
  }
});

const post: Post = {
  slug: "reliable-ai-agents",
  lang: "ko",
  title: "신뢰할 수 있는 AI 에이전트",
  excerpt: "운영 가능한 에이전트 설계",
  category: "Engineering",
  date: "2026-08-09",
  readTime: "8 min",
};

test("builds a BlogPosting that references the Person instead of repeating it", () => {
  const articleUrl = `${baseUrl}/ko/blog/reliable-ai-agents`;

  assert.deepEqual(buildBlogPostingSchema({ baseUrl, post }), {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${articleUrl}#article`,
    headline: "신뢰할 수 있는 AI 에이전트",
    description: "운영 가능한 에이전트 설계",
    datePublished: "2026-08-09",
    url: articleUrl,
    inLanguage: "ko",
    mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
    isPartOf: { "@id": `${baseUrl}/ko/blog#blog` },
    author: personReference("ko"),
    publisher: { "@id": `${baseUrl}/#person` },
    articleSection: "Engineering",
    timeRequired: "PT8M",
  });
});

test("adds optional BlogPosting fields only when the post declares them", () => {
  const schema = buildBlogPostingSchema({
    baseUrl,
    post: {
      ...post,
      updatedAt: "2026-09-01",
      image: "/images/blog/cover.png",
      keywords: ["AI agents", "reliability"],
    },
  });

  assert.equal(schema.dateModified, "2026-09-01");
  assert.equal(schema.image, `${baseUrl}/images/blog/cover.png`);
  assert.deepEqual(schema.keywords, ["AI agents", "reliability"]);

  const plain = buildBlogPostingSchema({ baseUrl, post });
  for (const key of ["dateModified", "image", "keywords"]) {
    assert.equal(key in plain, false, `${key} must not be invented`);
  }
});

test("emits timeRequired only for a clean minute count", () => {
  const timeRequired = (readTime: string) =>
    buildBlogPostingSchema({ baseUrl, post: { ...post, readTime } }).timeRequired;

  assert.equal(timeRequired("12 min"), "PT12M");
  for (const readTime of ["8분", "8 min read", "about 8 min", "0 min", "8.5 min", "8min", ""]) {
    assert.equal(timeRequired(readTime), undefined, `unexpected duration for "${readTime}"`);
  }
});

const project: Project = {
  id: "p1",
  slug: "mamma",
  title: "맘마",
  adCopy: "육아 기록 앱",
  description: "수유와 수면을 기록하는 앱",
  highlight: "Product",
  image: "/images/projects/mamma.webp",
  lang: "ko",
  tags: ["React Native", "AWS"],
  metrics: [],
};

test("builds an identifiable project CreativeWork with a referenced creator", () => {
  const projectUrl = `${baseUrl}/ko/projects/mamma`;

  assert.deepEqual(buildProjectSchema({ baseUrl, project }), {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "@id": `${projectUrl}#project`,
    name: "맘마",
    description: "수유와 수면을 기록하는 앱",
    url: projectUrl,
    image: `${baseUrl}/images/projects/mamma.webp`,
    inLanguage: "ko",
    mainEntityOfPage: projectUrl,
    creator: personReference("ko"),
    isPartOf: { "@id": `${baseUrl}/#website` },
    keywords: "React Native, AWS",
  });
});

test("adds optional project fields and falls back to the ad copy", () => {
  const schema = buildProjectSchema({
    baseUrl,
    project: {
      ...project,
      description: "",
      tags: [],
      updatedAt: "2026-10-01",
      serviceUrl: "https://mamma.im",
    },
  });

  assert.equal(schema.description, "육아 기록 앱");
  assert.equal(schema.dateModified, "2026-10-01");
  assert.deepEqual(schema.sameAs, ["https://mamma.im"]);
  assert.equal("keywords" in schema, false);
});

test("builds one ProfilePage whose main entity is the full Person", () => {
  const schema = buildProfilePageSchema({
    baseUrl,
    lang: "en",
    name: "Hyunjoong Kim | Software Engineer Profile",
    description: "Experience and skills.",
  });

  assert.deepEqual(schema, {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${baseUrl}/en/profile#profile-page`,
    url: `${baseUrl}/en/profile`,
    name: "Hyunjoong Kim | Software Engineer Profile",
    description: "Experience and skills.",
    inLanguage: "en",
    dateModified: PUBLIC_PROFILE_REVIEWED_AT,
    isPartOf: { "@id": `${baseUrl}/#website` },
    mainEntity: buildSitePerson(baseUrl, "en"),
  });
  assert.equal(schema.mainEntity["@id"], `${baseUrl}/#person`);
});

test("escapes closing-script vectors in JSON-LD", () => {
  assert.equal(
    safeJsonLdStringify({ value: "</script>" }),
    '{"value":"\\u003c/script>"}'
  );
});

test("rejects non-serializable JSON-LD root values", () => {
  assert.throws(
    () => safeJsonLdStringify(undefined),
    (error: unknown) =>
      error instanceof TypeError &&
      error.message === "JSON-LD payload must be serializable."
  );
});


test("breadcrumb schema describes the same canonical path users navigate", () => {
  const schema = buildBreadcrumbSchema(baseUrl, [
    { name: "홈", path: "/ko" },
    { name: "프로젝트", path: "/ko/projects" },
    { name: "맘마", path: "/ko/projects/mamma" },
  ]);
  assert.equal(schema["@type"], "BreadcrumbList");
  assert.deepEqual(schema.itemListElement.map(item => item.position), [1, 2, 3]);
  assert.equal(schema.itemListElement[2].item, baseUrl + "/ko/projects/mamma");
  assert.throws(() => buildBreadcrumbSchema(baseUrl, [{ name: "External", path: "//example.com" }]), /relative/);
});
