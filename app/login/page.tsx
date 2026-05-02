import Image from "next/image";
import Link from "next/link";

import { FutureMakerWordmark } from "@/components/brand/FutureMakerWordmark";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-6">
      <div className="flex flex-col items-center gap-4">
        {/* Logo — see docs/development/brand.md. */}
        <Image
          src="/LOGO_ANIMATED_ROCKET.svg"
          alt="Future Maker Studio"
          width={192}
          height={192}
          priority
        />
        <FutureMakerWordmark />
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Sign in</CardTitle>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
      <p className="text-muted-foreground text-sm">
        No account?{" "}
        <Link href="/signup" className="font-medium underline">
          Sign up
        </Link>
      </p>
    </main>
  );
}
