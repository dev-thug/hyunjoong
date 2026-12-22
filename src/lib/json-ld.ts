import { SOCIAL_LINK_MAP } from "@/constants";
import {
  PUBLIC_PROFILE,
  PUBLIC_PROFILE_REVIEWED_AT,
  getPublicProfile,
} from "@/data/public-profile";
import { i18n, type Locale } from "@/i18n-config";
import { SITE_NAME, SITE_ALTERNATE_NAME } from "@/lib/site-config";
import type { Post } from "@/types/blog";
import type { Project } from "@/types/project";

// Escapes `<` to its JSON unicode form so that an inline <script> tag
// embedding this output cannot be terminated by `</script>` inside the
// JSON-LD payload. JSON.stringify by itself does not escape `<`.
export const safeJsonLdStringify = (value: unknown): string => {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new TypeError("JSON-LD payload must be serializable.");
  }
  return serialized.replace(/</g, "\\u003c");
};

const withoutTrailingSlash = (value: string): string => value.replace(/\/+$/, "");

const toAbsoluteUrl = (origin: string, path: string): string =>
  origin + (path.startsWith("/") ? path : `/${path}`);

const PERSON_SAME_AS: readonly string[] = [
  SOCIAL_LINK_MAP.github.href,
  SOCIAL_LINK_MAP.linkedin.href,
  SOCIAL_LINK_MAP.x.href,
];

export interface BreadcrumbItem {
  readonly name: string;
  readonly path: string;
}

export const buildBreadcrumbSchema = (baseUrl: string, items: readonly BreadcrumbItem[]) => {
  const origin = withoutTrailingSlash(baseUrl);
  for (const item of items) {
    if (!item.path.startsWith("/") || item.path.startsWith("//")) {
      throw new TypeError("Breadcrumb paths must be site-relative paths.");
    }
  }
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: origin + item.path,
    })),
  };
};

export const buildSitePerson = (baseUrl: string, lang: Locale = "en") => {
  const normalizedBaseUrl = withoutTrailingSlash(baseUrl);
  const profile = getPublicProfile(lang);
  const occupationSkills = profile.skills.flatMap((group) => group.items);

  return {
    "@type": "Person",
    "@id": `${normalizedBaseUrl}/#person`,
    name: profile.name,
    alternateName: profile.alternateName,
    url: normalizedBaseUrl,
    image: `${normalizedBaseUrl}/images/profile-portrait.webp`,
    jobTitle: profile.jobTitle,
    description: profile.description,
    mainEntityOfPage: normalizedBaseUrl + "/" + lang + "/profile",
    affiliation: {
      "@type": "Organization",
      "@id": "https://specify.app/#organization",
      name: "Specify",
      url: "https://specify.app",
      founder: { "@id": normalizedBaseUrl + "/#person" },
    },
    alumniOf: {
      "@type": "CollegeOrUniversity",
      name: lang === "ko" ? "금오공과대학교" : "Kumoh National Institute of Technology",
      url: "https://www.kumoh.ac.kr/",
    },
    homeLocation: {
      "@type": "Place",
      name: PUBLIC_PROFILE.location.name,
      address: {
        "@type": "PostalAddress",
        addressLocality: PUBLIC_PROFILE.location.name,
        addressCountry: PUBLIC_PROFILE.location.country,
      },
    },
    knowsAbout: [...PUBLIC_PROFILE.knowsAbout],
    hasOccupation: {
      "@type": "Occupation",
      name: profile.jobTitle,
      description: profile.description,
      skills: occupationSkills,
    },
    sameAs: [...PERSON_SAME_AS],
  };
};

/**
 * Compact Person node for bylines. It shares the canonical `@id`, so the full
 * entity published on the home and profile pages stays the single definition.
 * `alternateName` stays here too: it ties the Korean and English names together
 * for engines that read one article only.
 */
export const buildPersonReference = (baseUrl: string, lang: Locale) => {
  const normalizedBaseUrl = withoutTrailingSlash(baseUrl);
  const profile = getPublicProfile(lang);

  return {
    "@type": "Person",
    "@id": `${normalizedBaseUrl}/#person`,
    name: profile.name,
    alternateName: profile.alternateName,
    url: `${normalizedBaseUrl}/${lang}/profile`,
    jobTitle: profile.jobTitle,
    sameAs: [...PERSON_SAME_AS],
  };
};

interface WebsiteSchemaOptions {
  readonly baseUrl: string;
}

export const buildWebsiteSchema = ({ baseUrl }: WebsiteSchemaOptions) => {
  const normalizedBaseUrl = withoutTrailingSlash(baseUrl);

  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${normalizedBaseUrl}/#website`,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAME,
    url: normalizedBaseUrl,
    inLanguage: [...i18n.locales],
    author: { "@id": `${normalizedBaseUrl}/#person` },
    publisher: { "@id": `${normalizedBaseUrl}/#person` },
  };
};

interface BlogSchemaPost {
  readonly slug: string;
  readonly title: string;
  readonly excerpt: string;
  readonly date: string;
}

interface BlogSchemaOptions {
  readonly baseUrl: string;
  readonly lang: Locale;
  readonly name: string;
  readonly description: string;
  readonly posts: readonly BlogSchemaPost[];
}

export const buildBlogSchema = ({
  baseUrl,
  lang,
  name,
  description,
  posts,
}: BlogSchemaOptions) => {
  const normalizedBaseUrl = withoutTrailingSlash(baseUrl);
  const blogUrl = `${normalizedBaseUrl}/${lang}/blog`;

  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${blogUrl}#blog`,
    name,
    description,
    url: blogUrl,
    inLanguage: lang,
    author: { "@id": `${normalizedBaseUrl}/#person` },
    publisher: { "@id": `${normalizedBaseUrl}/#person` },
    isPartOf: { "@id": `${normalizedBaseUrl}/#website` },
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      "@id": `${blogUrl}/${post.slug}#article`,
      headline: post.title,
      description: post.excerpt,
      datePublished: post.date,
      inLanguage: lang,
      url: `${blogUrl}/${post.slug}`,
      author: { "@id": `${normalizedBaseUrl}/#person` },
    })),
  };
};

// "8 min" → "PT8M". Any other shape is left out rather than guessed.
const toIsoDuration = (readTime: string): string | undefined => {
  const minutes = /^([1-9]\d*) min$/.exec(readTime)?.[1];
  return minutes ? `PT${minutes}M` : undefined;
};

interface BlogPostingSchemaOptions {
  readonly baseUrl: string;
  readonly post: Post;
}

export const buildBlogPostingSchema = ({
  baseUrl,
  post,
}: BlogPostingSchemaOptions) => {
  const normalizedBaseUrl = withoutTrailingSlash(baseUrl);
  const articleUrl = `${normalizedBaseUrl}/${post.lang}/blog/${post.slug}`;
  const timeRequired = toIsoDuration(post.readTime);

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${articleUrl}#article`,
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date,
    ...(post.updatedAt ? { dateModified: post.updatedAt } : {}),
    url: articleUrl,
    inLanguage: post.lang,
    mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
    isPartOf: { "@id": `${normalizedBaseUrl}/${post.lang}/blog#blog` },
    author: buildPersonReference(normalizedBaseUrl, post.lang),
    publisher: { "@id": `${normalizedBaseUrl}/#person` },
    ...(post.image ? { image: toAbsoluteUrl(normalizedBaseUrl, post.image) } : {}),
    articleSection: post.category,
    ...(post.keywords?.length ? { keywords: post.keywords } : {}),
    ...(timeRequired ? { timeRequired } : {}),
  };
};

interface ProjectSchemaOptions {
  readonly baseUrl: string;
  readonly project: Project;
}

export const buildProjectSchema = ({
  baseUrl,
  project,
}: ProjectSchemaOptions) => {
  const normalizedBaseUrl = withoutTrailingSlash(baseUrl);
  const projectUrl = `${normalizedBaseUrl}/${project.lang}/projects/${project.slug}`;

  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "@id": `${projectUrl}#project`,
    name: project.title,
    description: project.description || project.adCopy,
    url: projectUrl,
    image: toAbsoluteUrl(normalizedBaseUrl, project.image),
    inLanguage: project.lang,
    mainEntityOfPage: projectUrl,
    ...(project.updatedAt ? { dateModified: project.updatedAt } : {}),
    creator: buildPersonReference(normalizedBaseUrl, project.lang),
    isPartOf: { "@id": `${normalizedBaseUrl}/#website` },
    ...(project.serviceUrl ? { sameAs: [project.serviceUrl] } : {}),
    ...(project.tags.length > 0 ? { keywords: project.tags.join(", ") } : {}),
  };
};

interface ProfilePageSchemaOptions {
  readonly baseUrl: string;
  readonly lang: Locale;
  readonly name: string;
  readonly description: string;
}

export const buildProfilePageSchema = ({
  baseUrl,
  lang,
  name,
  description,
}: ProfilePageSchemaOptions) => {
  const normalizedBaseUrl = withoutTrailingSlash(baseUrl);
  const profileUrl = `${normalizedBaseUrl}/${lang}/profile`;

  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${profileUrl}#profile-page`,
    url: profileUrl,
    name,
    description,
    inLanguage: lang,
    dateModified: PUBLIC_PROFILE_REVIEWED_AT,
    isPartOf: { "@id": `${normalizedBaseUrl}/#website` },
    mainEntity: buildSitePerson(normalizedBaseUrl, lang),
  };
};
