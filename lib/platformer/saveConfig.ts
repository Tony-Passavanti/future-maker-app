import type { SupabaseClient } from "@supabase/supabase-js";

import type { Json } from "@/types/database.types";

import { normalizePlatformerConfig } from "./config";
import type { PlatformerConfig } from "./types";
import { resolveActivePseudonym } from "../projects/resolveActivePseudonym";

export type SavePlatformerConfigResult =
  | { ok: true }
  | { ok: false; error: string };

function toJson(config: PlatformerConfig): Json {
  return JSON.parse(JSON.stringify(config)) as Json;
}

export async function savePlatformerConfigForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    projectId,
    config,
  }: {
    authUserId: string;
    activeChildId: string;
    projectId: string;
    config: PlatformerConfig;
  },
): Promise<SavePlatformerConfigResult> {
  const normalizedConfig = normalizePlatformerConfig(config);
  if (!normalizedConfig) {
    return { ok: false, error: "Invalid platformer config." };
  }

  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });

  const { data, error } = await admin
    .from("projects")
    .update({
      game_state: toJson(normalizedConfig),
      last_edited_at: new Date().toISOString(),
    })
    .eq("id", projectId)
    .eq("pseudonym_id", pseudonymId)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, error: `Failed to save project: ${error.message}` };
  }
  if (!data) {
    return { ok: false, error: "Project not found." };
  }

  return { ok: true };
}
