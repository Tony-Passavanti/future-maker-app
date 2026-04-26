"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function createPlatformerProject() {
  // Auth + active-child gates live in proxy.ts. active_child_profile_id is
  // stored on raw_app_meta_data; the JWT pseudonym_id claim is derived from
  // it but isn't surfaced through getUser().app_metadata, so we resolve
  // pseudonym_id via the admin client.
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

  // projects has no INSERT policy by design — writes go through the
  // service role. RLS on SELECT (E3a) still scopes the eventual read.
  const admin = createAdminClient();
  const { data: pseudoRow, error: pseudoError } = await admin
    .from("user_pseudonyms")
    .select("pseudonym_id")
    .eq("child_profile_id", activeChildId)
    .single();
  if (pseudoError || !pseudoRow) {
    throw new Error(`Failed to resolve pseudonym: ${pseudoError?.message}`);
  }
  const pseudonymId = pseudoRow.pseudonym_id;

  const { count, error: countError } = await admin
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("pseudonym_id", pseudonymId)
    .eq("genre", "platformer");
  if (countError) {
    throw new Error(`Failed to count projects: ${countError.message}`);
  }
  const next = (count ?? 0) + 1;

  const { error: insertError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonymId,
      name: `Platformer ${next}`,
      genre: "platformer",
      template_id: "platformer-v1",
    });
  if (insertError) {
    throw new Error(`Failed to create project: ${insertError.message}`);
  }

  revalidatePath("/my-games");
  redirect("/my-games");
}
