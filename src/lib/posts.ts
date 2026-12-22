import { promises as fs } from "fs";
import path from "path";
import { isSupportedLocale } from "@/i18n-config";
import { parseContentDate } from "@/lib/content-date";
import { resolvePostImage } from "@/lib/post-discovery";
import type { Post, PostCategory } from "@/types/blog";
import {
  createContentLoader,
  extractMetadataBlock,
  parseBoolean,
  parseQuotedString,
  parseRequiredStrings,
  parseStringArray,
  readContentSource,
  type ContentIdentifier,
} from "@/lib/content-utils";

/**
 * 블로그 포스트 디렉토리 경로
 */
const POSTS_DIRECTORY = path.join(process.cwd(), "src/content/posts");
export const BLOG_POSTS_PAGE_SIZE = 6;

export interface PaginatedPostsResult {
  items: Post[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
}

export const REQUIRED_POST_METADATA_FIELDS = [
  "title",
  "excerpt",
  "category",
  "date",
  "readTime",
  "lang",
] as const;

const POST_CATEGORIES: readonly PostCategory[] = [
  "Engineering",
  "Business",
  "Insight",
];

export const isPostCategory = (value: string): value is PostCategory => {
  return POST_CATEGORIES.includes(value as PostCategory);
};

/**
 * MDX 원문에서 포스트 메타데이터를 파싱.
 * 필수 필드/날짜/카테고리가 유효하지 않거나 lang이 파일명과 다르면 `null`.
 */
export const parsePost = (
  source: string,
  { slug, lang }: ContentIdentifier
): Post | null => {
  const block = extractMetadataBlock(source);
  if (block === null) {
    return null;
  }

  const fields = parseRequiredStrings(block, REQUIRED_POST_METADATA_FIELDS);
  if (
    fields === null ||
    fields.lang !== lang ||
    !isPostCategory(fields.category) ||
    parseContentDate(fields.date) === undefined
  ) {
    return null;
  }

  const updatedAt = parseContentDate(parseQuotedString(block, "updatedAt"));
  const keywords = parseStringArray(block, "keywords");

  return {
    slug,
    lang,
    title: fields.title,
    excerpt: fields.excerpt,
    category: fields.category,
    date: fields.date,
    ...(updatedAt && updatedAt >= fields.date ? { updatedAt } : {}),
    image: resolvePostImage(source, parseQuotedString(block, "image")),
    readTime: fields.readTime,
    ...(keywords?.length ? { keywords } : {}),
    ...(parseBoolean(block, "hidden") === true ? { hidden: true } : {}),
  };
};

// Next's output file tracing ships the MDX sources because this module reads
// them from the literal directory above, so the read has to stay in this file.
const readPostFile = (slug: string, lang: string): Promise<string> =>
  fs.readFile(path.join(POSTS_DIRECTORY, `${slug}.${lang}.mdx`), "utf8");

/**
 * 모든 포스트 (날짜 내림차순, 같은 날짜는 슬러그 알파벳 순)
 */
const loadPosts = createContentLoader(
  POSTS_DIRECTORY,
  readPostFile,
  parsePost,
  (a, b) =>
    a.date === b.date ? a.slug.localeCompare(b.slug) : a.date < b.date ? 1 : -1
);

/**
 * 모든 포스트 메타데이터 가져오기 (날짜 내림차순 정렬)
 * @param lang 필터링할 언어 (선택 사항)
 * @param options.includeHidden true면 히든 포스트 포함, 기본값 false(공개만)
 */
export const getAllPosts = async (
  lang?: string,
  { includeHidden = false }: { includeHidden?: boolean } = {}
): Promise<Post[]> => {
  if (lang !== undefined && !isSupportedLocale(lang)) {
    return [];
  }

  return (await loadPosts()).filter(
    (post) =>
      (lang === undefined || post.lang === lang) &&
      (includeHidden || !post.hidden)
  );
};

/**
 * 슬러그와 언어로 특정 포스트 메타데이터 가져오기
 */
export const getPostBySlug = async (
  slug: string,
  lang: string
): Promise<Post | null> =>
  (await loadPosts()).find(
    (post) => post.slug === slug && post.lang === lang
  ) ?? null;

export const getPostSourceBySlug = (
  slug: string,
  lang: string
): Promise<string | null> => readContentSource(readPostFile, slug, lang);

export const getBlogPageCount = (
  postCount: number,
  pageSize: number = BLOG_POSTS_PAGE_SIZE
): number => Math.max(1, Math.ceil(postCount / pageSize));

export const getPostsPage = async (
  lang: string,
  page: number,
  pageSize: number = BLOG_POSTS_PAGE_SIZE,
  searchQuery?: string
): Promise<PaginatedPostsResult> => {
  const query = (searchQuery ?? "").trim().toLowerCase();
  const posts = await getAllPosts(lang);
  const matches = query
    ? posts.filter((post) =>
        [post.title, post.excerpt, post.category, ...(post.keywords ?? [])]
          .join(" ")
          .toLowerCase()
          .includes(query)
      )
    : posts;
  const size = Number.isFinite(pageSize)
    ? Math.max(1, Math.trunc(pageSize))
    : BLOG_POSTS_PAGE_SIZE;
  const totalPages = getBlogPageCount(matches.length, size);
  const currentPage = Math.min(
    Number.isFinite(page) ? Math.max(1, Math.trunc(page)) : 1,
    totalPages
  );

  return {
    items: matches.slice((currentPage - 1) * size, currentPage * size),
    currentPage,
    totalPages,
    totalItems: matches.length,
  };
};

/**
 * generateStaticParams용 슬러그 파라미터 목록.
 *
 * `hidden: true`로 표시된 포스트는 정적 경로에서 제외하여
 * 검색 엔진/사이트맵 노출과 일관성을 유지한다.
 */
export const generatePostParams = async (): Promise<
  { slug: string; lang: string }[]
> => (await getAllPosts()).map(({ slug, lang }) => ({ slug, lang }));

/** Hidden means unlisted/noindex; it must not be advertised as an indexable alternate. */
export const getIndexablePostLocales = (posts: readonly ({ lang: string; hidden?: boolean } | null)[]): string[] =>
  [...new Set(posts.filter((post): post is { lang: string; hidden?: boolean } => post !== null && !post.hidden && isSupportedLocale(post.lang)).map(post => post.lang))];

export const getAvailablePostLocales = async (
  slug: string
): Promise<string[]> =>
  getIndexablePostLocales(
    (await loadPosts()).filter((post) => post.slug === slug)
  );
