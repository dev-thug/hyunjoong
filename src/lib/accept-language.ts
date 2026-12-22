import { i18n, type Locale } from "@/i18n-config";

const LANGUAGE_RANGE = /^\s*([^\s\-;]+)(?:-([^\s;]+))?\s*(?:;(.*))?$/;

// Reproduces the `negotiator` package's Accept-Language matching for
// region-less locales. Each locale takes its most specific range (`s`: exact
// tag 4, regional tag 2, wildcard 0), then the higher `q`, then the later
// position `o`. The winner has the highest q, then the most specific range,
// then the earliest one; the stable sort keeps `i18n.locales` order on a tie.
export const negotiateLocale = (acceptLanguage: string | null): Locale => {
  const priorities = i18n.locales.map((locale) => ({ locale, q: 0, s: 0, o: -1 }));

  (acceptLanguage ?? "").split(",").forEach((range, o) => {
    const match = LANGUAGE_RANGE.exec(range.trim());
    if (!match) return;

    const [, tag, region, params = ""] = match;
    let q = 1;
    for (const param of params.split(";")) {
      const [key, value] = param.split("=");
      if (key === "q") q = parseFloat(value);
    }

    for (const priority of priorities) {
      const s =
        tag.toLowerCase() === priority.locale
          ? (region ? 2 : 4)
          : (tag === "*" && !region ? 0 : -1);
      if (s >= 0 && (priority.s - s || priority.q - q || priority.o - o) < 0) {
        Object.assign(priority, { q, s, o });
      }
    }
  });

  const [preferred] = priorities
    .filter(({ q }) => q > 0)
    .sort((a, b) => b.q - a.q || b.s - a.s || a.o - b.o);

  return preferred?.locale ?? i18n.defaultLocale;
};
