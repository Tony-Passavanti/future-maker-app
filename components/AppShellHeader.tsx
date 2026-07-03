import Image from "next/image";
import Link from "next/link";

import { AppShellPrimaryNav } from "@/components/AppShellPrimaryNav";
import { UserMenu } from "@/components/UserMenu";

export function AppShellHeader() {
  return (
    <header
      data-app-shell-header
      className="bg-background/95 supports-[backdrop-filter]:bg-background/85 sticky top-0 z-40 border-b backdrop-blur"
    >
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link
          href="/my-games"
          className="focus-visible:ring-ring/50 flex min-w-0 items-center gap-3 focus:outline-none focus-visible:ring-2"
        >
          <span className="border-brand-blue/20 bg-brand-blue/10 flex size-11 shrink-0 items-center justify-center rounded-lg border shadow-sm">
            <Image
              src="/LOGO_ANIMATED_ROCKET.svg"
              alt=""
              width={40}
              height={40}
              priority
            />
          </span>
          <span className="font-heading text-brand-blue-strong truncate text-lg font-bold tracking-normal sm:text-xl">
            Future Maker Studio
          </span>
        </Link>
        <AppShellPrimaryNav />
        <div className="ml-auto">
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
