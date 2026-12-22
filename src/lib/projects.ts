import { parseContentDate } from "@/lib/content-date";
import { promises as fs } from "fs";
import path from "path";
import { isSupportedLocale } from "@/i18n-config";
import type { Project, ProjectMetric } from "@/types";
import {
  createContentLoader,
  extractMetadataBlock,
  parseQuotedString,
  parseRequiredStrings,
  parseStringArray,
  readContentSource,
  type ContentIdentifier,
} from "@/lib/content-utils";

/**
 * 프로젝트 디렉토리 경로
 */
const PROJECTS_DIRECTORY = path.join(process.cwd(), "src/content/projects");

export const REQUIRED_PROJECT_FIELDS = [
  "id",
  "title",
  "adCopy",
  "description",
  "highlight",
  "image",
  "lang",
] as const;

/**
 * metrics 배열 파싱.
 * `[{ label: "...", value: "..." }, ...]` 형식의 객체 배열을 추출한다.
 * CLAUDE.md 규약상 모든 값은 큰따옴표로 작성된다.
 * `metrics: [...]` 자체가 없으면 `undefined`.
 */
export const parseProjectMetrics = (
  block: string
): ProjectMetric[] | undefined => {
  const match = block.match(/metrics:\s*\[([\s\S]*?)\]/);
  if (!match) return undefined;

  return [
    ...match[1].matchAll(
      /\{\s*label:\s*"([^"]+)"\s*,\s*value:\s*"([^"]+)"\s*\}/g
    ),
  ].map(([, label, value]) => ({ label, value }));
};

/**
 * MDX 원문에서 프로젝트 메타데이터를 파싱.
 * 필수 필드가 없거나 lang이 파일명과 다르면 `null`.
 */
export const parseProject = (
  source: string,
  { slug, lang }: ContentIdentifier
): Project | null => {
  const block = extractMetadataBlock(source);
  if (block === null) {
    return null;
  }

  const fields = parseRequiredStrings(block, REQUIRED_PROJECT_FIELDS);
  if (fields === null || fields.lang !== lang) {
    return null;
  }

  return {
    id: fields.id,
    title: fields.title,
    adCopy: fields.adCopy,
    description: fields.description,
    highlight: fields.highlight,
    serviceUrl: parseQuotedString(block, "serviceUrl"),
    image: fields.image,
    updatedAt: parseContentDate(parseQuotedString(block, "updatedAt")),
    lang,
    tags: parseStringArray(block, "tags") ?? [],
    metrics: parseProjectMetrics(block) ?? [],
    slug,
  };
};

/**
 * 프로젝트 ID 형식 ("p" + 숫자). 숫자가 목록 정렬 순서다.
 */
export const PROJECT_ID_REGEX = /^p(\d+)$/;

/**
 * ID 문자열에서 숫자 부분을 추출 (예: "p1" -> 1)
 * 형식이 맞지 않는 경우 Infinity를 반환하여 리스트의 끝으로 보냄
 */
const getNumericId = (id: string): number => {
  const match = id.match(PROJECT_ID_REGEX);
  return match ? parseInt(match[1], 10) : Infinity;
};

// Next's output file tracing ships the MDX sources because this module reads
// them from the literal directory above, so the read has to stay in this file.
const readProjectFile = (slug: string, lang: string): Promise<string> =>
  fs.readFile(path.join(PROJECTS_DIRECTORY, `${slug}.${lang}.mdx`), "utf8");

/**
 * 모든 프로젝트 (id 숫자 오름차순, id가 동률이면 슬러그 알파벳 순)
 */
const loadProjects = createContentLoader(
  PROJECTS_DIRECTORY,
  readProjectFile,
  parseProject,
  (a, b) =>
    getNumericId(a.id) - getNumericId(b.id) || a.slug.localeCompare(b.slug)
);

/** Read a validated project source for metadata and section navigation. */
export const getProjectSourceBySlug = (
  slug: string,
  lang: string
): Promise<string | null> => readContentSource(readProjectFile, slug, lang);

/**
 * 슬러그와 언어로 특정 프로젝트 가져오기
 */
export const getProjectBySlug = async (
  slug: string,
  lang: string
): Promise<Project | null> =>
  (await loadProjects()).find(
    (project) => project.slug === slug && project.lang === lang
  ) ?? null;

/**
 * 모든 프로젝트 가져오기
 */
export const getAllProjects = async (lang?: string): Promise<Project[]> => {
  if (lang !== undefined && !isSupportedLocale(lang)) {
    return [];
  }

  return (await loadProjects()).filter(
    (project) => lang === undefined || project.lang === lang
  );
};

/**
 * generateStaticParams용 파라미터 목록
 */
export const generateProjectParams = async (): Promise<
  { slug: string; lang: string }[]
> => (await loadProjects()).map(({ slug, lang }) => ({ slug, lang }));

export const getAvailableProjectLocales = async (
  slug: string
): Promise<string[]> =>
  (await loadProjects())
    .filter((project) => project.slug === slug)
    .map((project) => project.lang);
