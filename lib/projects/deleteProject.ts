import type { SupabaseClient } from "@supabase/supabase-js";

import { ChildOwnershipError, resolveActivePseudonym } from "./resolveActivePseudonym";

export type DeleteProjectResult =
  | { ok: true }
  | { ok: false; error: string };

export async function deleteProjectForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    projectId,
  }: {
    authUserId: string;
    activeChildId: string;
    projectId: string;
  },
): Promise<DeleteProjectResult> {
  const trimmedProjectId = projectId.trim();
  if (!trimmedProjectId) {
    return { ok: false, error: "Project not found." };
  }

  let pseudonymId: string;
  try {
    pseudonymId = await resolveActivePseudonym(admin, {
      authUserId,
      activeChildId,
    });
  } catch (error) {
    if (error instanceof ChildOwnershipError) {
      return { ok: false, error: "Project not found." };
    }
    throw error;
  }

  const { data: project, error: selectError } = await admin
    .from("projects")
    .select("id")
    .eq("id", trimmedProjectId)
    .eq("pseudonym_id", pseudonymId)
    .maybeSingle();
  if (selectError) {
    return { ok: false, error: `Failed to delete project: ${selectError.message}` };
  }
  if (!project) {
    return { ok: false, error: "Project not found." };
  }

  const { data, error } = await admin
    .from("projects")
    .delete()
    .eq("id", trimmedProjectId)
    .eq("pseudonym_id", pseudonymId)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, error: `Failed to delete project: ${error.message}` };
  }
  if (!data) {
    return { ok: false, error: "Project not found." };
  }

  const storageCleanup = await removeProjectStorage(admin, trimmedProjectId);
  if (!storageCleanup.ok) {
    console.warn(
      "Failed to clean project assets after delete:",
      storageCleanup.error,
    );
  }

  return { ok: true };
}

async function removeProjectStorage(
  admin: SupabaseClient,
  projectId: string,
): Promise<{ ok: true } | { ok: false; error: string[] }> {
  const errors: string[] = [];

  for (const target of [
    { bucket: "game-assets", prefix: `projects/${projectId}` },
    { bucket: "image-previews", prefix: `previews/${projectId}` },
  ]) {
    const result = await safeRemoveStoragePrefix(admin, target);
    if (!result.ok) {
      errors.push(`${target.bucket}: ${result.error}`);
    }
  }

  if (errors.length > 0) {
    return { ok: false, error: errors };
  }

  return { ok: true };
}

async function safeRemoveStoragePrefix(
  admin: SupabaseClient,
  target: {
    bucket: string;
    prefix: string;
  },
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    return await removeStoragePrefix(admin, target);
  } catch (error) {
    return {
      ok: false,
      error: `Failed to list project assets: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    };
  }
}

async function removeStoragePrefix(
  admin: SupabaseClient,
  {
    bucket,
    prefix,
  }: {
    bucket: string;
    prefix: string;
  },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const storage = admin.storage.from(bucket);
  while (true) {
    const { data, error } = await storage.list(prefix, { limit: 100 });
    if (error) {
      return {
        ok: false,
        error: `Failed to list project assets: ${error.message}`,
      };
    }

    const paths = (data ?? [])
      .map((entry) => entry.name)
      .filter((name): name is string => typeof name === "string" && name !== "")
      .map((name) => `${prefix}/${name}`);
    if (paths.length === 0) {
      return { ok: true };
    }

    const { error: removeError } = await storage.remove(paths);
    if (removeError) {
      return {
        ok: false,
        error: `Failed to remove project assets: ${removeError.message}`,
      };
    }
  }
}
