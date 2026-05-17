"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import { saveGameDocumentForUser } from "@/lib/game-engine/saveDocument";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const V1_PROJECT_TEMPLATE_ID = "new-engine-v1";
const V1_PROJECT_NAME_PREFIX = "Adventure";

export async function createV1ProjectForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
  }: {
    authUserId: string;
    activeChildId: string;
  },
): Promise<{ projectId: string; name: string }> {
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });

  const { count, error: countError } = await admin
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("pseudonym_id", pseudonymId)
    .eq("template_id", V1_PROJECT_TEMPLATE_ID);
  if (countError) {
    throw new Error(`Failed to count projects: ${countError.message}`);
  }

  const next = (count ?? 0) + 1;
  const name = `${V1_PROJECT_NAME_PREFIX} ${next}`;
  const { data: created, error: insertError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonymId,
      name,
      genre: "top_down",
      template_id: V1_PROJECT_TEMPLATE_ID,
    })
    .select("id")
    .single();
  if (insertError || !created) {
    throw new Error(`Failed to create project: ${insertError?.message}`);
  }

  const saveResult = await saveGameDocumentForUser(admin, {
    authUserId,
    activeChildId,
    projectId: created.id,
    document: createDefaultGameDocument(),
  });
  if (!saveResult.ok) {
    await admin.from("projects").delete().eq("id", created.id);
    throw new Error(saveResult.error);
  }

  return { projectId: created.id, name };
}

export async function createV1Project() {
  // Auth + active-child gates live in proxy.ts. active_child_profile_id is
  // stored on raw_app_meta_data; resolveActivePseudonym verifies the child
  // actually belongs to this auth user before returning pseudonym_id, so a
  // stale or tampered metadata value can't be used to act under another
  // parent's pseudonym (writes here go through the service role and would
  // otherwise bypass RLS).
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new Error("Not authenticated.");
  }
  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    throw new Error("No active child profile.");
  }

  const admin = createAdminClient();
  const created = await createV1ProjectForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });

  revalidatePath("/my-games");
  redirect(`/games/${created.projectId}`);
}
