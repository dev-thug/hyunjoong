import { isSupportedLocale, type Locale } from "@/i18n-config";

/**
 * Where the language switcher leads from `pathname`.
 *
 * `translatedLocales` are the hreflang values the current page publishes. A
 * page that publishes them without the target locale has no translation
 * (a Korean-only post, an archive page past the other locale's last one), so
 * the switch leads to its section instead of a redirect back or a 404. Pages
 * that publish none, such as search results, keep the same path.
 */
export const getLanguageSwitchPath = (
  pathname: string,
  target: Locale,
  translatedLocales: readonly string[]
): string => {
  const segments = pathname.split("/").filter(Boolean);
  const path = isSupportedLocale(segments[0]) ? segments.slice(1) : segments;
  const isTranslated =
    translatedLocales.length === 0 || translatedLocales.includes(target);

  return ["", target, ...(isTranslated ? path : path.slice(0, 1))].join("/");
};
