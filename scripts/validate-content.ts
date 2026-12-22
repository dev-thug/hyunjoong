import { promises as fs } from "fs";
import path from "path";
import {
  validateContentEntryName,
  validatePostFile,
  validateProjectFile,
  type ContentMetadataIssue,
} from "./content-metadata-policy";

interface ValidationIssue extends ContentMetadataIssue {
  readonly filePath: string;
}

const ROOT_DIR = process.cwd();
const IS_STRICT = process.argv.includes("--strict");

const logIssue = (issue: ValidationIssue): void => {
  console.error(`[${issue.level}] ${issue.filePath}: ${issue.message}`);
};

const validateDirectory = async (
  relativeDirectory: string,
  validator: (fileName: string, source: string) => ContentMetadataIssue[]
): Promise<ValidationIssue[]> => {
  const directoryPath = path.join(ROOT_DIR, relativeDirectory);
  const files = await fs.readdir(directoryPath);
  const issueGroups = await Promise.all(
    files.map(async (fileName) => {
      const issues = fileName.endsWith(".mdx")
        ? validator(
            fileName,
            await fs.readFile(path.join(directoryPath, fileName), "utf8")
          )
        : validateContentEntryName(fileName);
      const filePath = path.join(relativeDirectory, fileName);
      return issues.map((issue) => ({ ...issue, filePath }));
    })
  );
  return issueGroups.flat();
};

const main = async (): Promise<void> => {
  const issues = [
    ...(await validateDirectory("src/content/posts", validatePostFile)),
    ...(await validateDirectory("src/content/projects", validateProjectFile)),
  ];

  const errorCount = issues.filter((issue) => issue.level === "ERROR").length;
  const warningCount = issues.filter((issue) => issue.level === "WARN").length;

  if (issues.length > 0) {
    issues.forEach(logIssue);
  }

  if (errorCount > 0) {
    console.error(`\n콘텐츠 검증 실패: 오류 ${errorCount}건, 경고 ${warningCount}건`);
    process.exit(1);
  }

  if (IS_STRICT && warningCount > 0) {
    console.error(
      `\n콘텐츠 검증 실패(strict): 경고 ${warningCount}건이 오류로 처리되었습니다.`
    );
    process.exit(1);
  }

  console.log(`콘텐츠 검증 통과: 오류 ${errorCount}건, 경고 ${warningCount}건`);
};

main().catch((error: unknown) => {
  console.error("콘텐츠 검증 실행 실패:", error);
  process.exit(2);
});
