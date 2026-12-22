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
type OpenGraphType = "article" | "website";

interface BuildContentDetailMetadataOptions {
  lang: Locale;
  slug: string;
  section: DetailSection;
  title: string;
  description: string;
  availableLocales: LocaleAvailability;
  image?: string;
  openGraphType?: OpenGraphType;
  publishedTime?: string;
  modifiedTime?: string;
  /** `article:section`, emitted only for `openGraphType: "article"`. */
  articleSection?: string;
  /** `article:tag`, emitted only for `openGraphType: "article"`. */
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
  openGraphType = "website",
  publishedTime,
  modifiedTime,
  articleSection,
  articleTags,
  noIndex = false,
}: BuildContentDetailMetadataOptions): Metadata => {
  const baseUrl = getSiteBaseUrl();
  const path = `/${section}/${slug}`;
  const canonical = `${baseUrl}/${lang}${path}`;

  return {
    title,
    description,
    robots: noIndex ? ({ index: false, follow: false } as const) : getIndexableRobots(),
    alternates: {
      canonical,
      languages: buildHreflangLanguages(baseUrl, path, availableLocales),
      ...(section === "blog" ? { types: buildBlogFeedTypes(baseUrl, lang) } : {}),
    },
    ...buildSocialMetadata({
      lang,
      title,
      description,
      url: canonical,
      type: openGraphType,
      image,
      article: {
        ...(publishedTime ? { publishedTime } : {}),
        ...(modifiedTime ? { modifiedTime } : {}),
        ...(openGraphType === "article"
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
