"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  i18n,
  isSupportedLocale,
  LOCALE_COOKIE,
  type Locale,
} from "@/i18n-config";
import { Globe } from "lucide-react";

const TARGET_LANGUAGE_LABEL: Record<Locale, string> = {
  ko: "한국어",
  en: "English",
};

interface LanguageSwitcherProps {
  readonly isScrolled?: boolean;
}

const LanguageSwitcher = ({ isScrolled = false }: LanguageSwitcherProps) => {
  const pathname = usePathname();
  const router = useRouter();

  const segments = pathname.split("/");
  const pathLocale = isSupportedLocale(segments[1]) ? segments[1] : undefined;
  const currentLocale: Locale = pathLocale ?? i18n.defaultLocale;
  const targetLocale: Locale = currentLocale === "ko" ? "en" : "ko";
  const targetLabel = TARGET_LANGUAGE_LABEL[targetLocale];

  const handleLanguageChange = () => {
    let newPath: string;
    if (pathLocale) {
      newPath = [segments[0], targetLocale, ...segments.slice(2)].join("/");
    } else {
      // No locale segment in current path; build a fresh prefixed path.
      const rest = pathname.replace(/^\/+/, "");
      newPath = rest ? `/${targetLocale}/${rest}` : `/${targetLocale}`;
    }

    if (typeof document !== "undefined") {
      document.cookie = `${LOCALE_COOKIE.name}=${targetLocale}; path=/; max-age=${LOCALE_COOKIE.maxAge}; samesite=lax`;
    }

    router.push(newPath);
  };

  return (
    <button
      type="button"
      onClick={handleLanguageChange}
      className={`flex min-h-11 items-center gap-2 px-3 py-1.5 rounded-full transition-all duration-300 group hover:bg-white/10 ${
        isScrolled ? "text-gray-200" : "text-gray-400"
      } hover:text-white`}
      aria-label={`Switch to ${targetLabel}`}
    >
      <Globe
        size={14}
        className="opacity-60 group-hover:opacity-100 transition-opacity"
      />
      <span className="text-[10px] font-mono tracking-widest uppercase">
        {targetLabel}
      </span>
    </button>
  );
};

export default LanguageSwitcher;
