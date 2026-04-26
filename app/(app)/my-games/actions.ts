"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function createPlatformerProject() {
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
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });

  const { count, error: countError } = await admin
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("pseudonym_id", pseudonymId)
    .eq("genre", "platformer");
  if (countError) {
    throw new Error(`Failed to count projects: ${countError.message}`);
  }
  const next = (count ?? 0) + 1;

  const { data: created, error: insertError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonymId,
      name: `Platformer ${next}`,
      genre: "platformer",
      template_id: "platformer-v1",
    })
    .select("id")
    .single();
  if (insertError || !created) {
    throw new Error(`Failed to create project: ${insertError?.message}`);
  }

  revalidatePath("/my-games");
  redirect(`/games/${created.id}`);
}
