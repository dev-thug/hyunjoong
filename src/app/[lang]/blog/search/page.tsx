import BlogListing from "@/components/blog/BlogListing";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getDictionary } from "@/get-dictionary";
import { getDeveloperSearchMetadata } from "@/lib/metadata/developer-search";
import { buildLocalizedPageMetadata } from "@/lib/metadata/localized-page";
import { getPostsPage } from "@/lib/posts";
import { getRouteLocale } from "@/lib/route-locale";
import { parseSearchQuery } from "@/lib/search-query";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const lang = await getRouteLocale(params);
  const searchMetadata = getDeveloperSearchMetadata(lang, "blog");

  return buildLocalizedPageMetadata({
    lang,
    path: "/blog",
    title: searchMetadata.title,
    description: searchMetadata.description,
    keywords: searchMetadata.keywords,
    absoluteTitle: true,
    noIndex: true,
  });
}

export default async function BlogSearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const [lang, { q }] = await Promise.all([getRouteLocale(params), searchParams]);
  const query = parseSearchQuery(q);

  if (!query) {
    redirect(`/${lang}/blog`);
  }

  const [dict, paginatedPosts] = await Promise.all([
    getDictionary(lang),
    getPostsPage(lang, 1, Number.MAX_SAFE_INTEGER, query),
  ]);

  return (
    <BlogListing
      lang={lang}
      blog={dict.blog}
      paginatedPosts={paginatedPosts}
      query={query}
    />
  );
}
