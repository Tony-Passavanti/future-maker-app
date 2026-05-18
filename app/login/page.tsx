import Link from "next/link";

import { AuthEntryLayout } from "@/components/brand/AuthEntryLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <AuthEntryLayout
      title="Welcome back"
      supportingCopy="Return to your child profile and keep building."
      footer={
        <>
          No account?{" "}
          <Link href="/signup" className="font-medium underline">
            Sign up
          </Link>
        </>
      }
    >
      <Card className="border-border/70 w-full rounded-lg border shadow-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Sign in</CardTitle>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
    </AuthEntryLayout>
  );
}
