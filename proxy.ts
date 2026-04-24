// Refreshes the Supabase session on every request so Server Components see a
// current session cookie. Route-guard logic lands in Slice D3.
//
// Next.js 16 renamed the `middleware` file convention to `proxy`.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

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
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: [
    // Run on all routes except static assets and images.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
