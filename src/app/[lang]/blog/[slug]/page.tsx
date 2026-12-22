import { rankRelatedPosts } from "@/lib/post-discovery";
import RelatedContent from "@/components/layout/RelatedContent";
import { getRelatedProjectsForPost } from "@/lib/related-content";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import PrevNextNav from "@/components/layout/PrevNextNav";
import JsonLd from "@/components/JsonLd";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  getPostBySlug,
  getAllPosts,
  getAvailablePostLocales,
  getPostSourceBySlug,
} from "@/lib/posts";
import type { Metadata } from "next";
import { getDictionary } from "@/get-dictionary";
import Giscus from "@/components/mdx/Giscus";
import BlogToc from "@/components/blog/BlogToc";
import { POST_CATEGORY_CLASSES } from "@/components/blog/post-category-classes";
import { buildContentDetailMetadata } from "@/lib/metadata/content-detail";
import { buildNotFoundMetadata } from "@/lib/metadata/not-found";
import { loadRequiredContent } from "@/lib/required-content";
import { getRouteLocale } from "@/lib/route-locale";
import { DEFAULT_OG_IMAGE, getSiteBaseUrl } from "@/lib/site-config";
import { buildBlogPostingSchema } from "@/lib/json-ld";
import { extractTocItems } from "@/lib/toc";

interface BlogPostPageProps {
  params: Promise<{ lang: string; slug: string }>;
}

/**
 * 정적 페이지 생성을 위한 슬러그 목록 (부모 [lang] 세그먼트가 넘겨준 언어의 공개 글만)
 */
export async function generateStaticParams({
  params: { lang },
}: {
  params: { lang: string };
}) {
  return (await getAllPosts(lang)).map(({ slug }) => ({ slug }));
}

/**
 * 동적 메타데이터 생성
 */
export async function generateMetadata({
  params,
}: BlogPostPageProps): Promise<Metadata> {
  const { lang, slug } = await params;

  const [post, availableLocales] = await Promise.all([
    getPostBySlug(slug, lang),
    getAvailablePostLocales(slug),
  ]);

  if (!post) {
    return buildNotFoundMetadata();
  }

  return buildContentDetailMetadata({
    lang: post.lang,
    slug,
    section: "blog",
    title: post.title,
    description: post.excerpt,
    availableLocales: {
      ko: availableLocales.includes("ko"),
      en: availableLocales.includes("en"),
    },
    image: post.image ?? DEFAULT_OG_IMAGE,
    openGraphType: "article",
    publishedTime: post.date,
    modifiedTime: post.updatedAt,
    articleSection: post.category,
    articleTags: post.keywords,
    noIndex: Boolean(post.hidden),
  });
}

/**
 * 블로그 포스트 상세 페이지
 */
export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const lang = await getRouteLocale(params);
  const { slug } = await params;

  const [dict, post] = await Promise.all([
    getDictionary(lang),
    getPostBySlug(slug, lang),
  ]);

  if (!post) {
    // The post may exist only in the other language. This route is prerendered,
    // so the redirect cannot depend on the request: reading the query string
    // here turns the response into a 500. It stays temporary because the
    // missing translation can still be published later.
    const [availableLang] = await getAvailablePostLocales(slug);
    if (!availableLang) {
      notFound();
    }
    redirect(`/${availableLang}/blog/${slug}`);
  }

  const [allPosts, relatedProjects] = await Promise.all([getAllPosts(lang), getRelatedProjectsForPost(slug, lang)]);
  const postSource = await getPostSourceBySlug(slug, lang);
  const tocItems = postSource ? extractTocItems(postSource) : [];

  const relatedPosts = rankRelatedPosts(post, allPosts);
  const currentIndex = allPosts.findIndex((p) => p.slug === slug);
  const prevPost =
    currentIndex < allPosts.length - 1 ? allPosts[currentIndex + 1] : null;
  const nextPost = currentIndex > 0 ? allPosts[currentIndex - 1] : null;

  // MDX 콘텐츠는 필수입니다. 컬렉션에 있는 글의 import/compile 실패를 404로 숨기지 않고 fail-closed 처리합니다.
  const { default: PostContent } = await loadRequiredContent(
    `${slug}.${lang}.mdx`,
    () => import(`@/content/posts/${slug}.${lang}.mdx`)
  );

  const jsonLd = buildBlogPostingSchema({ baseUrl: getSiteBaseUrl(), post });
  const categoryClasses = POST_CATEGORY_CLASSES[post.category];
  const tocLabels = {
    tocTitle: dict.blog.toc_title,
    tocToggle: dict.blog.toc_toggle,
    tocClose: dict.blog.toc_close,
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <div className="blog-detail-grid">
      <article id="blog-post-content" className="blog-article">
        {/* 헤더 */}
        <header className="mb-12">
          <Breadcrumbs lang={lang} items={[{ name: lang === "ko" ? "기술 블로그" : "Blog", path: "/" + lang + "/blog" }, { name: post.title, path: "/" + lang + "/blog/" + slug }]} />

          <div className="flex flex-wrap items-center gap-4 mb-4">
            <span
              className={`text-xs font-mono uppercase tracking-wider px-3 py-1 rounded-full ${categoryClasses.background} ${categoryClasses.text} border ${categoryClasses.border}`}
            >
              {post.category}
            </span>
            <span className="text-sm text-gray-400 font-mono">
              <time dateTime={post.date}>{post.date}</time> · {post.readTime} {dict.blog.read_time}
            </span>
            {post.updatedAt && <span className="text-sm text-zinc-400">{lang === "ko" ? "수정 " : "Updated "}<time dateTime={post.updatedAt}>{post.updatedAt}</time></span>}
          </div>

          <h1 className="text-4xl md:text-5xl font-bold font-montserrat text-white leading-tight">
            {post.title}
          </h1>

          <p className="text-xl text-gray-400 mt-4 leading-relaxed">
            {post.excerpt}
          </p>

          <p className="mt-5 text-sm text-zinc-400">
            {lang === "ko" ? "작성자 " : "By "}
            <Link href={"/" + lang + "/profile"} className="rounded text-zinc-200 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40">{jsonLd.author.name}</Link>
          </p>
          <hr className="border-gray-800 mt-8" />
        </header>

        <BlogToc mode="mobile" items={tocItems} labels={tocLabels} />

        {/* 본문 */}
        <div className="prose-custom">
          <PostContent />
        </div>

        {/* 댓글 */}
        <Giscus lang={lang} />

        <RelatedContent headingId="related-articles-heading" title={lang === "ko" ? "함께 읽을 글" : "Related articles"}
          items={relatedPosts.map(related => ({ href: `/${related.lang}/blog/${related.slug}`, title: related.title, description: related.excerpt }))} />

        <RelatedContent title={lang === "ko" ? "관련 프로젝트" : "Related projects"}
          items={relatedProjects.map(project => ({ href: "/" + project.lang + "/projects/" + project.slug, title: project.title, description: project.adCopy }))} />

        {/* 네비게이션 */}
        <PrevNextNav
          ariaLabel={lang === "ko" ? "블로그 글 탐색" : "Blog post navigation"}
          previousLabel={dict.blog.previous}
          nextLabel={dict.blog.next}
          previous={prevPost && { href: `/${lang}/blog/${prevPost.slug}`, title: prevPost.title }}
          next={nextPost && { href: `/${lang}/blog/${nextPost.slug}`, title: nextPost.title }}
        />
      </article>
      <div className="hidden lg:block">
        <BlogToc mode="desktop" items={tocItems} labels={tocLabels} />
      </div>
      </div>
    </>
  );
}
