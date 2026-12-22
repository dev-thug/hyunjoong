import BlogListing from "@/components/blog/BlogListing";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { getDictionary } from "@/get-dictionary";
import {
  getBlogPaginationSearchMetadata,
  getDeveloperSearchMetadata,
} from "@/lib/metadata/developer-search";
import { buildLocalizedPageMetadata } from "@/lib/metadata/localized-page";
import { buildNotFoundMetadata } from "@/lib/metadata/not-found";
import {
  BLOG_POSTS_PAGE_SIZE,
  getAllPosts,
  getBlogPageCount,
  getPostsPage,
} from "@/lib/posts";
import { getRouteLocale } from "@/lib/route-locale";

interface BlogArchivePageProps {
  params: Promise<{ lang: string; page: string }>;
}

// Canonical page numbers only: "2", never "02", "2.0" or "abc".
const parsePageParam = (pageParam: string): number | null =>
  /^[1-9]\d*$/.test(pageParam) ? Number(pageParam) : null;

export async function generateMetadata({
  params,
}: BlogArchivePageProps): Promise<Metadata> {
  const lang = await getRouteLocale(params);
  const parsedPage = parsePageParam((await params).page);
  const [koPosts, enPosts] = await Promise.all([
    getAllPosts("ko"),
    getAllPosts("en"),
  ]);
  // Page 1 is served at /blog, so numbered archives start at 2.
  const pageExists = (postCount: number): boolean =>
    parsedPage !== null &&
    parsedPage >= 2 &&
    parsedPage <= getBlogPageCount(postCount);
  const availableLocales = {
    ko: pageExists(koPosts.length),
    en: pageExists(enPosts.length),
  };

  if (parsedPage === null || !availableLocales[lang]) {
    return buildNotFoundMetadata();
  }

  const searchMetadata = {
    ...getDeveloperSearchMetadata(lang, "blog"),
    ...getBlogPaginationSearchMetadata(lang, parsedPage),
  };

  return buildLocalizedPageMetadata({
    lang,
    title: searchMetadata.title,
    description: searchMetadata.description,
    keywords: searchMetadata.keywords,
    absoluteTitle: true,
    path: `/blog/page/${parsedPage}`,
    availableLocales,
    blogFeed: true,
  });
}

export const generateStaticParams = async ({
  params: { lang },
}: {
  params: { lang: string };
}): Promise<{ page: string }[]> => {
  const totalPages = getBlogPageCount((await getAllPosts(lang)).length);

  return Array.from({ length: totalPages - 1 }, (_, index) => ({
    page: String(index + 2),
  }));
};

export default async function BlogPageByPage({ params }: BlogArchivePageProps) {
  const lang = await getRouteLocale(params);
  const parsedPage = parsePageParam((await params).page);
  if (parsedPage === null) {
    notFound();
  }
  // /blog/page/1 duplicates /blog; send it to the single canonical URL for good.
  if (parsedPage === 1) {
    permanentRedirect(`/${lang}/blog`);
  }

  const [dict, paginatedPosts] = await Promise.all([
    getDictionary(lang),
    getPostsPage(lang, parsedPage, BLOG_POSTS_PAGE_SIZE),
  ]);
  if (parsedPage > paginatedPosts.totalPages) {
    notFound();
  }

  return (
    <BlogListing lang={lang} blog={dict.blog} paginatedPosts={paginatedPosts} />
  );
}
