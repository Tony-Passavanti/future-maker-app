import Link from "next/link";
import { redirect } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function MyAccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { data: children, error } = await supabase
    .from("child_profiles")
    .select("id, display_name")
    .is("deleted_at", null)
    .order("created_at", { ascending: true });
  if (error) {
    throw new Error(`Failed to load child profiles: ${error.message}`);
  }

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">My Account</h1>
      <ul className="grid w-full max-w-3xl gap-4 sm:grid-cols-2">
        {(children ?? []).map((child) => (
          <li key={child.id}>
            <Card>
              <CardHeader>
                <CardTitle>{child.display_name}</CardTitle>
              </CardHeader>
              <CardContent>
                <Link href="/my-games" className={buttonVariants()}>
                  Play
                </Link>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}
