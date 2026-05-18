import Link from "next/link";

import { AuthEntryLayout } from "@/components/brand/AuthEntryLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { SignupForm } from "./SignupForm";

export default function SignupPage() {
  return (
    <AuthEntryLayout
      title="Create your parent account"
      supportingCopy="Build game ideas with AI in a parent-guided workspace."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium underline">
            Sign in
          </Link>
        </>
      }
    >
      <Card className="border-border/70 w-full rounded-lg border shadow-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Create an account</CardTitle>
        </CardHeader>
        <CardContent>
          <SignupForm />
        </CardContent>
      </Card>
    </AuthEntryLayout>
  );
}
