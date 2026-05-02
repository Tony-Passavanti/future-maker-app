import { NextResponse } from "next/server";

import { closeSessionForUser } from "@/lib/sessions/closeSession";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Endpoint that fires from navigator.sendBeacon on pagehide so a tab
// close or hard refresh still terminates the editor session. Server
// Actions cannot be reached from sendBeacon because they require a
// special POST envelope, so this route handler runs the same close
// logic. Auth rides on the Supabase cookie that sendBeacon sends along.
export async function POST(request: Request) {
  // Server Actions get same-origin enforcement for free; this route
  // handler does not. Reject any request whose Origin header is not
  // the deployment's own host so a third-party page using the parent's
  // cookies cannot close their active session via sendBeacon.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) {
    return NextResponse.json(
      { ok: false, error: "Missing origin." },
      { status: 403 },
    );
  }
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Bad origin." },
      { status: 403 },
    );
  }
  if (originHost !== host) {
    return NextResponse.json(
      { ok: false, error: "Cross-origin." },
      { status: 403 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad payload." }, { status: 400 });
  }

  const sessionId =
    payload && typeof payload === "object" && "sessionId" in payload
      ? (payload as { sessionId?: unknown }).sessionId
      : undefined;
  if (typeof sessionId !== "string" || sessionId.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Missing sessionId." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return NextResponse.json(
      { ok: false, error: "Not authenticated." },
      { status: 401 },
    );
  }

  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    return NextResponse.json(
      { ok: false, error: "No active child profile." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const result = await closeSessionForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    sessionId,
  });

  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }
  return NextResponse.json(result);
}
