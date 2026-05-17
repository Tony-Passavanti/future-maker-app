import { ShieldCheck, Sparkles } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";

import { FutureMakerWordmark } from "@/components/brand/FutureMakerWordmark";

type AuthEntryLayoutProps = {
  children: ReactNode;
  footer: ReactNode;
  eyebrow?: string;
  showWordmark?: boolean;
  supportingCopy: string;
  title: string;
};

export function AuthEntryLayout({
  children,
  footer,
  eyebrow = "Parent-managed",
  showWordmark = true,
  supportingCopy,
  title,
}: AuthEntryLayoutProps) {
  return (
    <main className="bg-muted/20 flex min-h-screen items-start justify-center p-4 sm:items-center sm:p-6">
      <div className="grid w-full max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center">
        <section className="border-border/70 bg-card rounded-lg border p-4 shadow-sm sm:p-6">
          <div className="flex flex-col items-center gap-3 text-center sm:gap-4 lg:items-start lg:text-left">
            <Image
              src="/LOGO_ANIMATED_ROCKET.svg"
              alt="Future Maker Studio"
              width={192}
              height={192}
              priority
              className="size-24 sm:size-40 lg:size-48"
            />
            {showWordmark ? <FutureMakerWordmark /> : null}
            <div className="space-y-3">
              <p className="text-primary inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
                <ShieldCheck className="size-4" aria-hidden="true" />
                {eyebrow}
              </p>
              <h1 className="font-heading text-3xl font-bold tracking-normal sm:text-4xl">
                {title}
              </h1>
              <p className="text-muted-foreground max-w-xl text-base">
                {supportingCopy}
              </p>
            </div>
            <div className="hidden w-full gap-3 sm:grid sm:grid-cols-2">
              <div className="border-border/70 bg-muted/30 rounded-lg border p-3 text-left">
                <Sparkles className="text-primary mb-2 size-4" aria-hidden />
                <p className="font-heading text-sm font-semibold">
                  Chat-first game making
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  Kids describe changes while parents manage access.
                </p>
              </div>
              <div className="border-border/70 bg-muted/30 rounded-lg border p-3 text-left">
                <ShieldCheck className="text-primary mb-2 size-4" aria-hidden />
                <p className="font-heading text-sm font-semibold">
                  Privacy-aware by design
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  Child profiles use pseudonyms and explicit consent.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          {children}
          <div className="text-muted-foreground text-center text-sm">
            {footer}
          </div>
        </section>
      </div>
    </main>
  );
}
