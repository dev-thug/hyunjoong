import { notFound } from "next/navigation";
import { isSupportedLocale, type Locale } from "@/i18n-config";

/**
 * Narrows a `[lang]` segment to a supported locale or renders the 404
 * boundary. Extension-like paths (`/sitemap.xml/blog`) bypass the proxy, so
 * routes must not trust the segment.
 */
export const requireLocale = (lang: string): Locale => {
  if (!isSupportedLocale(lang)) {
    notFound();
  }
  return lang;
};

export const getRouteLocale = async (
  params: Promise<{ lang: string }>
): Promise<Locale> => requireLocale((await params).lang);
