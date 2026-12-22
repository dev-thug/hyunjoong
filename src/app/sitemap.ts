import { shouldNoIndexDeployment } from "@/lib/indexing-policy";
import { MetadataRoute } from "next";
import { PUBLIC_PROFILE_REVIEWED_AT } from "@/data/public-profile";
import { i18n, type Locale } from "@/i18n-config";
import { parseContentDate } from "@/lib/content-date";
import { buildHreflangLanguages } from "@/lib/metadata/shared";
import { getAllPosts, getBlogPageCount } from "@/lib/posts";
import { getAllProjects } from "@/lib/projects";
import { getSiteBaseUrl } from "@/lib/site-config";

const toValidDate = (value?: string): Date | undefined => {
  const date = parseContentDate(value);
  return date ? new Date(`${date}T00:00:00.000Z`) : undefined;
};

const getLatestProjectUpdateDate = (
  projects: ReadonlyArray<{ updatedAt?: string }>
): Date | undefined => {
  let latest: Date | undefined;
  for (const project of projects) {
    const parsed = toValidDate(project.updatedAt);
    if (parsed && (!latest || parsed.getTime() > latest.getTime())) {
      latest = parsed;
    }
  }
  return latest;
};

/**
 * Dynamic sitemap generation for all pages, blog posts, and projects
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (shouldNoIndexDeployment()) {
    return [];
  }

  const baseUrl = getSiteBaseUrl();

  // Fetch locale-specific blog posts and projects in parallel
  const [koPosts, enPosts, koProjects, enProjects] = await Promise.all([
    getAllPosts("ko"),
    getAllPosts("en"),
    getAllProjects("ko"),
    getAllProjects("en"),
  ]);
  const allPosts = [...koPosts, ...enPosts];
  const allProjects = [...koProjects, ...enProjects];
  const profileLastModified = toValidDate(PUBLIC_PROFILE_REVIEWED_AT);

  // Build sets for bilingual pair detection
  const koPostSlugs = new Set(koPosts.map((p) => p.slug));
  const enPostSlugs = new Set(enPosts.map((p) => p.slug));

  const koProjectSlugs = new Set(koProjects.map((project) => project.slug));
  const enProjectSlugs = new Set(enProjects.map((project) => project.slug));

  // Static routes exist in both locales. Only explicit review or update
  // dates are lastModified signals.
  const staticRoutes: ReadonlyArray<{
    path: string;
    changeFrequency: "weekly" | "monthly";
    priority: number;
    lastModified?: Record<Locale, Date | undefined>;
  }> = [
    { path: "", changeFrequency: "monthly", priority: 1.0 },
    { path: "/blog", changeFrequency: "weekly", priority: 0.9 },
    {
      path: "/projects",
      changeFrequency: "weekly",
      priority: 0.9,
      lastModified: {
        ko: getLatestProjectUpdateDate(koProjects),
        en: getLatestProjectUpdateDate(enProjects),
      },
    },
    {
      path: "/profile",
      changeFrequency: "monthly",
      priority: 0.7,
      lastModified: { ko: profileLastModified, en: profileLastModified },
    },
    { path: "/contact", changeFrequency: "monthly", priority: 0.7 },
  ];
  const staticPages: MetadataRoute.Sitemap = staticRoutes.flatMap(
    ({ path, changeFrequency, priority, lastModified }) =>
      i18n.locales.map((lang) => ({
        url: `${baseUrl}/${lang}${path}`,
        ...(lastModified?.[lang] ? { lastModified: lastModified[lang] } : {}),
        changeFrequency,
        priority,
        alternates: { languages: buildHreflangLanguages(baseUrl, path) },
      }))
  );

  // Only explicit editorial update dates are lastModified signals.
  const blogPages: MetadataRoute.Sitemap = allPosts.map((post) => {
    return {
      url: `${baseUrl}/${post.lang}/blog/${post.slug}`,
      ...(post.updatedAt ? { lastModified: toValidDate(post.updatedAt) } : {}),
      changeFrequency: "monthly" as const,
      priority: 0.8,
      alternates: {
        languages: buildHreflangLanguages(baseUrl, `/blog/${post.slug}`, {
          ko: koPostSlugs.has(post.slug),
          en: enPostSlugs.has(post.slug),
        }),
      },
    };
  });

  const pageCounts: Record<Locale, number> = {
    ko: getBlogPageCount(koPosts.length),
    en: getBlogPageCount(enPosts.length),
  };
  const paginationPages: MetadataRoute.Sitemap = [];
  for (let page = 2; page <= Math.max(pageCounts.ko, pageCounts.en); page += 1) {
    const available = { ko: page <= pageCounts.ko, en: page <= pageCounts.en };
    const alternates = {
      languages: buildHreflangLanguages(
        baseUrl,
        `/blog/page/${page}`,
        available
      ),
    };
    for (const lang of i18n.locales) {
      if (available[lang]) {
        paginationPages.push({
          url: `${baseUrl}/${lang}/blog/page/${page}`,
          changeFrequency: "weekly",
          priority: 0.6,
          alternates,
        });
      }
    }
  }

  // Project pages
  const projectPages: MetadataRoute.Sitemap = allProjects.map((project) => {
    const lastModified = toValidDate(project.updatedAt);
    return {
      url: `${baseUrl}/${project.lang}/projects/${project.slug}`,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: "monthly" as const,
      priority: 0.8,
      alternates: {
        languages: buildHreflangLanguages(
          baseUrl,
          `/projects/${project.slug}`,
          {
            ko: koProjectSlugs.has(project.slug),
            en: enProjectSlugs.has(project.slug),
          }
        ),
      },
    };
  });

  return [...staticPages, ...paginationPages, ...blogPages, ...projectPages];
}
