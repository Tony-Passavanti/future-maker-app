// Default-deny route guards + session refresh.
//
// - Public (no auth required): /signup, /login, /auth/* (OAuth callbacks).
//   `/` is intentionally NOT public — the proxy redirects unauth visitors to
//   /login and auth-no-child visitors to /onboarding. Auth-with-child visitors
//   fall through to app/page.tsx, which redirects them to /my-account.
// - Onboarding-open (authed-without-child can reach): /onboarding (in addition
//   to all public routes, so a mid-onboarding parent isn't bounced).
// - Everything else requires an authenticated parent WITH an active child
//   profile (signaled by `active_child_profile_id` in app_metadata, written by
//   setActiveChild during onboarding).
//
// The `getUser()` call doubles as the session refresh — the cookies it writes
// onto `response` are the reason this proxy existed before guards.
//
// Next.js 16 renamed the `middleware` file convention to `proxy`.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = new Set(["/signup", "/login"]);
const PUBLIC_PREFIXES = ["/auth/"];
const ONBOARDING_PATHS = new Set(["/onboarding"]);
const ADMIN_PREFIX = "/admin";

function isPublic(pathname: string): boolean {
  return (
    PUBLIC_PATHS.has(pathname) ||
    PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))
  );
}

function isAdminPath(pathname: string): boolean {
  return pathname === ADMIN_PREFIX || pathname.startsWith(`${ADMIN_PREFIX}/`);
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          // Strip maxAge/expires so the browser treats auth cookies as
          // session cookies — closing the browser signs the parent out.
          // Paired with the same override in lib/supabase/server.ts.
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, {
              ...options,
              maxAge: undefined,
              expires: undefined,
            }),
          );
        },
      },
    },
  );

  // Touching getUser() is what forces the refresh + cookie write.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (!user) {
    if (isPublic(pathname)) return response;
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url, { headers: response.headers });
  }

  const hasActiveChild = Boolean(
    (user.app_metadata as { active_child_profile_id?: string } | null)
      ?.active_child_profile_id,
  );

  if (!hasActiveChild) {
    if (isAdminPath(pathname)) return response;
    if (isPublic(pathname) || ONBOARDING_PATHS.has(pathname)) return response;
    const url = request.nextUrl.clone();
    url.pathname = "/onboarding";
    return NextResponse.redirect(url, { headers: response.headers });
  }

  return response;
}

export const config = {
  matcher: [
    // Run on all routes except static assets and images.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
