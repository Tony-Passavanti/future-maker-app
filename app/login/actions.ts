"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export type LoginState = {
  message: string | null;
  submissionId: number;
};

export async function login(
  previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextSubmissionId = previousState.submissionId + 1;

  if (!email || !password) {
    return {
      message: "The email or password was incorrect.",
      submissionId: nextSubmissionId,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return {
      message: "The email or password was incorrect.",
      submissionId: nextSubmissionId,
    };
  }

  redirect("/my-account");
}
