import Link from "next/link";
import { ChevronRight } from "lucide-react";
import JsonLd from "@/components/JsonLd";
import type { Locale } from "@/i18n-config";
import { buildBreadcrumbSchema, type BreadcrumbItem } from "@/lib/json-ld";
import { getSiteBaseUrl } from "@/lib/site-config";

/** Renders the trail below the home crumb; `items` must not include home. */
export default function Breadcrumbs({ items, lang }: { items: readonly BreadcrumbItem[]; lang: Locale }) {
  const trail = [{ name: lang === "ko" ? "홈" : "Home", path: `/${lang}` }, ...items];

  return (
    <>
      <JsonLd data={buildBreadcrumbSchema(getSiteBaseUrl(), trail)} />
      <nav aria-label={lang === "ko" ? "현재 위치" : "Breadcrumb"} className="mb-6 text-xs text-zinc-400">
        <ol className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          {trail.map((item, index) => (
            <li key={item.path} className="flex min-w-0 items-center gap-2">
              {index > 0 && <ChevronRight size={12} aria-hidden="true" className="shrink-0 text-zinc-600" />}
              {index === trail.length - 1 ? (
                <span aria-current="page" className="max-w-[38ch] truncate text-zinc-400">{item.name}</span>
              ) : (
                <Link prefetch={false} href={item.path} className="inline-flex min-h-8 items-center rounded hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">{item.name}</Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
