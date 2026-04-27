import type { SupabaseClient } from "@supabase/supabase-js";

export type SendChattyMessageResult =
  | { ok: true; reply: string }
  | { ok: false; error: string };

export async function sendChattyMessageForUser(
  supabase: SupabaseClient,
  input: { projectId: string; prompt: string },
): Promise<SendChattyMessageResult> {
  const trimmedPrompt = input.prompt.trim();
  if (!trimmedPrompt) {
    return { ok: false, error: "Ask Chatty for a change first." };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, error: "Not authenticated." };
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id")
    .eq("id", input.projectId)
    .maybeSingle();
  if (projectError) {
    return { ok: false, error: "Could not load this game." };
  }
  if (!project) {
    return { ok: false, error: "Game not found." };
  }

  return { ok: true, reply: `Chatty: ${trimmedPrompt}` };
}
