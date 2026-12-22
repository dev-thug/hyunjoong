import { isSupportedLocale } from "../src/i18n-config";
import { parseContentDate } from "../src/lib/content-date";
import {
  extractMetadataBlock,
  parseBoolean,
  parseContentFileName,
  parseQuotedString,
  parseRawStringArray,
  parseStringArray,
  type ContentIdentifier,
} from "../src/lib/content-utils";
import {
  REQUIRED_POST_METADATA_FIELDS,
  isPostCategory,
  parsePost,
} from "../src/lib/posts";
import {
  PROJECT_ID_REGEX,
  REQUIRED_PROJECT_FIELDS,
  parseProject,
  parseProjectMetrics,
} from "../src/lib/projects";

export interface ContentMetadataIssue {
  readonly level: "ERROR" | "WARN";
  readonly message: string;
}

type Report = (level: ContentMetadataIssue["level"], message: string) => void;

/**
 * 사이트는 `.mdx`만 로드한다. `.md`로 저장된 글은 조용히 발행되지 않으므로
 * 본문을 읽기 전에 이름만으로 막는다.
 */
export const validateContentEntryName = (
  fileName: string
): ContentMetadataIssue[] =>
  fileName.endsWith(".md")
    ? [
        {
          level: "ERROR",
          message:
            ".md 파일은 사이트에 로드되지 않습니다. {slug}.{lang}.mdx 로 저장하세요.",
        },
      ]
    : [];

export const validateContentFile = (
  fileName: string,
  source: string,
  requiredFields: readonly string[],
  /** 사이트가 이 컬렉션을 로드할 때 쓰는 런타임 파서. */
  parse: (source: string, identifier: ContentIdentifier) => unknown,
  validateFields: (block: string, report: Report) => void
): ContentMetadataIssue[] => {
  const issues: ContentMetadataIssue[] = [];
  const report: Report = (level, message) => {
    issues.push({ level, message });
  };

  const block = extractMetadataBlock(source);
  if (!block) {
    report("ERROR", "metadata 블록을 찾을 수 없습니다.");
    return issues;
  }

  for (const field of requiredFields) {
    if (!parseQuotedString(block, field)?.trim()) {
      report("ERROR", `${field} 필드는 비어 있으면 안 됩니다.`);
    }
  }

  const identifier = parseContentFileName(fileName);
  const lang = parseQuotedString(block, "lang");
  if (!identifier) {
    report(
      "ERROR",
      "파일명은 {slug}.{lang}.mdx 형식을 따라야 합니다. (slug: 소문자/숫자/하이픈)"
    );
  } else if (lang && lang !== identifier.lang) {
    report(
      "ERROR",
      `metadata.lang(${lang})과 파일명 lang(${identifier.lang})이 다릅니다.`
    );
  }

  if (lang && !isSupportedLocale(lang)) {
    report("ERROR", `지원하지 않는 lang 값입니다: ${lang}`);
  }

  validateFields(block, report);

  // 위 검사와 런타임 파서가 어긋나더라도, 사이트에서 사라질 파일은 게이트를 통과하지 못한다.
  if (
    identifier &&
    !issues.some((issue) => issue.level === "ERROR") &&
    parse(source, identifier) === null
  ) {
    report("ERROR", "런타임 파서가 이 파일을 거부해 사이트에 노출되지 않습니다.");
  }

  return issues;
};

const validatePostFields = (block: string, report: Report): void => {
  const category = parseQuotedString(block, "category");
  if (category && !isPostCategory(category)) {
    report("ERROR", `category 값이 유효하지 않습니다: ${category}`);
  }

  const date = parseQuotedString(block, "date");
  if (date && !parseContentDate(date)) {
    report("ERROR", `date 값이 유효한 YYYY-MM-DD 형식이 아닙니다: ${date}`);
  }

  // 런타임 파서는 빈 항목을 조용히 버리므로, 작성된 그대로의 항목을 검사한다.
  const keywords = parseRawStringArray(block, "keywords");
  if (keywords === undefined) {
    if (parseQuotedString(block, "keywords") !== undefined) {
      report("ERROR", "keywords는 문자열이 아니라 문자열 배열이어야 합니다.");
    }
  } else if (
    keywords.length === 0 ||
    keywords.some((keyword) => keyword.trim().length === 0)
  ) {
    report(
      "ERROR",
      "keywords 배열은 비어 있을 수 없고, 빈 항목도 허용되지 않습니다."
    );
  }

  const updatedAt = parseQuotedString(block, "updatedAt");
  if (/\bupdatedAt\s*:/.test(block) && (!parseContentDate(updatedAt) || (updatedAt && date && updatedAt < date))) {
    report("ERROR", "updatedAt must be a valid ISO date on or after publication.");
  }

  if (
    /hidden:\s*([^,\n]+)/.test(block) &&
    parseBoolean(block, "hidden") === undefined
  ) {
    report("ERROR", "hidden은 boolean(true/false) 이어야 합니다.");
  }
};

const validateProjectFields = (block: string, report: Report): void => {
  if (/\bupdatedAt\s*:/.test(block) && !parseContentDate(parseQuotedString(block, "updatedAt"))) {
    report("ERROR", "updatedAt must be a valid ISO calendar date (YYYY-MM-DD).");
  }

  const id = parseQuotedString(block, "id");
  if (id && !PROJECT_ID_REGEX.test(id)) {
    report("WARN", `id는 p+숫자 포맷을 권장합니다. 현재 값: ${id}`);
  }

  if (!parseStringArray(block, "tags")?.length) {
    report("ERROR", "tags는 비어 있지 않은 문자열 배열이어야 합니다.");
  }

  const metrics = parseProjectMetrics(block);
  if (!metrics) {
    report("ERROR", "metrics는 객체 배열로 정의되어야 합니다.");
  } else if (metrics.length === 0) {
    report("ERROR", "metrics 항목의 label/value를 파싱할 수 없습니다.");
  }
};

export const validatePostFile = (
  fileName: string,
  source: string
): ContentMetadataIssue[] =>
  validateContentFile(
    fileName,
    source,
    REQUIRED_POST_METADATA_FIELDS,
    parsePost,
    validatePostFields
  );

export const validateProjectFile = (
  fileName: string,
  source: string
): ContentMetadataIssue[] =>
  validateContentFile(
    fileName,
    source,
    REQUIRED_PROJECT_FIELDS,
    parseProject,
    validateProjectFields
  );
