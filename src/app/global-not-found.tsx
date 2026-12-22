import "./globals.css";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { inter, montserrat, notoSansKr } from "@/app/fonts";
import LocalizedNotFound from "@/components/layout/LocalizedNotFound";
import { buildNotFoundMetadata } from "@/lib/metadata/not-found";
import { getRequestLocale } from "@/lib/request-locale";

const getNotFoundLocale = async () => getRequestLocale(await headers());

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getNotFoundLocale();

  return {
    ...buildNotFoundMetadata(),
    title:
      locale === "en"
        ? "Page Not Found | Hyunjoong Kim"
        : "페이지를 찾을 수 없습니다 | 김현중",
  };
}

/**
 * Standalone unmatched-route boundary. It intentionally owns html/body because
 * global-not-found bypasses route layouts; locale comes from the proxy-injected
 * request header rather than an untrusted client pathname.
 */
export default async function GlobalNotFound() {
  const locale = await getNotFoundLocale();

  return (
    <html
      lang={locale}
      className={`${inter.variable} ${montserrat.variable} ${notoSansKr.variable}`}
    >
      <body>
        <LocalizedNotFound locale={locale} />
      </body>
    </html>
  );
}
