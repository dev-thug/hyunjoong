import Image from "next/image";
import type { Locale } from "@/i18n-config";
import type { Project } from "@/types";

/** Aspect ratio of the frame a project cover fills. */
export const getProjectCoverAspectRatio = (slug: string): string =>
  slug === "genomic-prediction-app" ? "1440 / 804" : "16 / 10";

interface ProjectCoverProps {
  readonly project: Pick<Project, "title" | "image">;
  readonly lang: Locale;
  readonly sizes: string;
  readonly className?: string;
  /** Eager, high-priority fetch for a cover that is the page's LCP image. */
  readonly priority?: boolean;
  readonly englishAltLabel?: "Showcase image" | "Cover illustration";
}

/** Cover image filling a positioned frame sized by `getProjectCoverAspectRatio`. */
const ProjectCover = ({
  project,
  lang,
  sizes,
  className,
  priority = false,
  englishAltLabel = "Showcase image",
}: ProjectCoverProps) => (
  <Image
    src={project.image}
    alt={
      lang === "ko"
        ? `${project.title} 프로젝트 대표 이미지`
        : `${englishAltLabel} for ${project.title}`
    }
    fill
    sizes={sizes}
    loading={priority ? "eager" : "lazy"}
    fetchPriority={priority ? "high" : undefined}
    className={className ? `object-cover ${className}` : "object-cover"}
  />
);

export default ProjectCover;
