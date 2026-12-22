import { promises as fs } from "fs";
import { cache } from "react";
import { isSupportedLocale, type Locale } from "@/i18n-config";

/**
 * 컨텐츠 식별자 (슬러그 + 언어)
 */
export interface ContentIdentifier {
  slug: string;
  lang: Locale;
}

/**
 * 검증된 식별자의 `{slug}.{lang}.mdx` 원문을 읽는 함수.
 */
type ContentSourceReader = (slug: string, lang: Locale) => Promise<string>;

/**
 * 컨텐츠 슬러그 검증용 정규식. 소문자/숫자/하이픈만 허용.
 */
const CONTENT_SLUG_REGEX = /^[a-z0-9-]+$/;

/**
 * 경로에 써도 안전한 슬러그 + 지원 언어 조합인지 검사하는 런타임 가드.
 */
const isContentIdentifier = (slug: string, lang: string): lang is Locale =>
  CONTENT_SLUG_REGEX.test(slug) && isSupportedLocale(lang);

/**
 * MDX 소스에서 `export const metadata = { ... };` 블록의 내부 문자열을 추출.
 * 매칭에 실패하면 `null`을 반환.
 */
export function extractMetadataBlock(source: string): string | null {
  const match = source.match(
    /export\s+const\s+metadata\s*=\s*\{([\s\S]*?)\};/
  );
  return match ? match[1] : null;
}

/**
 * 메타데이터 블록에서 큰따옴표("...")로 둘러싸인 문자열 필드를 파싱.
 * 이스케이프된 따옴표(\")와 백슬래시(\\)를 복원해서 반환.
 * 키가 없으면 `undefined`.
 */
export function parseQuotedString(
  block: string,
  key: string
): string | undefined {
  const match = block.match(
    new RegExp(`${key}:\\s*"((?:[^"\\\\]|\\\\.)*)"`)
  );
  if (!match) {
    return undefined;
  }
  return match[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\");
}

/**
 * 필수 문자열 필드를 한 번에 파싱.
 * 하나라도 없거나 공백뿐이면 `null`.
 */
export function parseRequiredStrings<Key extends string>(
  block: string,
  keys: readonly Key[]
): Record<Key, string> | null {
  const fields = {} as Record<Key, string>;
  for (const key of keys) {
    const value = parseQuotedString(block, key);
    if (!value?.trim()) {
      return null;
    }
    fields[key] = value;
  }
  return fields;
}

/**
 * 메타데이터 블록에서 boolean 리터럴 필드를 파싱.
 * 키가 없거나 true/false 가 아니면 `undefined`.
 */
export function parseBoolean(
  block: string,
  key: string
): boolean | undefined {
  const match = block.match(new RegExp(`${key}:\\s*(true|false)`));
  if (!match) {
    return undefined;
  }
  return match[1] === "true";
}

/**
 * 메타데이터 블록에서 문자열 배열 필드의 항목을 작성된 그대로 추출.
 * 이스케이프만 복원하고 빈 항목도 남긴다. 키가 없으면 `undefined`.
 */
export function parseRawStringArray(
  block: string,
  key: string
): string[] | undefined {
  const match = block.match(new RegExp(`${key}:\\s*\\[([^\\]]*)\\]`));
  if (!match) {
    return undefined;
  }
  return [...match[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((entry) =>
    entry[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\")
  );
}

/**
 * 메타데이터 블록에서 문자열 배열 필드를 파싱.
 * 대괄호 안의 큰따옴표 문자열들을 모아 trim 후 빈 항목 제거.
 * 키가 없으면 `undefined`.
 */
export function parseStringArray(
  block: string,
  key: string
): string[] | undefined {
  return parseRawStringArray(block, key)
    ?.map((entry) => entry.trim())
    .filter(Boolean);
}

/**
 * "{slug}.{lang}.mdx" 형식의 파일명에서 슬러그와 언어를 추출.
 * 슬러그 형식이 맞지 않거나 지원하지 않는 언어면 null 반환.
 *
 * @example
 * parseContentFileName("nextjs-architecture.ko.mdx")
 * // -> { slug: "nextjs-architecture", lang: "ko" }
 *
 * parseContentFileName("foo.fr.mdx")     // -> null (지원하지 않는 언어)
 * parseContentFileName("My_Post.ko.mdx") // -> null (슬러그 형식 위반)
 * parseContentFileName("README.md")      // -> null (lang 세그먼트 없음)
 */
export function parseContentFileName(
  filename: string
): ContentIdentifier | null {
  const [slug, lang, extension, ...rest] = filename.split(".");

  if (extension !== "mdx" || rest.length > 0 || !isContentIdentifier(slug, lang)) {
    return null;
  }

  return { slug, lang };
}

/**
 * 요청으로 들어온 슬러그/언어를 검증한 뒤 원문 한 편만 읽는다.
 * 식별자가 유효하지 않거나 파일을 읽을 수 없으면 `null`.
 */
export async function readContentSource(
  read: ContentSourceReader,
  slug: string,
  lang: string
): Promise<string | null> {
  return isContentIdentifier(slug, lang)
    ? read(slug, lang).catch(() => null)
    : null;
}

/**
 * 컬렉션 로더 생성. 디렉토리를 한 번 읽어 모든 `{slug}.{lang}.mdx` 파일을
 * 파싱하고 정렬한다. 파싱에 실패한 파일만 제외하며, 디렉토리/파일 읽기 실패는
 * 빈 목록으로 숨기지 않고 그대로 던진다.
 *
 * 프로덕션에서는 프로세스당 한 번만 로드하고, 실패하면 다음 호출에서 다시 시도한다.
 * 그 외 환경에서는 React `cache()`로 한 번의 렌더 안에서만 중복을 제거해
 * `next dev`가 수정된 파일을 바로 반영한다.
 */
export function createContentLoader<Entry>(
  directory: string,
  read: ContentSourceReader,
  parse: (source: string, identifier: ContentIdentifier) => Entry | null,
  compare: (a: Entry, b: Entry) => number
): () => Promise<readonly Entry[]> {
  const load = async (): Promise<readonly Entry[]> => {
    const identifiers = (await fs.readdir(directory))
      .map(parseContentFileName)
      .filter((item): item is ContentIdentifier => item !== null);
    const sources = await Promise.all(
      identifiers.map(({ slug, lang }) =>
        read(slug, lang).catch((cause: unknown) => {
          throw new Error(
            `Cannot read content file ${slug}.${lang}.mdx in ${directory}`,
            { cause }
          );
        })
      )
    );

    return identifiers
      .map((identifier, index) => parse(sources[index], identifier))
      .filter((entry): entry is Entry => entry !== null)
      .sort(compare);
  };

  if (process.env.NODE_ENV !== "production") {
    return cache(load);
  }

  let loaded: Promise<readonly Entry[]> | undefined;
  return () =>
    (loaded ??= load().catch((error: unknown) => {
      loaded = undefined;
      throw error;
    }));
}
