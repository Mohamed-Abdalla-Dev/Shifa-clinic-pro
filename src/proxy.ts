import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);

export default function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isAdminRoute = /^\/(ar|en)?\/?admin(\/|$)/.test(pathname);

  if (isAdminRoute && !getSessionCookie(req)) {
    const locale =
      pathname === "/en" || pathname.startsWith("/en/")
        ? "en"
        : routing.defaultLocale;
    const strippedPath = pathname.replace(/^\/(ar|en)(?=\/|$)/, "") || "/admin";
    const redirectTarget = `${strippedPath}${search}`;

    const loginUrl = new URL(`/${locale}/login`, req.url);
    loginUrl.searchParams.set("redirect", redirectTarget);
    return NextResponse.redirect(loginUrl);
  }

  return intlMiddleware(req);
}

export const config = {
  matcher: [
    "/((?!api|trpc|_next|_vercel|robots\\.txt|sitemap\\.xml|opengraph-image|.*\\..*).*)",
  ],
};
