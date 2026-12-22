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

type DetailSection = "blog" | "projects";

interface BuildContentDetailMetadataOptions {
  lang: Locale;
  slug: string;
  section: DetailSection;
  title: string;
  description: string;
  availableLocales: LocaleAvailability;
  image?: string;
  publishedTime?: string;
  modifiedTime?: string;
  /** `article:section`, emitted only for blog posts. */
  articleSection?: string;
  /** `article:tag`, emitted only for blog posts. */
  articleTags?: readonly string[];
  noIndex?: boolean;
}

export const buildContentDetailMetadata = ({
  lang,
  slug,
  section,
  title,
  description,
  availableLocales,
  image,
  publishedTime,
  modifiedTime,
  articleSection,
  articleTags,
  noIndex = false,
}: BuildContentDetailMetadataOptions): Metadata => {
  const baseUrl = getSiteBaseUrl();
  const path = `/${section}/${slug}`;
  const canonical = `${baseUrl}/${lang}${path}`;
  const isArticle = section === "blog";

  return {
    title,
    description,
    robots: noIndex ? ({ index: false, follow: false } as const) : getIndexableRobots(),
    alternates: {
      canonical,
      languages: buildHreflangLanguages(baseUrl, path, availableLocales),
      ...(isArticle ? { types: buildBlogFeedTypes(baseUrl, lang) } : {}),
    },
    ...buildSocialMetadata({
      lang,
      title,
      description,
      url: canonical,
      type: isArticle ? "article" : "website",
      image,
      article: {
        ...(publishedTime ? { publishedTime } : {}),
        ...(modifiedTime ? { modifiedTime } : {}),
        ...(isArticle
          ? {
              authors: [`${baseUrl}/${lang}/profile`],
              ...(articleSection ? { section: articleSection } : {}),
              ...(articleTags?.length ? { tags: [...articleTags] } : {}),
            }
          : {}),
      },
    }),
  };
};
