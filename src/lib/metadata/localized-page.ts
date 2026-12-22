import type { Metadata } from "next";
import type { Locale } from "@/i18n-config";
import { getSiteBaseUrl } from "@/lib/site-config";
import {
  getIndexableRobots,
  buildBlogFeedTypes,
  buildHreflangLanguages,
  buildSocialMetadata,
  type LocaleAvailability,
} from "./shared";

type OpenGraphType = "website" | "profile" | "article";

interface BuildLocalizedPageMetadataOptions {
  lang: Locale;
  title: string;
  description: string;
  /** Path under the locale segment (e.g. `/blog`, `/projects`). */
  path: string;
  openGraphType?: OpenGraphType;
  /**
   * `noindex, follow` without a canonical or hreflang, so a filtered view is
   * never declared an alternate of the indexable page it derives from.
   */
  noIndex?: boolean;
  keywords?: readonly string[];
  availableLocales?: LocaleAvailability;
  /** Advertise the locale's blog RSS feed (blog listing pages). */
  blogFeed?: boolean;
}

export const buildLocalizedPageMetadata = ({
  lang,
  title,
  description,
  path,
  openGraphType = "website",
  noIndex = false,
  keywords,
  availableLocales,
  blogFeed = false,
}: BuildLocalizedPageMetadataOptions): Metadata => {
  const baseUrl = getSiteBaseUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const canonical = `${baseUrl}/${lang}${normalizedPath}`;

  return {
    // These titles already name the site, so the layout template must not.
    title: { absolute: title },
    description,
    ...(keywords?.length ? { keywords: [...keywords] } : {}),
    robots: noIndex ? ({ index: false, follow: true } as const) : getIndexableRobots(),
    alternates: noIndex
      ? { canonical: null, languages: {} }
      : {
          canonical,
          languages: buildHreflangLanguages(baseUrl, normalizedPath, availableLocales),
          ...(blogFeed ? { types: buildBlogFeedTypes(baseUrl, lang) } : {}),
        },
    ...buildSocialMetadata({
      lang,
      title,
      description,
      url: canonical,
      type: openGraphType,
    }),
  };
};
