import Link from "next/link";
import { X } from "lucide-react";

import Breadcrumbs from "@/components/layout/Breadcrumbs";
import BlogPostCardList from "@/components/BlogPostCardList";
import Pagination from "@/components/Pagination";
import type { Dictionary } from "@/get-dictionary";
import type { Locale } from "@/i18n-config";
import { BLOG_POSTS_PAGE_SIZE, type PaginatedPostsResult } from "@/lib/posts";

interface BlogListingProps {
  readonly lang: Locale;
  readonly blog: Dictionary["blog"];
  readonly paginatedPosts: PaginatedPostsResult;
  /** Active search query; omitted on the unfiltered archive. */
  readonly query?: string;
}

export default function BlogListing({
  lang,
  blog,
  paginatedPosts: { items: posts, currentPage, totalPages, totalItems },
  query = "",
}: BlogListingProps) {
  const blogRootPath = `/${lang}/blog`;
  const breadcrumbItems = [
    {
      name: lang === "ko" ? "기술 블로그" : "Blog",
      path: blogRootPath,
    },
    ...(currentPage > 1
      ? [
          {
            name: `${lang === "ko" ? "페이지 " : "Page "}${currentPage}`,
            path: `${blogRootPath}/page/${currentPage}`,
          },
        ]
      : []),
  ];

  return (
    <div>
      <Breadcrumbs lang={lang} items={breadcrumbItems} />
      <h1 className="sr-only">{blog.page_heading}</h1>
      <div className="mb-12 md:mb-16 pt-6 md:pt-8">
        <div
          aria-hidden="true"
          className="text-5xl md:text-7xl lg:text-8xl font-light font-montserrat heading-decorative select-none"
        >
          {blog.page_title.toUpperCase()}
        </div>
        <p className="text-gray-400 mt-4 text-lg">{blog.page_description}</p>
      </div>

      <div>
        <section
          aria-label={blog.search_aria}
          className="mb-8 rounded-xl border border-white/10 bg-white/5 p-4 md:p-5"
        >
          <form
            role="search"
            className="flex flex-col gap-3 md:flex-row md:items-center"
            method="get"
            action={blogRootPath}
          >
            <label htmlFor="blog-search" className="sr-only">
              {blog.search_aria}
            </label>
            <input
              id="blog-search"
              name="q"
              type="search"
              defaultValue={query}
              placeholder={blog.search_placeholder}
              className="w-full rounded-lg border border-gray-700/80 bg-black/20 px-3 py-2.5 text-sm text-gray-100 placeholder:text-gray-400 outline-none transition-colors focus-visible:border-white/30 focus-visible:ring-2 focus-visible:ring-white/20"
            />

            {query ? (
              <Link
                href={blogRootPath}
                aria-label={blog.clear_search}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-gray-700/90 px-4 text-xs font-mono uppercase tracking-wider text-gray-300 transition-colors hover:border-white/30 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 md:flex-shrink-0"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {blog.clear_search}
              </Link>
            ) : null}
          </form>

          <p className="mt-3 text-xs font-mono uppercase tracking-wider text-gray-400" aria-live="polite">
            {blog.results_count.replace(
              "{count}",
              totalItems.toLocaleString(lang === "ko" ? "ko-KR" : "en-US")
            )}
          </p>
        </section>

        {posts.length > 0 ? (
          <BlogPostCardList
            posts={posts}
            lang={lang}
            labels={blog}
            startIndex={(currentPage - 1) * BLOG_POSTS_PAGE_SIZE}
          />
        ) : (
          <div className="rounded-xl border border-white/10 bg-white/[0.02] px-6 py-10 text-center text-gray-400">
            {blog.no_search_results}
          </div>
        )}

        <Pagination
          basePath={blogRootPath}
          currentPage={currentPage}
          totalPages={totalPages}
          labels={blog}
        />
      </div>
    </div>
  );
}
