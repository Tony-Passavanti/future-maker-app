// Placeholder. Slice D2 replaces this with the child-profile form.
import Image from "next/image";

export default function OnboardingPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6">
      {/* Logo — see docs/development/brand.md. */}
      <Image
        src="/LOGO_ANIMATED_ROCKET.svg"
        alt="Future Maker Studio"
        width={192}
        height={192}
        priority
      />
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Onboarding — coming soon</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          The child profile setup lands in Slice D2.
        </p>
      </div>
    </main>
  );
}
