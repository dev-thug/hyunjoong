import { isSupportedLocale, type Locale } from "@/i18n-config";
import { parseContentDate } from "@/lib/content-date";
import { shouldNoIndexDeployment } from "@/lib/indexing-policy";
import { getDeveloperSearchMetadata } from "@/lib/metadata/developer-search";
import { RSS_MIME_TYPE, getBlogFeedUrl } from "@/lib/metadata/shared";
import { getAllPosts } from "@/lib/posts";
import { getSiteBaseUrl } from "@/lib/site-config";
import type { Post } from "@/types/blog";

// Characters outside the XML 1.0 `Char` production make the whole document
// unparseable, so they are dropped before escaping.
const INVALID_XML_CHARS = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

const escapeXml = (value: string): string =>
  value
    .replace(INVALID_XML_CHARS, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const element = (name: string, value: string): string =>
  `<${name}>${escapeXml(value)}</${name}>`;

interface BlogFeedOptions {
  readonly baseUrl: string;
  readonly lang: Locale;
  readonly title: string;
  readonly description: string;
  /** Visible posts of `lang`, newest first — the order `getAllPosts(lang)` returns. */
  readonly posts: ReadonlyArray<
    Pick<Post, "slug" | "title" | "excerpt" | "date" | "category">
  >;
}

/** RSS 2.0 document for one locale's blog. */
export const buildBlogFeed = ({
  baseUrl,
  lang,
  title,
  description,
  posts,
}: BlogFeedOptions): string => {
  const blogUrl = `${baseUrl}/${lang}/blog`;
  const items = posts.flatMap((post) => {
    const url = `${blogUrl}/${post.slug}`;
    const date = parseContentDate(post.date);
    return [
      "<item>",
      element("title", post.title),
      element("link", url),
      `<guid isPermaLink="true">${escapeXml(url)}</guid>`,
      ...(date
        ? [element("pubDate", new Date(`${date}T00:00:00.000Z`).toUTCString())]
        : []),
      element("description", post.excerpt),
      element("category", post.category),
      "</item>",
    ];
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "<channel>",
    element("title", title),
    element("link", blogUrl),
    element("description", description),
    element("language", lang),
    `<atom:link href="${escapeXml(getBlogFeedUrl(baseUrl, lang))}" rel="self" type="${RSS_MIME_TYPE}"/>`,
    ...items,
    "</channel>",
    "</rss>",
    "",
  ].join("\n");
};

/**
 * Feed response for `/[lang]/feed.xml`. Like the sitemap, non-production
 * deployments publish no entries; unsupported locales are a 404.
 */
export const getBlogFeedResponse = async (lang: string): Promise<Response> => {
  if (!isSupportedLocale(lang)) {
    return new Response("Not Found", { status: 404 });
  }

  const { title, description } = getDeveloperSearchMetadata(lang, "blog");
  const posts = shouldNoIndexDeployment() ? [] : await getAllPosts(lang);

  return new Response(
    buildBlogFeed({ baseUrl: getSiteBaseUrl(), lang, title, description, posts }),
    { headers: { "Content-Type": `${RSS_MIME_TYPE}; charset=utf-8` } }
  );
};
