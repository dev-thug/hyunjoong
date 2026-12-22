import type { Metadata } from "next";
import { SOCIAL_LINK_MAP } from "@/constants";
import type { Locale } from "@/i18n-config";
import { shouldNoIndexDeployment } from "@/lib/indexing-policy";
import { DEFAULT_OG_IMAGE, SITE_NAME } from "@/lib/site-config";

export type LocaleAvailability = Partial<Record<Locale, boolean>>;

export const OPEN_GRAPH_LOCALE: Record<Locale, string> = {
  ko: "ko_KR",
  en: "en_US",
};

export const INDEXABLE_ROBOTS = {
  index: true,
  follow: true,
  "max-image-preview": "large",
  "max-snippet": -1,
  "max-video-preview": -1,
} as const;

/**
 * Robots directives for an indexable page. Preview and development
 * deployments answer `X-Robots-Tag: noindex, nofollow` (next.config.ts), so
 * the meta tag says the same there instead of contradicting the header.
 */
export const getIndexableRobots = () =>
  shouldNoIndexDeployment()
    ? ({ index: false, follow: false } as const)
    : INDEXABLE_ROBOTS;

export const RSS_MIME_TYPE = "application/rss+xml";

export const getBlogFeedUrl = (baseUrl: string, lang: Locale): string =>
  `${baseUrl}/${lang}/feed.xml`;

/** `alternates.types` value that advertises the locale's blog RSS feed. */
export const buildBlogFeedTypes = (baseUrl: string, lang: Locale) => ({
  [RSS_MIME_TYPE]: getBlogFeedUrl(baseUrl, lang),
});

/**
 * hreflang map for one path under the locale segment. Only available locales
 * are listed; x-default points to Korean when present, otherwise English.
 */
export const buildHreflangLanguages = (
  baseUrl: string,
  path: string,
  available: LocaleAvailability = { ko: true, en: true }
): Record<string, string> => {
  const languages: Record<string, string> = {};
  if (available.ko) {
    languages.ko = `${baseUrl}/ko${path}`;
  }
  if (available.en) {
    languages.en = `${baseUrl}/en${path}`;
  }
  const fallback = languages.ko ?? languages.en;
  if (fallback) {
    languages["x-default"] = fallback;
  }
  return languages;
};

interface SocialMetadataOptions {
  lang: Locale;
  title: string;
  description: string;
  url: string;
  type: "website" | "profile" | "article";
  image?: string;
  imageAlt?: string;
  article?: {
    publishedTime?: string;
    modifiedTime?: string;
    authors?: string[];
    section?: string;
    tags?: string[];
  };
}

export const buildSocialMetadata = ({
  lang,
  title,
  description,
  url,
  type,
  image = DEFAULT_OG_IMAGE,
  imageAlt = `${title} — ${SITE_NAME}`,
  article,
}: SocialMetadataOptions): Pick<Metadata, "openGraph" | "twitter"> => ({
  openGraph: {
    title,
    description,
    url,
    siteName: SITE_NAME,
    type,
    ...article,
    locale: OPEN_GRAPH_LOCALE[lang],
    images: [
      {
        url: image,
        alt: imageAlt,
        ...(image === DEFAULT_OG_IMAGE ? { width: 1200, height: 630 } : {}),
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    creator: SOCIAL_LINK_MAP.x.handle,
    title,
    description,
    images: [image],
  },
});
