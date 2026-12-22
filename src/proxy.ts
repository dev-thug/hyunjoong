import { NextRequest, NextResponse } from 'next/server';
import { i18n, isSupportedLocale, LOCALE_COOKIE } from './i18n-config';
import { negotiateLocale } from './lib/accept-language';
import { resolveBlogSearchRoute } from './lib/blog-search-routing';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const pathLocale = i18n.locales.find(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)
  );

  // Redirect if there is no locale
  if (!pathLocale) {
    const cookieLocale = request.cookies.get(LOCALE_COOKIE.name)?.value;
    const locale = isSupportedLocale(cookieLocale)
      ? cookieLocale
      : negotiateLocale(request.headers.get("accept-language"));
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname =
      pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;
    const response = NextResponse.redirect(redirectUrl);
    response.cookies.set(LOCALE_COOKIE.name, locale, {
      path: '/',
      maxAge: LOCALE_COOKIE.maxAge,
      sameSite: 'lax',
    });
    return response;
  }

  const blogSearchDecision = resolveBlogSearchRoute(
    pathname,
    request.nextUrl.searchParams.getAll("q")
  );

  if (blogSearchDecision?.type === "redirect") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = blogSearchDecision.pathname;
    redirectUrl.search = "";
    if (blogSearchDecision.query) {
      redirectUrl.searchParams.set("q", blogSearchDecision.query);
    }
    return NextResponse.redirect(redirectUrl);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-locale", pathLocale);

  if (blogSearchDecision?.type === "rewrite") {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = blogSearchDecision.pathname;
    return NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    });
  }

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  // Every document path is locale-tagged before rendering so global 404 can
  // select a server-rendered language. Internal/API/static paths, including
  // root machine-readable text/XML routes and image files, stay excluded.
  matcher: [
    "/((?!api(?:/|$)|_next/|_vercel/|.*\\.(?:avif|bmp|css|gif|ico|jpe?g|js|json|map|mjs|png|svg|txt|webmanifest|webp|woff2?|xml)$).*)",
  ],
};
