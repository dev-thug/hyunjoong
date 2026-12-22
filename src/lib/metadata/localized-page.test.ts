import assert from "node:assert/strict";
import test from "node:test";
import { buildLocalizedPageMetadata } from "./localized-page";
import { INDEXABLE_ROBOTS } from "./shared";
import { DEFAULT_OG_IMAGE, SITE_NAME, getSiteBaseUrl } from "@/lib/site-config";

// The builders follow the deployment's noindex policy, so pin production:
// Vercel also runs this suite while building preview deployments.
process.env.VERCEL_ENV = "production";

const baseUrl = getSiteBaseUrl();

test("emits hreflang only for locales where a paginated route exists", () => {
  const metadata = buildLocalizedPageMetadata({
    lang: "ko",
    title: "Blog",
    description: "Latest posts",
    path: "/blog/page/6",
    availableLocales: { ko: true, en: false },
  });

  assert.deepEqual(metadata.alternates?.languages, {
    ko: `${baseUrl}/ko/blog/page/6`,
    "x-default": `${baseUrl}/ko/blog/page/6`,
  });
  assert.equal(metadata.twitter?.creator, "@de0978");
});

test("keeps both locale alternates by default", () => {
  const metadata = buildLocalizedPageMetadata({
    lang: "en",
    title: "Profile",
    description: "Profile page",
    path: "/profile",
  });

  assert.deepEqual(metadata.alternates?.languages, {
    ko: `${baseUrl}/ko/profile`,
    en: `${baseUrl}/en/profile`,
    "x-default": `${baseUrl}/ko/profile`,
  });
});

test("forwards page-specific keywords without changing visible content", () => {
  const keywords = ["백엔드 개발자", "AWS 개발자"] as const;
  const metadata = buildLocalizedPageMetadata({
    lang: "ko",
    title: "김현중 개발자 프로필",
    description: "개발 경력과 기술 스택",
    path: "/profile",
    keywords,
    absoluteTitle: true,
  });

  assert.deepEqual(metadata.keywords, keywords);
  assert.deepEqual(metadata.title, { absolute: "김현중 개발자 프로필" });
});

test("builds the complete indexable metadata for a localized page", () => {
  const metadata = buildLocalizedPageMetadata({
    lang: "en",
    title: "Profile",
    description: "Profile page",
    path: "/profile",
    openGraphType: "profile",
  });

  assert.deepEqual(metadata, {
    title: "Profile",
    description: "Profile page",
    robots: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
    alternates: {
      canonical: `${baseUrl}/en/profile`,
      languages: {
        ko: `${baseUrl}/ko/profile`,
        en: `${baseUrl}/en/profile`,
        "x-default": `${baseUrl}/ko/profile`,
      },
    },
    openGraph: {
      title: "Profile",
      description: "Profile page",
      url: `${baseUrl}/en/profile`,
      siteName: SITE_NAME,
      type: "profile",
      locale: "en_US",
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          alt: `Profile — ${SITE_NAME}`,
          width: 1200,
          height: 630,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      creator: "@de0978",
      title: "Profile",
      description: "Profile page",
      images: [DEFAULT_OG_IMAGE],
    },
  });
  assert.deepEqual(metadata.robots, INDEXABLE_ROBOTS);
});

test("never canonicalizes a noindex view to the indexable page it filters", () => {
  const metadata = buildLocalizedPageMetadata({
    lang: "ko",
    title: "Blog",
    description: "Search results",
    path: "/blog",
    noIndex: true,
    blogFeed: true,
  });

  assert.deepEqual(metadata.robots, { index: false, follow: true });
  assert.deepEqual(metadata.alternates, { canonical: null, languages: {} });
  assert.equal(metadata.openGraph?.url, `${baseUrl}/ko/blog`);
});

test("advertises the locale feed only when the blog listing asks for it", () => {
  const listing = { title: "Blog", description: "Latest posts", path: "/blog" };

  assert.deepEqual(
    buildLocalizedPageMetadata({ ...listing, lang: "ko", blogFeed: true })
      .alternates?.types,
    { "application/rss+xml": `${baseUrl}/ko/feed.xml` }
  );
  assert.deepEqual(
    buildLocalizedPageMetadata({ ...listing, lang: "en", blogFeed: true })
      .alternates?.types,
    { "application/rss+xml": `${baseUrl}/en/feed.xml` }
  );
  assert.equal(
    "types" in (buildLocalizedPageMetadata({ ...listing, lang: "ko" }).alternates ?? {}),
    false
  );
});
