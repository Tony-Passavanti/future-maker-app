"use server";

import { redirect } from "next/navigation";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type SignupState = {
  message: string | null;
  submissionId: number;
};

const signupServiceUnavailableMessage =
  "Sign up is temporarily unavailable. Please try again.";

function isAuthServiceUnavailable(error: { message?: string } | null): boolean {
  return /fetch failed|failed to fetch|network/i.test(error?.message ?? "");
}

export async function signup(
  previousState: SignupState,
  formData: FormData,
): Promise<SignupState> {
  const nextSubmissionId = previousState.submissionId + 1;
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return {
      message: "Email and password are required.",
      submissionId: nextSubmissionId,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth
    .signUp({ email, password })
    .catch(() => ({
      data: { user: null },
      error: { message: signupServiceUnavailableMessage },
    }));

  if (
    error?.message === signupServiceUnavailableMessage ||
    isAuthServiceUnavailable(error)
  ) {
    return {
      message: signupServiceUnavailableMessage,
      submissionId: nextSubmissionId,
    };
  }

  if (error || !data.user) {
    return {
      message: error?.message ?? "Signup failed.",
      submissionId: nextSubmissionId,
    };
  }

  const admin = createAdminClient();
  const { error: accountError } = await admin
    .from("accounts")
    .insert({ auth_user_id: data.user.id, email });
  if (accountError) {
    return {
      message: `Account creation failed: ${accountError.message}`,
      submissionId: nextSubmissionId,
    };
  }

  redirect("/onboarding");
}
