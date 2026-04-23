"use server";

import { redirect } from "next/navigation";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function signup(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    throw new Error("Email and password are required.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error || !data.user) {
    throw new Error(error?.message ?? "Signup failed.");
  }

  const admin = createAdminClient();
  const { error: accountError } = await admin
    .from("accounts")
    .insert({ auth_user_id: data.user.id, email });
  if (accountError) {
    throw new Error(`Account creation failed: ${accountError.message}`);
  }

  redirect("/onboarding");
}
