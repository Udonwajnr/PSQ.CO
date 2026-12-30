import { NextResponse } from "next/server";

/**
 * A quick first look, before any page is rendered: no session cookie, no private page. It only reads
 * the cookie's name, so it proves nothing. The real check is in each page and each API route
 * (src/server/auth/session.js), which look the session up in the database.
 */
const SESSION_COOKIES = ["store.session_token", "__Secure-store.session_token"];
const PUBLIC_ADMIN_PAGES = ["/admin/login", "/admin/no-access"];

export function proxy(request) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_ADMIN_PAGES.includes(pathname)) return NextResponse.next();
  if (SESSION_COOKIES.some((name) => request.cookies.has(name))) return NextResponse.next();

  const login = new URL(pathname.startsWith("/admin") ? "/admin/login" : "/login", request.url);
  login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

// Prefetches are left alone: they get only the page's empty frame, and a redirect would confuse them.
// Next.js reads this at build time, so it must be written out in full.
export const config = {
  matcher: [
    { source: "/account/:path*", missing: [{ type: "header", key: "next-router-prefetch" }] },
    { source: "/admin/:path*", missing: [{ type: "header", key: "next-router-prefetch" }] },
  ],
};
