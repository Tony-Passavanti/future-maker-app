import "server-only";

import { notFound, redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { isAdminEmail } from "./emailAllowlist";

export type AdminUser = {
  id: string;
  email: string;
};

export async function requireAdminUser(): Promise<AdminUser> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    redirect("/login");
  }

  if (!isAdminEmail(data.user.email)) {
    notFound();
  }

  return { id: data.user.id, email: data.user.email! };
}
