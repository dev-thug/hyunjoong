import assert from "node:assert/strict";
import test from "node:test";
import { buildContentDetailMetadata } from "./content-detail";
import { INDEXABLE_ROBOTS } from "./shared";
import { DEFAULT_OG_IMAGE, SITE_NAME, getSiteBaseUrl } from "@/lib/site-config";

// The builders follow the deployment's noindex policy, so pin production:
// Vercel also runs this suite while building preview deployments.
process.env.VERCEL_ENV = "production";

const baseUrl = getSiteBaseUrl();

const article = {
  lang: "ko",
  slug: "reliable-ai-agents",
  section: "blog",
  title: "신뢰할 수 있는 AI 에이전트",
  description: "운영 가능한 에이전트 설계",
  availableLocales: { ko: true, en: true },
  openGraphType: "article",
  publishedTime: "2026-08-09",
} as const;

test("builds the complete indexable metadata for a blog article", () => {
  const metadata = buildContentDetailMetadata({
    ...article,
    image: "/images/blog/cover.png",
    modifiedTime: "2026-09-01",
    articleSection: "Engineering",
    articleTags: ["AI agents", "reliability"],
  });
  const url = `${baseUrl}/ko/blog/reliable-ai-agents`;

  assert.deepEqual(metadata, {
    title: article.title,
    description: article.description,
    robots: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
    alternates: {
      canonical: url,
      languages: {
        ko: url,
        en: `${baseUrl}/en/blog/reliable-ai-agents`,
        "x-default": url,
      },
      types: { "application/rss+xml": `${baseUrl}/ko/feed.xml` },
    },
    openGraph: {
      title: article.title,
      description: article.description,
      url,
      siteName: SITE_NAME,
      type: "article",
      publishedTime: "2026-08-09",
      modifiedTime: "2026-09-01",
      authors: [`${baseUrl}/ko/profile`],
      section: "Engineering",
      tags: ["AI agents", "reliability"],
      locale: "ko_KR",
      images: [
        { url: "/images/blog/cover.png", alt: `${article.title} — ${SITE_NAME}` },
      ],
    },
    twitter: {
      card: "summary_large_image",
      creator: "@de0978",
      title: article.title,
      description: article.description,
      images: ["/images/blog/cover.png"],
    },
  });
  assert.deepEqual(metadata.robots, INDEXABLE_ROBOTS);
});

test("declares the dimensions of the default social image", () => {
  for (const image of [undefined, DEFAULT_OG_IMAGE]) {
    const metadata = buildContentDetailMetadata({ ...article, image });

    assert.deepEqual(metadata.openGraph?.images, [
      {
        url: DEFAULT_OG_IMAGE,
        alt: `${article.title} — ${SITE_NAME}`,
        width: 1200,
        height: 630,
      },
    ]);
    assert.deepEqual(metadata.twitter?.images, [DEFAULT_OG_IMAGE]);
  }
});

test("keeps article-only Open Graph fields off project pages", () => {
  const metadata = buildContentDetailMetadata({
    lang: "en",
    slug: "mamma",
    section: "projects",
    title: "Mamma",
    description: "A baby-care app",
    availableLocales: { ko: true, en: true },
    image: "/images/projects/mamma.webp",
    articleSection: "Engineering",
    articleTags: ["ignored"],
  });

  assert.deepEqual(metadata.openGraph, {
    title: "Mamma",
    description: "A baby-care app",
    url: `${baseUrl}/en/projects/mamma`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
    images: [{ url: "/images/projects/mamma.webp", alt: `Mamma — ${SITE_NAME}` }],
  });
  assert.equal("types" in (metadata.alternates ?? {}), false);
});

test("lists only the locales a slug is published in", () => {
  const enOnly = buildContentDetailMetadata({
    ...article,
    lang: "en",
    availableLocales: { ko: false, en: true },
  });

  assert.deepEqual(enOnly.alternates?.languages, {
    en: `${baseUrl}/en/blog/reliable-ai-agents`,
    "x-default": `${baseUrl}/en/blog/reliable-ai-agents`,
  });
  assert.deepEqual(enOnly.alternates?.types, {
    "application/rss+xml": `${baseUrl}/en/feed.xml`,
  });
});

test("keeps hidden content out of the index without changing its canonical", () => {
  const metadata = buildContentDetailMetadata({ ...article, noIndex: true });

  assert.deepEqual(metadata.robots, { index: false, follow: false });
  assert.equal(
    metadata.alternates?.canonical,
    `${baseUrl}/ko/blog/reliable-ai-agents`
  );
});
