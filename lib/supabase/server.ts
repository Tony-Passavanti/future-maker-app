// `server-only` throws a build-time error if a "use client" module imports
// this file. `next/headers` is already server-only, but the explicit guard
// surfaces a clearer error than Next's internal "cookies() is not available".
import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          // Server Components can't set cookies. Swallow the error — the
          // middleware refreshes the session on every request, which is the
          // only place cookies actually need to be written.
          //
          // maxAge/expires are stripped so the browser treats auth cookies as
          // session cookies — closing the browser signs the parent out.
          // Desktop-shared-computer is a realistic scenario for a kids' app.
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, {
                ...options,
                maxAge: undefined,
                expires: undefined,
              }),
            );
          } catch {
            /* no-op */
          }
        },
      },
    },
  );
}
