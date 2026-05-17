"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export type LoginState = {
  message: string | null;
  submissionId: number;
};

const invalidCredentialsMessage = "The email or password was incorrect.";
const authServiceUnavailableMessage =
  "Sign in is temporarily unavailable. Please try again.";

function isAuthServiceUnavailable(error: { message?: string } | null): boolean {
  return /fetch failed|failed to fetch|network/i.test(error?.message ?? "");
}

export async function login(
  previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextSubmissionId = previousState.submissionId + 1;

  if (!email || !password) {
    return {
      message: invalidCredentialsMessage,
      submissionId: nextSubmissionId,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth
    .signInWithPassword({ email, password })
    .catch(() => ({
      error: { message: authServiceUnavailableMessage },
    }));

  if (
    error?.message === authServiceUnavailableMessage ||
    isAuthServiceUnavailable(error)
  ) {
    return {
      message: authServiceUnavailableMessage,
      submissionId: nextSubmissionId,
    };
  }

  if (error) {
    return {
      message: invalidCredentialsMessage,
      submissionId: nextSubmissionId,
    };
  }

  redirect("/my-account");
}
