import { NextRequest, NextResponse } from "next/server";
import {
  getLocalePathname,
  LOCALE_COOKIE_NAME,
  normalizeLocale,
} from "@/lib/i18n/locales";
import {
  detectLocaleFromAcceptLanguage,
  extractLocaleFromPathname,
  localizePath,
} from "@/lib/i18n/routing";
import {
  encodeSignupSource,
  SIGNUP_SOURCE_COOKIE,
  SIGNUP_SOURCE_MAX_AGE,
  sourceFromParams,
} from "@/lib/signupSource";

function resolvePreferredLocale(request: NextRequest) {
  const cookieLocale = normalizeLocale(request.cookies.get(LOCALE_COOKIE_NAME)?.value);
  if (cookieLocale) return cookieLocale;
  return detectLocaleFromAcceptLanguage(request.headers.get("accept-language"));
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const { locale, localeSegment } = extractLocaleFromPathname(pathname);

  if (!locale) {
    const preferredLocale = resolvePreferredLocale(request);
    const localizedPath = localizePath(pathname, preferredLocale);
    return NextResponse.redirect(new URL(`${localizedPath}${search}`, request.url));
  }

  const canonicalLocaleSegment = getLocalePathname(locale);
  if (localeSegment !== canonicalLocaleSegment) {
    const localizedPath = localizePath(pathname, locale);
    return NextResponse.redirect(new URL(`${localizedPath}${search}`, request.url));
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-dreddi-locale", locale);
  requestHeaders.set("x-dreddi-pathname", pathname);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  response.cookies.set(LOCALE_COOKIE_NAME, locale, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });

  // The first link a person came by (utm_source); a later one does not replace it.
  const source = sourceFromParams(request.nextUrl.searchParams);
  if (source && !request.cookies.has(SIGNUP_SOURCE_COOKIE)) {
    response.cookies.set(SIGNUP_SOURCE_COOKIE, encodeSignupSource(source), {
      path: "/",
      sameSite: "lax",
      maxAge: SIGNUP_SOURCE_MAX_AGE,
    });
  }

  return response;
}

export const config = {
  // Static files are skipped by their extension, not by any dot: a profile handle like
  // «spaceout.whitecity» is a page and needs its locale.
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|json|js|css|map|woff|woff2|ttf|webmanifest)$).*)",
  ],
};
