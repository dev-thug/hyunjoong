import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import HomeLayoutWrapper from "@/components/layout/HomeLayoutWrapper";
import HeroSection from "@/components/sections/HeroSection";
import AboutSection from "@/components/sections/AboutSection";
import ProjectsSection from "@/components/sections/ProjectsSection";
import BlogSection from "@/components/sections/BlogSection";
import { SOCIAL_LINK_MAP } from "@/constants";
import { getPublicProfile } from "@/data/public-profile";
import { getDictionary } from "@/get-dictionary";
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  getSiteBaseUrl,
} from "@/lib/site-config";
import { getDeveloperSearchMetadata } from "@/lib/metadata/developer-search";
import {
  getIndexableRobots,
  OPEN_GRAPH_LOCALE,
  buildHreflangLanguages,
} from "@/lib/metadata/shared";
import { buildSitePerson, buildWebsiteSchema } from "@/lib/json-ld";
import { getRouteLocale } from "@/lib/route-locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const lang = await getRouteLocale(params);
  const searchMetadata = getDeveloperSearchMetadata(lang, "home");
  const profile = getPublicProfile(lang);
  const baseUrl = getSiteBaseUrl();

  return {
    title: { absolute: searchMetadata.title },
    description: searchMetadata.description,
    keywords: [...searchMetadata.keywords],
    robots: getIndexableRobots(),
    alternates: {
      canonical: `${baseUrl}/${lang}`,
      languages: buildHreflangLanguages(baseUrl, ""),
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: searchMetadata.title,
      description: searchMetadata.description,
      url: `${baseUrl}/${lang}`,
      locale: OPEN_GRAPH_LOCALE[lang],
      alternateLocale: [OPEN_GRAPH_LOCALE[lang === "ko" ? "en" : "ko"]],
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          alt: `${profile.name} — ${profile.jobTitle}`,
          width: 1200,
          height: 630,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      creator: SOCIAL_LINK_MAP.x.handle,
      title: searchMetadata.title,
      description: searchMetadata.description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

/**
 * 홈 페이지 (서버 컴포넌트)
 * BlogSection에서 fs를 사용하여 MDX 파일을 읽으므로 서버 컴포넌트여야 함
 */
export default async function Home({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const lang = await getRouteLocale(params);
  const dict = await getDictionary(lang);

  const baseUrl = getSiteBaseUrl();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          ...buildSitePerson(baseUrl, lang),
        }}
      />
      <JsonLd data={buildWebsiteSchema({ baseUrl })} />
      <HomeLayoutWrapper lang={lang}>
        {/* LCP 요소: 즉시 렌더링 */}
        <HeroSection dict={dict} />

        <AboutSection dict={dict} />

        <ProjectsSection dict={dict} lang={lang} />
        <BlogSection lang={lang} />
      </HomeLayoutWrapper>
    </>
  );
}
